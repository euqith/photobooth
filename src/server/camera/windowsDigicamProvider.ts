import { ICameraProvider, CameraHealth, CaptureResult } from './types';
import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import os from 'os';
import path from 'path';

const execAsync = promisify(exec);

const WEBSERVER_URL = 'http://127.0.0.1:5513';

/**
 * WindowsDigicamProvider
 * Controls Canon EOS 6D, 70D, and other DSLR cameras on Windows via bundled digiCamControl
 * over a single USB cable (Webserver API on port 5513 with CameraControlCmd.exe fallback).
 */
export class WindowsDigicamProvider implements ICameraProvider {
  readonly name = 'edsdk' as const;
  private isEvfActive = false;
  private evfTimer: NodeJS.Timeout | null = null;
  private isFetchingFrame = false;
  private ensurePromise: Promise<boolean> | null = null;
  private lastRestartAttemptAt = 0;
  private cachedModel = 'Canon DSLR (Windows)';

  private findDigicamDir(): string | null {
    const candidates = [
      process.env.DIGICAMCONTROL_DIR,
      'C:\\Program Files (x86)\\digiCamControl',
      'C:\\Program Files\\digiCamControl',
      path.resolve(__dirname, '../../../bin/digicamcontrol'),
    ].filter(Boolean) as string[];

    for (const dir of candidates) {
      if (
        fs.existsSync(path.join(dir, 'CameraControl.exe')) ||
        fs.existsSync(path.join(dir, 'CameraControlCmd.exe'))
      ) {
        return dir;
      }
    }
    return null;
  }

  private getSettingsPaths(): string[] {
    const paths: string[] = [];
    // digiCamControl stores settings.xml in SpecialFolder.CommonApplicationData (C:\ProgramData\digiCamControl\settings.xml)
    const programData = process.env.ProgramData || process.env.ALLUSERSPROFILE || 'C:\\ProgramData';
    paths.push(path.join(programData, 'digiCamControl', 'settings.xml'));
    if (process.env.LOCALAPPDATA) {
      paths.push(path.join(process.env.LOCALAPPDATA, 'digiCamControl', 'settings.xml'));
    }
    return paths;
  }

  private upsertXmlTag(xml: string, tag: string, value: string): { xml: string; changed: boolean } {
    const re = new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'i');
    if (re.test(xml)) {
      const current = xml.match(re)?.[1]?.trim();
      if (current?.toLowerCase() === value.toLowerCase()) {
        return { xml, changed: false };
      }
      return { xml: xml.replace(re, `<${tag}>${value}</${tag}>`), changed: true };
    }
    if (/<\/Settings>/i.test(xml)) {
      return {
        xml: xml.replace(/<\/Settings>/i, `  <${tag}>${value}</${tag}>\n</Settings>`),
        changed: true,
      };
    }
    return { xml, changed: false };
  }

  /**
   * Ensure digiCamControl's settings.xml enables UseWebserver, AllowWebserverActions,
   * WebserverPort=5513, StartMinimized, and MinimizeToTrayIcon so it stays hidden in tray.
   */
  private ensureWebserverEnabledInConfig(): boolean {
    let anyChanged = false;
    const desiredTags: Array<[string, string]> = [
      ['UseWebserver', 'true'],
      ['AllowWebserverActions', 'true'],
      ['WebserverPort', '5513'],
      ['MinimizeToTrayIcon', 'true'],
      ['StartMinimized', 'true'],
      ['HideTrayNotifications', 'true'],
      ['ShowWelcomeScreen', 'false'],
    ];

    for (const settingsFile of this.getSettingsPaths()) {
      try {
        const cfgDir = path.dirname(settingsFile);
        if (!fs.existsSync(settingsFile)) {
          fs.mkdirSync(cfgDir, { recursive: true });
          const tagsXml = desiredTags.map(([k, v]) => `  <${k}>${v}</${k}>`).join('\n');
          fs.writeFileSync(
            settingsFile,
            `<?xml version="1.0" encoding="utf-8"?>\n<Settings>\n${tagsXml}\n</Settings>\n`,
            'utf-8'
          );
          anyChanged = true;
          continue;
        }

        let xml = fs.readFileSync(settingsFile, 'utf-8');
        let fileChanged = false;
        for (const [tag, val] of desiredTags) {
          const res = this.upsertXmlTag(xml, tag, val);
          xml = res.xml;
          if (res.changed) fileChanged = true;
        }
        if (fileChanged) {
          fs.writeFileSync(settingsFile, xml, 'utf-8');
          anyChanged = true;
        }
      } catch (err) {
        console.warn(`[WindowsDigicam] Could not update ${settingsFile}:`, err);
      }
    }
    return anyChanged;
  }

  private async isProcessRunning(): Promise<boolean> {
    if (process.platform !== 'win32') return false;
    try {
      const { stdout } = await execAsync('tasklist /FI "IMAGENAME eq CameraControl.exe" /NH', {
        timeout: 2500,
      });
      return /CameraControl\.exe/i.test(stdout);
    } catch {
      return false;
    }
  }

  private async killExistingProcess(): Promise<void> {
    if (process.platform !== 'win32') return;
    try {
      await execAsync('taskkill /F /IM CameraControl.exe /T', { timeout: 3000 });
      await new Promise((r) => setTimeout(r, 700));
    } catch {
      // ignore if not running
    }
  }

  private async isWebserverUp(): Promise<boolean> {
    try {
      // Check root URL (always 200 OK in digiCamControl 2.0.x; /session.json can return 404 on some builds)
      const res = await fetch(`${WEBSERVER_URL}/`, {
        signal: AbortSignal.timeout(1500),
      });
      return res.status >= 200 && res.status < 500;
    } catch {
      return false;
    }
  }

  private async hideWindowIfVisible(): Promise<void> {
    if (process.platform !== 'win32') return;
    // Hide BOTH CameraControl main window and any secondary LiveView windows using Win32 EnumWindows + ShowWindow(SW_HIDE)
    const ps = [
      `Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class W32Hide {`,
      `  public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);`,
      `  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);`,
      `  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);`,
      `  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);`,
      `  public static void HidePid(uint targetPid) {`,
      `    EnumWindows((hWnd, lp) => { uint p; GetWindowThreadProcessId(hWnd, out p); if (p == targetPid) ShowWindow(hWnd, 0); return true; }, IntPtr.Zero);`,
      `  }`,
      `}' -ErrorAction SilentlyContinue;`,
      `Get-Process -Name CameraControl -ErrorAction SilentlyContinue | ForEach-Object { [W32Hide]::HidePid([uint32]$_.Id) }`,
    ].join(' ');
    await execAsync(`powershell -NoProfile -WindowStyle Hidden -Command "${ps.replace(/"/g, '\\"')}"`, {
      timeout: 3500,
    }).catch(() => {});
  }

  private async launchMinimized(exe: string, dir: string): Promise<void> {
    // Launch CameraControl.exe directly (not -WindowStyle Hidden) so WPF MainWindow & StartupThread
    // initialize USB camera + Webserver 100% identically to opening it manually.
    // StartMinimized=true & MinimizeToTrayIcon=true in settings.xml keep it out of the way,
    // and hideWindowIfVisible() runs ONLY AFTER webserver port 5513 is up.
    const child = spawn(exe, [], {
      cwd: dir,
      detached: true,
      stdio: 'ignore',
    });
    child.unref();
  }

  private async ensureWebserverRunning(): Promise<boolean> {
    if (await this.isWebserverUp()) return true;
    if (this.ensurePromise) return this.ensurePromise;

    this.ensurePromise = (async () => {
      try {
        if (await this.isWebserverUp()) return true;

        const dir = this.findDigicamDir();
        if (!dir) return false;
        const exe = path.join(dir, 'CameraControl.exe');
        if (!fs.existsSync(exe)) return false;

        this.ensureWebserverEnabledInConfig();

        const alreadyRunning = await this.isProcessRunning();
        if (alreadyRunning) {
          // Give it a brief moment in case it's still booting
          for (let i = 0; i < 4; i++) {
            await new Promise((r) => setTimeout(r, 500));
            if (await this.isWebserverUp()) return true;
          }
          // Still running without webserver (e.g., started before UseWebserver=true): restart once cleanly
          const now = Date.now();
          if (now - this.lastRestartAttemptAt > 30_000) {
            this.lastRestartAttemptAt = now;
            await this.killExistingProcess();
            this.ensureWebserverEnabledInConfig();
            await this.launchMinimized(exe, dir);
          } else {
            return false;
          }
        } else {
          await this.launchMinimized(exe, dir);
        }

        // Wait up to 25s for webserver to start listening on cold boot, then hide its window
        for (let i = 0; i < 50; i++) {
          await new Promise((r) => setTimeout(r, 500));
          if (await this.isWebserverUp()) {
            setTimeout(() => { void this.hideWindowIfVisible(); }, 1000);
            return true;
          }
        }
        return false;
      } finally {
        this.ensurePromise = null;
      }
    })();

    return this.ensurePromise;
  }

  private async fetchSessionInfo(): Promise<{ connected: boolean; model: string; lastCaptured?: string }> {
    let lastCaptured = '';
    try {
      const res = await fetch(`${WEBSERVER_URL}/session.json`, {
        signal: AbortSignal.timeout(2000),
      });
      if (res.ok) {
        const json: any = await res.json().catch(() => null);
        if (json) {
          const camName =
            json?.camera?.name ||
            json?.camera?.DeviceName ||
            json?.DeviceName ||
            (Array.isArray(json?.cameras) && json.cameras[0]?.name) ||
            '';
          lastCaptured = json?.lastcaptured || json?.LastCaptured || '';
          if (camName) {
            this.cachedModel = String(camName);
            return { connected: true, model: this.cachedModel, lastCaptured };
          }
        }
      }
    } catch {
      // session.json may not exist or return non-JSON on some digiCamControl builds
    }

    try {
      const camRes = await fetch(`${WEBSERVER_URL}/?slc=get&param1=camera`, {
        signal: AbortSignal.timeout(1500),
      }).catch(() => null);
      if (camRes?.ok) {
        const text = (await camRes.text()).trim();
        const isHtml = text.startsWith('<') || /<!doctype|<html/i.test(text);
        if (text && !isHtml && text.length < 120 && !/error|none/i.test(text)) {
          this.cachedModel = text;
          return { connected: true, model: text, lastCaptured };
        }
      }

      // Fallback: webserver is UP, check WIA for connected Canon/DSLR model name
      const wiaName = await this.detectWiaCameraName();
      if (wiaName) {
        this.cachedModel = wiaName;
        return { connected: true, model: wiaName, lastCaptured };
      }

      return { connected: false, model: 'Belum ada kamera DSLR terhubung' };
    } catch {
      return { connected: false, model: this.cachedModel };
    }
  }

  private async detectWiaCameraName(): Promise<string | null> {
    if (process.platform !== 'win32') return null;
    try {
      const { stdout } = await execAsync(
        'powershell -NoProfile -Command "(New-Object -ComObject WIA.DeviceManager).DeviceInfos | ForEach-Object { $_.Properties(\'Name\').Value }"',
        { timeout: 3000 }
      );
      const line = stdout
        .split(/\r?\n/)
        .map((s) => s.trim())
        .find((s) => /canon|eos|nikon|sony|camera/i.test(s));
      return line || null;
    } catch {
      return null;
    }
  }

  async initialize(): Promise<CameraHealth> {
    const up = await this.ensureWebserverRunning();
    if (up) {
      const info = await this.fetchSessionInfo();
      if (info.connected) {
        return {
          connected: true,
          model: `${info.model} (digiCamControl)`,
          isLiveViewActive: this.isEvfActive,
          temperatureSafe: true,
        };
      }
    }

    const wiaName = await this.detectWiaCameraName();
    if (wiaName) {
      this.cachedModel = wiaName;
      return {
        connected: Boolean(up),
        model: `${wiaName}${up ? '' : ' (Menunggu digiCamControl)'}`,
        isLiveViewActive: false,
        lastError: up ? undefined : 'Webserver digiCamControl (port 5513) belum aktif.',
        temperatureSafe: true,
      };
    }

    return {
      connected: false,
      model: 'Canon DSLR (Tidak terdeteksi di USB)',
      isLiveViewActive: false,
      lastError: 'Colokkan kabel USB kamera & pastikan kamera dalam posisi ON.',
      temperatureSafe: true,
    };
  }

  async startLiveView(onFrame: (jpegBuffer: Buffer) => void): Promise<void> {
    if (this.isEvfActive) return;
    const up = await this.ensureWebserverRunning();
    if (!up) {
      throw new Error('digiCamControl webserver tidak aktif.');
    }

    this.isEvfActive = true;
    await fetch(`${WEBSERVER_URL}/?CMD=LiveViewWnd_Show`, {
      signal: AbortSignal.timeout(3000),
    }).catch(() => {});
    // Hide digiCamControl's LiveViewWnd popup so it stays completely headless behind PhotoEZ
    setTimeout(() => { void this.hideWindowIfVisible(); }, 400);
    setTimeout(() => { void this.hideWindowIfVisible(); }, 1200);

    // Poll /liveview.jpg at ~20fps without overlapping requests
    this.evfTimer = setInterval(async () => {
      if (!this.isEvfActive || this.isFetchingFrame) return;
      this.isFetchingFrame = true;
      try {
        const res = await fetch(`${WEBSERVER_URL}/liveview.jpg?t=${Date.now()}`, {
          signal: AbortSignal.timeout(1200),
        });
        if (res.ok) {
          const arr = await res.arrayBuffer();
          if (arr.byteLength > 500) {
            onFrame(Buffer.from(arr));
          }
        }
      } catch {
        // ignore transient frame error
      } finally {
        this.isFetchingFrame = false;
      }
    }, 50);
  }

  private findNewestJpgInDir(rootDir: string, minMtimeMs: number): { filePath: string; mtimeMs: number; size: number } | null {
    if (!rootDir || !fs.existsSync(rootDir)) return null;
    let newest: { filePath: string; mtimeMs: number; size: number } | null = null;

    const walk = (dir: string, depth: number) => {
      if (depth > 3) return;
      let entries: fs.Dirent[];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const ent of entries) {
        const full = path.join(dir, ent.name);
        if (ent.isDirectory()) {
          walk(full, depth + 1);
        } else if (ent.isFile() && /\.(jpe?g)$/i.test(ent.name)) {
          try {
            const st = fs.statSync(full);
            if (st.mtimeMs >= minMtimeMs && st.size > 30_000) {
              if (!newest || st.mtimeMs > newest.mtimeMs) {
                newest = { filePath: full, mtimeMs: st.mtimeMs, size: st.size };
              }
            }
          } catch {
            // ignore
          }
        }
      }
    };

    walk(rootDir, 0);
    return newest;
  }

  private getDigicamPicturesDirs(): string[] {
    const dirs = [
      path.join(os.homedir(), 'Pictures', 'digiCamControl'),
      process.env.USERPROFILE ? path.join(process.env.USERPROFILE, 'Pictures', 'digiCamControl') : '',
      path.join(process.env.ProgramData || 'C:\\ProgramData', 'digiCamControl', 'Sessions'),
    ].filter(Boolean);
    return Array.from(new Set(dirs));
  }

  async stopLiveView(): Promise<void> {
    this.isEvfActive = false;
    if (this.evfTimer) {
      clearInterval(this.evfTimer);
      this.evfTimer = null;
    }
    this.isFetchingFrame = false;
    // Fire-and-forget LiveViewWnd_Hide so capturePhoto isn't delayed by 1.5s
    void fetch(`${WEBSERVER_URL}/?CMD=LiveViewWnd_Hide`, {
      signal: AbortSignal.timeout(800),
    }).catch(() => {});
  }

  async capturePhoto(targetPath: string, onShutterCue?: () => void): Promise<CaptureResult> {
    const start = Date.now();
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });

    const up = await this.ensureWebserverRunning();
    if (up) {
      const captureStartMs = Date.now() - 500;
      const before = await this.fetchSessionInfo();
      const prevFile = before.lastCaptured || '';

      // Trigger shutter immediately and sync UI flash cue
      onShutterCue?.();
      const capRes = await fetch(`${WEBSERVER_URL}/?CMD=Capture`, {
        signal: AbortSignal.timeout(12000),
      });
      if (!capRes.ok) {
        throw new Error(`digiCamControl capture gagal (HTTP ${capRes.status})`);
      }

      // Wait up to 12s for the newly captured JPEG (check both Pictures\digiCamControl disk folder & webserver)
      for (let i = 0; i < 48; i++) {
        await new Promise((r) => setTimeout(r, 250));

        // 1) Check digiCamControl session output folders on disk (fastest & most reliable)
        for (const picDir of this.getDigicamPicturesDirs()) {
          const found = this.findNewestJpgInDir(picDir, captureStartMs);
          if (found) {
            // Verify file size has stabilized (download from camera USB is 100% finished) before copying
            const size1 = fs.statSync(found.filePath).size;
            await new Promise((r) => setTimeout(r, 200));
            const size2 = fs.existsSync(found.filePath) ? fs.statSync(found.filePath).size : 0;
            if (size2 > 30_000 && size1 === size2) {
              fs.copyFileSync(found.filePath, targetPath);
              if (fs.existsSync(targetPath) && fs.statSync(targetPath).size > 30_000) {
                return {
                  filePath: targetPath,
                  width: 0,
                  height: 0,
                  captureTimeMs: Date.now() - start,
                };
              }
            }
          }
        }

        // 2) Also check webserver lastcaptured / session.json
        const lcRes = await fetch(`${WEBSERVER_URL}/?slc=get&param1=lastcaptured`, {
          signal: AbortSignal.timeout(1000),
        }).catch(() => null);
        let capturedFile = '';
        if (lcRes?.ok) {
          const txt = (await lcRes.text()).trim();
          const isHtml = txt.startsWith('<') || /<!doctype|<html/i.test(txt);
          if (txt && !isHtml && txt !== prevFile && !/error|none/i.test(txt)) {
            capturedFile = txt;
          }
        }
        if (!capturedFile) {
          const after = await this.fetchSessionInfo();
          if (after.lastCaptured && after.lastCaptured !== prevFile) {
            capturedFile = after.lastCaptured;
          }
        }

        if (capturedFile) {
          if (fs.existsSync(capturedFile)) {
            fs.copyFileSync(capturedFile, targetPath);
            return {
              filePath: targetPath,
              width: 0,
              height: 0,
              captureTimeMs: Date.now() - start,
            };
          }
          const fileName = path.basename(capturedFile);
          const imgRes = await fetch(`${WEBSERVER_URL}/image/${encodeURIComponent(fileName)}`, {
            signal: AbortSignal.timeout(10000),
          });
          if (imgRes.ok) {
            fs.writeFileSync(targetPath, Buffer.from(await imgRes.arrayBuffer()));
            return {
              filePath: targetPath,
              width: 0,
              height: 0,
              captureTimeMs: Date.now() - start,
            };
          }
        }
      }

      throw new Error('Foto sudah diambil namun file belum diterima dari kamera. Pastikan mode transfer kamera Save to PC.');
    }

    // Fallback: CameraControlCmd.exe CLI ONLY if CameraControl.exe GUI is not running
    if (!(await this.isProcessRunning())) {
      const dir = this.findDigicamDir();
      const cmdExe = dir ? path.join(dir, 'CameraControlCmd.exe') : '';
      if (cmdExe && fs.existsSync(cmdExe)) {
        onShutterCue?.();
        await execAsync(`"${cmdExe}" /filename "${targetPath}" /capture`, { timeout: 20000 });
        if (fs.existsSync(targetPath)) {
          return {
            filePath: targetPath,
            width: 0,
            height: 0,
            captureTimeMs: Date.now() - start,
          };
        }
      }
    }

    throw new Error('Kamera DSLR Windows gagal memotret. Pastikan kamera ON & tidak terkunci aplikasi lain.');
  }

  async getHealth(): Promise<CameraHealth> {
    return this.initialize();
  }

  async resetConnection(): Promise<void> {
    await this.stopLiveView();
  }

  async dispose(): Promise<void> {
    await this.stopLiveView();
    await this.killExistingProcess();
  }
}
