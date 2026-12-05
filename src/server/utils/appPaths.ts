import fs from 'fs';
import os from 'os';
import path from 'path';

/**
 * Resolves writable runtime directories vs read-only bundled directories.
 * In packaged Electron (`app.asar` / `C:\Program Files\PhotoEZ`), `__dirname` is inside a read-only
 * ASAR archive and `process.cwd()` may be a read-only Program Files folder, so all writable data
 * (sessions, output, config, synced templates) MUST live under `PHOTOEZ_DATA_DIR` (Electron userData).
 */
export function isPackagedRuntime(): boolean {
  return Boolean(process.env.PHOTOEZ_DATA_DIR) || __dirname.includes('app.asar');
}

export function getDataRoot(): string {
  if (process.env.PHOTOEZ_DATA_DIR) {
    return process.env.PHOTOEZ_DATA_DIR;
  }
  if (__dirname.includes('app.asar')) {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return path.join(appData, 'PhotoEZ');
  }
  // Dev / standalone Node mode: repository root
  return path.resolve(__dirname, '../../..');
}

export function getConfigDir(): string {
  return path.join(getDataRoot(), 'config');
}

export function getOutputDir(): string {
  return path.join(getDataRoot(), 'output');
}

export function getSessionsDir(): string {
  return path.join(getOutputDir(), 'sessions');
}

export function getBundledPublicDir(): string {
  // In packaged Electron, prefer unpacked resources/public outside app.asar so native C++ modules (sharp) can read files directly
  if (isPackagedRuntime() && process.resourcesPath) {
    const unpackedPublic = path.join(process.resourcesPath, 'public');
    if (fs.existsSync(unpackedPublic)) {
      return unpackedPublic;
    }
  }
  return path.resolve(__dirname, '../../../public');
}

export function getWritableTemplatesDir(): string {
  if (!isPackagedRuntime()) {
    return path.join(getBundledPublicDir(), 'templates');
  }
  return path.join(getDataRoot(), 'templates');
}

/**
 * Resolves a template PNG path by checking the writable templates directory first
 * (for newly uploaded or cloud-synced templates), then falling back to bundled templates.
 */
export function resolveTemplateImagePath(templateId: string): string | null {
  const filename = `${templateId}.png`;
  const writablePath = path.join(getWritableTemplatesDir(), filename);
  if (fs.existsSync(writablePath)) return writablePath;

  const bundledPath = path.join(getBundledPublicDir(), 'templates', filename);
  if (fs.existsSync(bundledPath)) return bundledPath;

  return null;
}

export function getBundledManifestPath(): string {
  return path.resolve(__dirname, '../../shared/templates.manifest.json');
}

export const DEFAULT_CLOUD_API_URL = 'https://photoez.kurisu.id';

export function getCloudApiUrl(): string {
  if (process.env.CLOUD_API_URL) {
    return process.env.CLOUD_API_URL;
  }
  return isPackagedRuntime() ? DEFAULT_CLOUD_API_URL : '';
}

export function getWritableManifestPath(): string {
  if (!isPackagedRuntime()) {
    return getBundledManifestPath();
  }
  return path.join(getConfigDir(), 'templates.manifest.json');
}
