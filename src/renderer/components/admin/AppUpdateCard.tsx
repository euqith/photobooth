import React, { useEffect, useState } from 'react';
import { RefreshCw, Download, CheckCircle2, AlertTriangle, ArrowUpCircle, Rocket } from 'lucide-react';

interface UpdaterState {
  currentVersion: string;
  latestVersion: string | null;
  updateAvailable: boolean;
  status: 'idle' | 'checking' | 'up_to_date' | 'available' | 'downloading' | 'downloaded' | 'installing' | 'error';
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
  platform: string;
  arch: string;
}

interface AppUpdateCardProps {
  getApiUrl: (path: string) => string;
  isLight: boolean;
  onVersionLoaded?: (version: string) => void;
}

const formatBytes = (bytes: number) => {
  if (!bytes || bytes <= 0) return '0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const AppUpdateCard: React.FC<AppUpdateCardProps> = ({ getApiUrl, isLight, onVersionLoaded }) => {
  const [state, setState] = useState<UpdaterState | null>(null);
  const [busy, setBusy] = useState(false);

  const fetchStatus = async () => {
    try {
      const res = await fetch(getApiUrl('/api/app/update/status'));
      const data: UpdaterState = await res.json();
      setState(data);
      if (data?.currentVersion) onVersionLoaded?.(data.currentVersion);
    } catch {
      // ignore if offline/cloud-only
    }
  };

  useEffect(() => {
    void fetchStatus();
  }, []);

  // Poll download progress while downloading
  useEffect(() => {
    if (state?.status !== 'downloading') return;
    const timer = setInterval(() => {
      void fetchStatus();
    }, 600);
    return () => clearInterval(timer);
  }, [state?.status]);

  const handleCheckUpdate = async () => {
    setBusy(true);
    try {
      const res = await fetch(getApiUrl('/api/app/update/check'), { method: 'POST' });
      const data: UpdaterState = await res.json();
      setState(data);
      if (data?.currentVersion) onVersionLoaded?.(data.currentVersion);
    } catch (err: any) {
      setState((prev) =>
        prev
          ? { ...prev, status: 'error', error: err?.message || 'Gagal menghubungi server update.' }
          : null
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async () => {
    setBusy(true);
    try {
      const res = await fetch(getApiUrl('/api/app/update/download'), { method: 'POST' });
      const data: UpdaterState = await res.json();
      setState(data);
    } catch (err: any) {
      setState((prev) =>
        prev ? { ...prev, status: 'error', error: err?.message || 'Gagal memulai unduhan.' } : null
      );
    } finally {
      setBusy(false);
    }
  };

  const handleInstall = async () => {
    setBusy(true);
    try {
      const res = await fetch(getApiUrl('/api/app/update/install'), { method: 'POST' });
      const data: UpdaterState = await res.json();
      setState(data);
    } catch (err: any) {
      setState((prev) =>
        prev ? { ...prev, status: 'error', error: err?.message || 'Gagal menjalankan installer.' } : null
      );
    } finally {
      setBusy(false);
    }
  };

  const currentVersion = state?.currentVersion || '1.0.0';
  const status = state?.status || 'idle';
  const isChecking = busy || status === 'checking';
  const isDownloading = status === 'downloading';
  const isDownloaded = status === 'downloaded';
  const isInstalling = status === 'installing';

  return (
    <div
      className={`rounded-2xl border p-5 transition-all ${
        isLight
          ? 'bg-white border-[#E8EDF1] shadow-sm'
          : 'bg-[#0F172A] border-slate-800'
      }`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <ArrowUpCircle className="w-6 h-6 text-[#22B573]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h4 className={`text-sm font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Pembaruan Aplikasi (OTA Update)
              </h4>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#22B573]/15 text-[#22B573] border border-[#22B573]/30">
                Current: v{currentVersion}
              </span>
              {state?.latestVersion && state.updateAvailable && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                  Terbaru: v{state.latestVersion}
                </span>
              )}
            </div>

            <p className={`text-xs mt-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
              {status === 'idle' && 'Klik Check Update untuk memeriksa versi installer terbaru dari GitHub Releases.'}
              {status === 'checking' && 'Memeriksa rilis terbaru...'}
              {status === 'up_to_date' && (
                <span className="inline-flex items-center gap-1.5 text-emerald-500 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Aplikasi sudah menggunakan versi terbaru (v{currentVersion}).
                </span>
              )}
              {status === 'available' && (
                <span className="text-amber-400 font-semibold">
                  Update v{state?.latestVersion} tersedia
                  {state?.assetName ? ` (${state.assetName} • ${formatBytes(state.assetSize)})` : ''}.
                </span>
              )}
              {status === 'downloading' && (
                <span className="text-cyan-400 font-semibold">
                  Mengunduh update v{state?.latestVersion}... {state?.progress ?? 0}% (
                  {formatBytes(state?.downloadedBytes || 0)} / {formatBytes(state?.totalBytes || 0)})
                </span>
              )}
              {status === 'downloaded' && (
                <span className="text-emerald-400 font-semibold">
                  Installer v{state?.latestVersion} siap dipasang. Aplikasi akan menutup otomatis saat update dimulai.
                </span>
              )}
              {status === 'installing' && 'Menutup aplikasi dan menjalankan installer pembaruan...'}
              {status === 'error' && (
                <span className="inline-flex items-center gap-1.5 text-rose-400 font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  {state?.error || 'Terjadi kesalahan saat memeriksa pembaruan.'}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCheckUpdate}
            disabled={isChecking || isDownloading || isInstalling}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2 ${
              isLight
                ? 'bg-gray-50 hover:bg-gray-100 text-slate-700 border-[#E8EDF1]'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin text-[#22B573]' : ''}`} />
            <span>Check Update</span>
          </button>

          {state?.updateAvailable && state.downloadUrl && !isDownloaded && !isInstalling && (
            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloading}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#22B573] hover:bg-[#1a965e] text-white shadow-md shadow-emerald-500/20 transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isDownloading ? `Mengunduh ${state.progress}%` : `Download v${state.latestVersion}`}</span>
            </button>
          )}

          {isDownloaded && (
            <button
              type="button"
              onClick={handleInstall}
              disabled={isInstalling}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white shadow-md shadow-emerald-500/25 transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2"
            >
              <Rocket className="w-3.5 h-3.5" />
              <span>Install &amp; Update Sekarang</span>
            </button>
          )}
        </div>
      </div>

      {isDownloading && (
        <div className="mt-3 w-full h-2 rounded-full bg-slate-800/40 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#22B573] to-cyan-400 transition-all duration-300"
            style={{ width: `${state?.progress ?? 0}%` }}
          />
        </div>
      )}
    </div>
  );
};
