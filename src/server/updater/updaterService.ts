import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'up_to_date'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'installing'
  | 'error';

export interface UpdaterState {
  currentVersion: string;
  latestVersion: string | null;
  updateAvailable: boolean;
  status: UpdateStatus;
  progress: number;
  downloadedBytes: number;
  totalBytes: number;
  releaseName: string | null;
  releaseNotes: string | null;
  publishedAt: string | null;
  htmlUrl: string | null;
  assetName: string | null;
  assetSize: number;
  downloadUrl: string | null;
  downloadedPath: string | null;
  lastCheckedAt: string | null;
  error: string | null;
  platform: NodeJS.Platform;
  arch: string;
}

const DEFAULT_REPO = 'euqith/photobooth';

function readPackageVersion(): string {
  const candidates = [
    path.resolve(__dirname, '../../../package.json'),
    path.resolve(process.cwd(), 'package.json'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const pkg = JSON.parse(fs.readFileSync(p, 'utf-8'));
        if (pkg?.version) return String(pkg.version);
      }
    } catch {
      // ignore
    }
  }
  return '1.0.0';
}

function getRepoSlug(): string {
  if (process.env.GITHUB_UPDATE_REPO) return process.env.GITHUB_UPDATE_REPO;
  const candidates = [
    path.resolve(__dirname, '../../../package.json'),
    path.resolve(process.cwd(), 'package.json'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const pkg = JSON.parse(fs.readFileSync(p, 'utf-8'));
        const url = String(pkg?.repository?.url || '');
        const match = url.match(/github\.com[:/]([^/]+\/[^/.]+)(?:\.git)?/i);
        if (match?.[1]) return match[1];
      }
    } catch {
      // ignore
    }
  }
  return DEFAULT_REPO;
}

/** Compare dotted numeric versions (supports 3-part and 4-part versions like 1.0.0.1 > 1.0.0). */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split(/[-+]/)[0]
      .split('.')
      .map((n) => parseInt(n, 10) || 0);

  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export class UpdaterService {
  private static instance: UpdaterService;
  private beforeInstallQuitHandler: (() => void) | null = null;
  private openInstallerHandler: ((filePath: string) => Promise<string>) | null = null;
  private state: UpdaterState;

  private constructor() {
    this.state = {
      currentVersion: readPackageVersion(),
      latestVersion: null,
      updateAvailable: false,
      status: 'idle',
      progress: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      releaseName: null,
      releaseNotes: null,
      publishedAt: null,
      htmlUrl: null,
      assetName: null,
      assetSize: 0,
      downloadUrl: null,
      downloadedPath: null,
      lastCheckedAt: null,
      error: null,
      platform: process.platform,
      arch: process.arch,
    };
  }

  public static getInstance(): UpdaterService {
    if (!UpdaterService.instance) {
      UpdaterService.instance = new UpdaterService();
    }
    return UpdaterService.instance;
  }

  public setCurrentVersion(version: string): void {
    if (version) {
      this.state.currentVersion = version.replace(/^v/i, '');
    }
  }

  public setBeforeInstallQuitHandler(handler: () => void): void {
    this.beforeInstallQuitHandler = handler;
  }

  public setOpenInstallerHandler(handler: (filePath: string) => Promise<string>): void {
    this.openInstallerHandler = handler;
  }

  public getState(): UpdaterState {
    return { ...this.state };
  }

  private pickAsset(assets: any[]): any | null {
    if (!Array.isArray(assets) || assets.length === 0) return null;

    if (process.platform === 'win32') {
      return (
        assets.find((a) => /\.exe$/i.test(a.name) && /setup|photoez/i.test(a.name)) ||
        assets.find((a) => /\.exe$/i.test(a.name)) ||
        null
      );
    }

    if (process.platform === 'darwin') {
      const archToken = process.arch === 'arm64' ? 'arm64' : 'x64';
      return (
        assets.find((a) => /\.dmg$/i.test(a.name) && a.name.toLowerCase().includes(archToken)) ||
        assets.find((a) => /\.dmg$/i.test(a.name)) ||
        assets.find((a) => /\.zip$/i.test(a.name) && a.name.toLowerCase().includes('mac')) ||
        null
      );
    }

    return (
      assets.find((a) => /\.(AppImage|deb)$/i.test(a.name)) ||
      assets[0] ||
      null
    );
  }

  /** Rate-limit-free fallback via github.com/<repo>/releases/latest redirect + expanded_assets. */
  private async fetchLatestViaWeb(repo: string): Promise<{
    rawTag: string;
    releaseName: string | null;
    htmlUrl: string | null;
    assets: Array<{ name: string; size: number; browser_download_url: string }>;
  }> {
    const latestRes = await fetch(`https://github.com/${repo}/releases/latest`, {
      redirect: 'manual',
      headers: { 'User-Agent': `PhotoEZ-Kiosk/${this.state.currentVersion}` },
      signal: AbortSignal.timeout(12000),
    });

    const location = latestRes.headers.get('location') || latestRes.url || '';
    const tagMatch = location.match(/\/releases\/tag\/([^/?#]+)/);
    if (!tagMatch?.[1]) {
      throw new Error(`Tidak dapat membaca tag rilis terbaru (HTTP ${latestRes.status})`);
    }
    const rawTag = decodeURIComponent(tagMatch[1]);

    const assetsRes = await fetch(
      `https://github.com/${repo}/releases/expanded_assets/${encodeURIComponent(rawTag)}`,
      {
        headers: { 'User-Agent': `PhotoEZ-Kiosk/${this.state.currentVersion}` },
        signal: AbortSignal.timeout(12000),
      }
    );
    const html = assetsRes.ok ? await assetsRes.text() : '';
    const assets: Array<{ name: string; size: number; browser_download_url: string }> = [];
    const seen = new Set<string>();
    const linkRegex = /href="(\/[^"]+\/releases\/download\/[^"]+)"/g;
    let m: RegExpExecArray | null;
    while ((m = linkRegex.exec(html)) !== null) {
      const relUrl = m[1];
      const fullUrl = `https://github.com${relUrl}`;
      const name = path.basename(relUrl.split('?')[0]);
      if (!seen.has(fullUrl)) {
        seen.add(fullUrl);
        assets.push({ name, size: 0, browser_download_url: fullUrl });
      }
    }

    return {
      rawTag,
      releaseName: rawTag,
      htmlUrl: `https://github.com/${repo}/releases/tag/${rawTag}`,
      assets,
    };
  }

  public async checkForUpdates(): Promise<UpdaterState> {
    if (this.state.status === 'downloading' || this.state.status === 'installing') {
      return this.getState();
    }

    this.state.status = 'checking';
    this.state.error = null;

    try {
      const repo = getRepoSlug();
      let rawTag = '';
      let releaseName: string | null = null;
      let releaseNotes: string | null = null;
      let publishedAt: string | null = null;
      let htmlUrl: string | null = null;
      let assets: any[] = [];

      const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': `PhotoEZ-Kiosk/${this.state.currentVersion}`,
        },
        signal: AbortSignal.timeout(12000),
      });

      if (res.status === 404) {
        this.state.status = 'up_to_date';
        this.state.updateAvailable = false;
        this.state.lastCheckedAt = new Date().toISOString();
        return this.getState();
      }

      if (res.ok) {
        const release: any = await res.json();
        rawTag = String(release.tag_name || release.name || '').trim();
        releaseName = release.name || rawTag || null;
        releaseNotes = release.body ? String(release.body).slice(0, 1200) : null;
        publishedAt = release.published_at || null;
        htmlUrl = release.html_url || null;
        assets = release.assets || [];
      } else {
        // Fallback to github.com web endpoints when api.github.com hits 403/429 rate limit
        const web = await this.fetchLatestViaWeb(repo);
        rawTag = web.rawTag;
        releaseName = web.releaseName;
        htmlUrl = web.htmlUrl;
        assets = web.assets;
      }

      const latestVersion = rawTag.replace(/^v/i, '');
      const hasNewer = latestVersion ? compareVersions(latestVersion, this.state.currentVersion) > 0 : false;
      const asset = this.pickAsset(assets);

      this.state.latestVersion = latestVersion || null;
      this.state.updateAvailable = hasNewer;
      this.state.releaseName = releaseName;
      this.state.releaseNotes = releaseNotes;
      this.state.publishedAt = publishedAt;
      this.state.htmlUrl = htmlUrl;
      this.state.assetName = asset?.name || null;
      this.state.assetSize = Number(asset?.size || 0);
      this.state.downloadUrl = asset?.browser_download_url || null;
      this.state.lastCheckedAt = new Date().toISOString();
      this.state.status = hasNewer ? 'available' : 'up_to_date';

      if (hasNewer && !asset?.browser_download_url) {
        this.state.error = `Rilis v${latestVersion} ditemukan, namun file installer untuk ${process.platform} (${process.arch}) belum tersedia.`;
      }

      return this.getState();
    } catch (err: any) {
      this.state.status = 'error';
      this.state.error = err?.message || 'Gagal memeriksa pembaruan ke server GitHub.';
      this.state.lastCheckedAt = new Date().toISOString();
      return this.getState();
    }
  }

  public async startDownload(): Promise<UpdaterState> {
    if (this.state.status === 'downloading') return this.getState();

    if (!this.state.downloadUrl || !this.state.assetName) {
      await this.checkForUpdates();
    }

    if (!this.state.downloadUrl || !this.state.assetName) {
      this.state.status = 'error';
      this.state.error = this.state.error || 'URL unduhan installer tidak ditemukan.';
      return this.getState();
    }

    const safeFileName = path.basename(this.state.assetName).replace(/[^a-zA-Z0-9._-]/g, '_');
    const finalPath = path.join(os.tmpdir(), safeFileName);
    const partPath = `${finalPath}.part`;

    this.state.status = 'downloading';
    this.state.progress = 0;
    this.state.downloadedBytes = 0;
    this.state.totalBytes = this.state.assetSize || 0;
    this.state.downloadedPath = null;
    this.state.error = null;

    // Run download asynchronously so HTTP endpoint returns immediately and UI can poll progress
    void (async () => {
      try {
        const res = await fetch(this.state.downloadUrl!, {
          headers: { 'User-Agent': `PhotoEZ-Kiosk/${this.state.currentVersion}` },
          redirect: 'follow',
        });

        if (!res.ok || !res.body) {
          throw new Error(`Gagal mengunduh installer (HTTP ${res.status})`);
        }

        const contentLen = Number(res.headers.get('content-length') || this.state.assetSize || 0);
        this.state.totalBytes = contentLen;

        if (fs.existsSync(partPath)) fs.unlinkSync(partPath);

        const nodeStream = Readable.fromWeb(res.body as any);
        let received = 0;
        nodeStream.on('data', (chunk: Buffer) => {
          received += chunk.length;
          this.state.downloadedBytes = received;
          if (this.state.totalBytes > 0) {
            this.state.progress = Math.min(99, Math.round((received / this.state.totalBytes) * 100));
          }
        });

        await pipeline(nodeStream, fs.createWriteStream(partPath));
        if (fs.existsSync(finalPath)) fs.unlinkSync(finalPath);
        fs.renameSync(partPath, finalPath);

        this.state.downloadedBytes = fs.statSync(finalPath).size;
        this.state.totalBytes = this.state.downloadedBytes;
        this.state.progress = 100;
        this.state.downloadedPath = finalPath;
        this.state.status = 'downloaded';
      } catch (err: any) {
        if (fs.existsSync(partPath)) {
          try { fs.unlinkSync(partPath); } catch { /* ignore */ }
        }
        this.state.status = 'error';
        this.state.error = err?.message || 'Gagal mengunduh file pembaruan.';
      }
    })();

    return this.getState();
  }

  public installDownloadedUpdate(): UpdaterState {
    if (!this.state.downloadedPath || !fs.existsSync(this.state.downloadedPath)) {
      this.state.status = 'error';
      this.state.error = 'File installer belum terunduh atau sudah dihapus.';
      return this.getState();
    }

    const installerPath = this.state.downloadedPath;
    this.state.status = 'installing';
    this.state.error = null;

    setTimeout(async () => {
      try {
        let launchErr = '';
        if (this.openInstallerHandler) {
          launchErr = await this.openInstallerHandler(installerPath);
          if (launchErr) {
            console.error('[Updater] shell.openPath error:', launchErr);
          }
        }
        if (!this.openInstallerHandler || launchErr) {
          if (process.platform === 'win32') {
            const child = spawn('explorer.exe', [installerPath], {
              detached: true,
              stdio: 'ignore',
            });
            child.unref();
          } else if (process.platform === 'darwin') {
            const child = spawn('open', [installerPath], { detached: true, stdio: 'ignore' });
            child.unref();
          } else {
            const child = spawn('xdg-open', [installerPath], { detached: true, stdio: 'ignore' });
            child.unref();
          }
        }
      } catch (err: any) {
        console.error('[Updater] Failed to launch installer:', err);
      }

      setTimeout(() => {
        if (this.beforeInstallQuitHandler) {
          this.beforeInstallQuitHandler();
        } else {
          process.exit(0);
        }
      }, 1200);
    }, 250);

    return this.getState();
  }
}
