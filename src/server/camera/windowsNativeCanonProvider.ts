import { ICameraProvider, CameraHealth, CaptureResult } from './types';
import { spawn, execFileSync, ChildProcess } from 'child_process';
import fs from 'fs';
import path from 'path';

interface PendingRequest {
  resolve: (msg: any) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
  onShutter?: () => void;
}

/**
 * WindowsNativeCanonProvider
 * Zero-install native Windows camera driver using Windows Portable Devices (WPD / WUDFWpdMtp)
 * raw Canon EOS PTP vendor extensions via bundled `bin/canon-wpd-bridge.exe` (~20 KB).
 *
 * Requires NO external apps (no digiCamControl, no EOS Utility, no Zadig driver swap)
 * and uses only a single USB cable for both Live View (~25-30 fps) and full-res 20MP capture.
 */
export class WindowsNativeCanonProvider implements ICameraProvider {
  readonly name = 'edsdk' as const;

  private proc: ChildProcess | null = null;
  private startPromise: Promise<void> | null = null;
  private rxBuf: Buffer = Buffer.alloc(0);
  private reqSeq = 0;
  private pending = new Map<string, PendingRequest>();

  private frameCallback: ((jpegBuffer: Buffer) => void) | null = null;
  private isEvfActive = false;
  private lastHealth: CameraHealth | null = null;
  private lastHealthAt = 0;

  private resolveBridgeExePath(): string {
    const candidates = [
      path.resolve(__dirname, '../../../bin/canon-wpd-bridge.exe').replace('app.asar', 'app.asar.unpacked'),
      process.resourcesPath ? path.join(process.resourcesPath, 'bin', 'canon-wpd-bridge.exe') : '',
      path.resolve(process.cwd(), 'bin', 'canon-wpd-bridge.exe'),
    ].filter(Boolean);

    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }

    // Dev fallback: auto-compile from native/canon-wpd-bridge.cs using built-in Windows .NET csc.exe
    const csCandidates = [
      path.resolve(__dirname, '../../../native/canon-wpd-bridge.cs'),
      path.resolve(process.cwd(), 'native', 'canon-wpd-bridge.cs'),
    ];
    const csPath = csCandidates.find((p) => fs.existsSync(p));
    const cscPath = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
    if (csPath && fs.existsSync(cscPath)) {
      const targetExe = path.resolve(path.dirname(csPath), '..', 'bin', 'canon-wpd-bridge.exe');
      fs.mkdirSync(path.dirname(targetExe), { recursive: true });
      execFileSync(cscPath, ['/nologo', '/optimize+', '/platform:anycpu', `/out:${targetExe}`, csPath], {
        windowsHide: true,
        timeout: 15000,
      });
      if (fs.existsSync(targetExe)) return targetExe;
    }

    throw new Error('Bridge kamera native (bin/canon-wpd-bridge.exe) tidak ditemukan.');
  }

  private async ensureBridge(): Promise<void> {
    if (this.proc && !this.proc.killed && this.proc.exitCode === null) {
      return;
    }
    if (this.startPromise) {
      return this.startPromise;
    }

    this.startPromise = new Promise<void>((resolve, reject) => {
      let exePath: string;
      try {
        exePath = this.resolveBridgeExePath();
      } catch (err) {
        this.startPromise = null;
        return reject(err);
      }

      const child = spawn(exePath, [], {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      });

      this.proc = child;
      this.rxBuf = Buffer.alloc(0);

      let readyResolved = false;
      const readyTimeout = setTimeout(() => {
        if (!readyResolved) {
          readyResolved = true;
          this.startPromise = null;
          reject(new Error('Timeout memulai native Canon WPD bridge.'));
        }
      }, 6000);

      const handleControlJson = (msg: any) => {
        if (msg.type === 'ready' && !readyResolved) {
          readyResolved = true;
          clearTimeout(readyTimeout);
          this.startPromise = null;
          resolve();
          return;
        }

        if (msg.type === 'shutter' && msg.id) {
          const req = this.pending.get(String(msg.id));
          req?.onShutter?.();
          return;
        }

        if (msg.id) {
          const req = this.pending.get(String(msg.id));
          if (req) {
            clearTimeout(req.timer);
            this.pending.delete(String(msg.id));
            req.resolve(msg);
          }
        }
      };

      child.stdout?.on('data', (chunk: Buffer) => {
        this.rxBuf = this.rxBuf.length === 0 ? chunk : Buffer.concat([this.rxBuf, chunk]);

        // Decode framed packets: [1B type][4B uint32 LE len][payload]
        while (this.rxBuf.length >= 5) {
          const pktType = this.rxBuf[0];
          const pktLen = this.rxBuf.readUInt32LE(1);

          // Guard against corrupted stream
          if (pktLen > 25 * 1024 * 1024) {
            this.rxBuf = Buffer.alloc(0);
            break;
          }

          if (this.rxBuf.length < 5 + pktLen) {
            break; // wait for rest of packet
          }

          const payload = Buffer.from(this.rxBuf.subarray(5, 5 + pktLen));
          this.rxBuf = this.rxBuf.subarray(5 + pktLen);

          if (pktType === 0x01) {
            try {
              const msg = JSON.parse(payload.toString('utf8'));
              handleControlJson(msg);
            } catch {
              // ignore malformed JSON
            }
          } else if (pktType === 0x02) {
            if (this.isEvfActive && this.frameCallback && payload.length > 500) {
              this.frameCallback(payload);
            }
          }
        }
      });

      child.stderr?.on('data', (data: Buffer) => {
        const text = data.toString('utf8').trim();
        if (text) {
          console.warn('[WindowsNativeCanon] stderr:', text);
        }
      });

      child.on('error', (err) => {
        if (!readyResolved) {
          readyResolved = true;
          clearTimeout(readyTimeout);
          this.startPromise = null;
          reject(err);
        }
        this.failAllPending(err);
        this.proc = null;
        this.isEvfActive = false;
      });

      child.on('exit', (code) => {
        if (!readyResolved) {
          readyResolved = true;
          clearTimeout(readyTimeout);
          this.startPromise = null;
          reject(new Error(`Native Canon WPD bridge berhenti (exit code ${code}).`));
        }
        this.failAllPending(new Error(`Native Canon WPD bridge berhenti (code ${code}).`));
        this.proc = null;
        this.isEvfActive = false;
      });
    });

    return this.startPromise;
  }

  private failAllPending(err: Error): void {
    for (const [, req] of this.pending.entries()) {
      clearTimeout(req.timer);
      req.reject(err);
    }
    this.pending.clear();
  }

  private async sendCommand(
    cmd: string,
    arg = '',
    timeoutMs = 8000,
    onShutter?: () => void
  ): Promise<any> {
    await this.ensureBridge();
    if (!this.proc?.stdin || this.proc.killed) {
      throw new Error('Native Canon WPD bridge tidak aktif.');
    }

    const id = String(++this.reqSeq);
    const line = arg ? `${cmd}\t${id}\t${arg}\n` : `${cmd}\t${id}\n`;

    return new Promise<any>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Timeout perintah kamera (${cmd}).`));
      }, timeoutMs);

      this.pending.set(id, { resolve, reject, timer, onShutter });
      this.proc!.stdin!.write(line, 'utf8');
    });
  }

  async initialize(): Promise<CameraHealth> {
    try {
      const res = await this.sendCommand('PING', '', 6000);
      this.isEvfActive = Boolean(res.liveView);
      const health: CameraHealth = {
        connected: Boolean(res.connected),
        model: res.connected ? `${res.model} (Native USB WPD)` : (res.model || 'Canon DSLR (Tidak terdeteksi di USB)'),
        isLiveViewActive: this.isEvfActive,
        lastError: res.connected ? undefined : (res.error || 'Colokkan kabel USB kamera & pastikan kamera ON.'),
        temperatureSafe: true,
      };
      this.lastHealth = health;
      this.lastHealthAt = Date.now();
      return health;
    } catch (err: any) {
      const health: CameraHealth = {
        connected: false,
        model: 'Canon DSLR (Windows Native USB)',
        isLiveViewActive: false,
        lastError: err?.message || String(err),
        temperatureSafe: true,
      };
      this.lastHealth = health;
      this.lastHealthAt = Date.now();
      return health;
    }
  }

  async startLiveView(onFrame: (jpegBuffer: Buffer) => void): Promise<void> {
    this.frameCallback = onFrame;
    const res = await this.sendCommand('START_LV', '', 8000);
    if (!res.ok) {
      this.isEvfActive = false;
      throw new Error(res.error || 'Gagal mengaktifkan Live View Canon via USB.');
    }
    this.isEvfActive = true;
  }

  async stopLiveView(): Promise<void> {
    this.isEvfActive = false;
    this.frameCallback = null;
    if (!this.proc || this.proc.killed || this.proc.exitCode !== null) return;
    await this.sendCommand('STOP_LV', '', 4000).catch(() => {});
  }

  async capturePhoto(targetPath: string, onShutterCue?: () => void): Promise<CaptureResult> {
    const start = Date.now();
    const absTarget = path.resolve(targetPath);
    fs.mkdirSync(path.dirname(absTarget), { recursive: true });

    this.isEvfActive = false;
    this.frameCallback = null;

    const res = await this.sendCommand('CAPTURE', absTarget, 25000, onShutterCue);
    if (!res.ok) {
      throw new Error(res.error || 'Gagal memotret dengan Canon DSLR.');
    }

    if (!fs.existsSync(absTarget) || fs.statSync(absTarget).size < 10_000) {
      throw new Error('File foto hasil jepretan tidak ditemukan atau kosong.');
    }

    return {
      filePath: absTarget,
      width: 0,
      height: 0,
      captureTimeMs: Date.now() - start,
    };
  }

  async getHealth(): Promise<CameraHealth> {
    // Avoid interrupting active Live View or spamming USB during rapid health polls
    if (this.lastHealth && Date.now() - this.lastHealthAt < 2000) {
      return {
        ...this.lastHealth,
        isLiveViewActive: this.isEvfActive,
      };
    }
    if (this.isEvfActive && this.lastHealth?.connected) {
      return {
        ...this.lastHealth,
        isLiveViewActive: true,
      };
    }
    return this.initialize();
  }

  async resetConnection(): Promise<void> {
    this.isEvfActive = false;
    this.frameCallback = null;
    this.lastHealth = null;
    this.lastHealthAt = 0;
    if (this.proc && !this.proc.killed && this.proc.exitCode === null) {
      await this.sendCommand('RESET', '', 4000).catch(() => {});
    }
  }

  async dispose(): Promise<void> {
    this.isEvfActive = false;
    this.frameCallback = null;
    if (this.proc && !this.proc.killed && this.proc.exitCode === null) {
      try {
        this.proc.stdin?.write('QUIT\t0\n', 'utf8');
      } catch {
        // ignore
      }
      await new Promise((r) => setTimeout(r, 350));
      try {
        this.proc.kill();
      } catch {
        // ignore
      }
    }
    this.proc = null;
    this.failAllPending(new Error('Camera provider disposed.'));
  }
}
