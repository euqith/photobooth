import { ICameraProvider, CameraHealth, CaptureResult } from './types';
import { exec, spawn, ChildProcess } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';

const execAsync = promisify(exec);

const WEBSERVER_URL = 'http://127.0.0.1:5513';

/**
 * WindowsDigicamProvider
 * Controls Canon EOS 6D, 70D, and other DSLR cameras on Windows via bundled digiCamControl
 * (Webserver API on port 5513 with CameraControlCmd.exe fallback).
 */
export class WindowsDigicamProvider implements ICameraProvider {
  readonly name = 'edsdk' as const;
  private isEvfActive = false;
  private evfTimer: NodeJS.Timeout | null = null;
  private isFetchingFrame = false;
  private launchedProc: ChildProcess | null = null;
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

  /**
   * Ensure digiCamControl's local HTTP webserver (port 5513) is enabled in settings.xml
   * before launching CameraControl.exe.
   */
  private ensureWebserverEnabledInConfig(): void {
    try {
      const localAppData = process.env.LOCALAPPDATA;
      if (!localAppData) return;
      const cfgDir = path.join(localAppData, 'digiCamControl');
      const settingsFile = path.join(cfgDir, 'settings.xml');

      if (!fs.existsSync(settingsFile)) {
        fs.mkdirSync(cfgDir, { recursive: true });
        fs.writeFileSync(
          settingsFile,
          `<?xml version="1.0" encoding="utf-8"?>\n<Settings>\n  <StartWebServer>true</StartWebServer>\n  <WebserverPort>5513</WebserverPort>\n  <MinimizeToTrayIcon>true</MinimizeToTrayIcon>\n  <StartMinimized>true</StartMinimized>\n</Settings>\n`,
          'utf-8'
        );
        return;
      }

      let xml = fs.readFileSync(settingsFile, 'utf-8');
      let changed = false;
      if (/<StartWebServer>false<\/StartWebServer>/i.test(xml)) {
        xml = xml.replace(/<StartWebServer>false<\/StartWebServer>/i, '<StartWebServer>true</StartWebServer>');
        changed = true;
      } else if (!/<StartWebServer>/i.test(xml) && /<\/Settings>/i.test(xml)) {
        xml = xml.replace(/<\/Settings>/i, '  <StartWebServer>true</StartWebServer>\n</Settings>');
        changed = true;
      }
      if (changed) {
        fs.writeFileSync(settingsFile, xml, 'utf-8');
      }
    } catch (err) {
      console.warn('[WindowsDigicam] Could not update settings.xml:', err);
    }
  }

  private async isWebserverUp(): Promise<boolean> {
    try {
      const res = await fetch(`${WEBSERVER_URL}/session.json`, {
        signal: AbortSignal.timeout(1200),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  private async ensureWebserverRunning(): Promise<boolean> {
    if (await this.isWebserverUp()) return true;

    const dir = this.findDigicamDir();
    if (!dir) return false;

    const exe = path.join(dir, 'CameraControl.exe');
    if (!fs.existsSync(exe)) return false;

    this.ensureWebserverEnabledInConfig();

    try {
      this.launchedProc = spawn(exe, [], {
        cwd: dir,
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      });
      this.launchedProc.unref();
    } catch (err) {
      console.error('[WindowsDigicam] Failed to launch CameraControl.exe:', err);
      return false;
    }

    // Wait up to 10s for webserver to start listening
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 500));
      if (await this.isWebserverUp()) return true;
    }
    return false;
  }

  private async fetchSessionInfo(): Promise<{ connected: boolean; model: string; lastCaptured?: string }> {
    try {
      const res = await fetch(`${WEBSERVER_URL}/session.json`, {
        signal: AbortSignal.timeout(2000),
      });
      if (!res.ok) return { connected: false, model: this.cachedModel };
      const json: any = await res.json();
      const camName =
        json?.camera?.name ||
        json?.camera?.DeviceName ||
        json?.DeviceName ||
        (Array.isArray(json?.cameras) && json.cameras[0]?.name) ||
        '';
      const lastCaptured = json?.lastcaptured || json?.LastCaptured || '';

      if (camName) {
        this.cachedModel = String(camName);
        return { connected: true, model: this.cachedModel, lastCaptured };
      }

      // Some digiCamControl versions expose active camera via ?cmd=GetCommand&param1=camera
      const camRes = await fetch(`${WEBSERVER_URL}/?cmd=GetCommand&param1=camera`, {
        signal: AbortSignal.timeout(1500),
      }).catch(() => null);
      if (camRes?.ok) {
        const text = (await camRes.text()).trim();
        if (text && !/error|none/i.test(text)) {
          this.cachedModel = text;
          return { connected: true, model: text, lastCaptured };
        }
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
        lastError: up ? undefined : 'Komponen digiCamControl belum aktif.',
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
    await fetch(`${WEBSERVER_URL}/?cmd=LiveViewWnd_Show`, {
      signal: AbortSignal.timeout(3000),
    }).catch(() => {});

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

  async stopLiveView(): Promise<void> {
    this.isEvfActive = false;
    if (this.evfTimer) {
      clearInterval(this.evfTimer);
      this.evfTimer = null;
    }
    this.isFetchingFrame = false;
    await fetch(`${WEBSERVER_URL}/?cmd=LiveViewWnd_Hide`, {
      signal: AbortSignal.timeout(1500),
    }).catch(() => {});
  }

  async capturePhoto(targetPath: string, onShutterCue?: () => void): Promise<CaptureResult> {
    const start = Date.now();
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });

    const up = await this.ensureWebserverRunning();
    if (up) {
      const before = await this.fetchSessionInfo();
      const prevFile = before.lastCaptured || '';

      onShutterCue?.();
      const capRes = await fetch(`${WEBSERVER_URL}/?cmd=Capture`, {
        signal: AbortSignal.timeout(12000),
      });
      if (!capRes.ok) {
        throw new Error(`digiCamControl capture gagal (HTTP ${capRes.status})`);
      }

      // Wait up to 8s for new captured file to finish transferring from camera
      let capturedFile = '';
      for (let i = 0; i < 32; i++) {
        await new Promise((r) => setTimeout(r, 250));
        const after = await this.fetchSessionInfo();
        if (after.lastCaptured && after.lastCaptured !== prevFile) {
          capturedFile = after.lastCaptured;
          break;
        }
      }

      if (capturedFile) {
        // If digiCamControl returned an absolute local path that exists on disk, copy it directly
        if (fs.existsSync(capturedFile)) {
          fs.copyFileSync(capturedFile, targetPath);
        } else {
          const fileName = path.basename(capturedFile);
          const imgRes = await fetch(`${WEBSERVER_URL}/image/${encodeURIComponent(fileName)}`, {
            signal: AbortSignal.timeout(10000),
          });
          if (!imgRes.ok) {
            throw new Error(`Gagal mengunduh hasil foto dari digiCamControl (HTTP ${imgRes.status})`);
          }
          fs.writeFileSync(targetPath, Buffer.from(await imgRes.arrayBuffer()));
        }

        return {
          filePath: targetPath,
          width: 0,
          height: 0,
          captureTimeMs: Date.now() - start,
        };
      }
    }

    // Fallback: CameraControlCmd.exe CLI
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
  }
}
