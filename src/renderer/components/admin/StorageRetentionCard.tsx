import React, { useState, useEffect } from 'react';
import { HardDrive, Trash2, RefreshCw, Cloud, CheckCircle2 } from 'lucide-react';
import { StorageHealthInfo } from '../../../shared/types';

interface StorageRetentionCardProps {
  isLight: boolean;
}

const getApiUrl = (endpoint: string) => {
  if (typeof window !== 'undefined' && window.location.port === '5173') {
    return `http://localhost:4000${endpoint}`;
  }
  return endpoint;
};

export const StorageRetentionCard: React.FC<StorageRetentionCardProps> = ({ isLight }) => {
  const [health, setHealth] = useState<StorageHealthInfo | null>(null);
  const [purgeMsg, setPurgeMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadHealth = async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiUrl('/api/v1/storage/health'));
      const data = await res.json();
      if (data.success) setHealth(data.health);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHealth();
  }, []);

  const handlePurge = async (dryRun: boolean) => {
    const res = await fetch(getApiUrl('/api/v1/storage/purge-expired'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dryRun }),
    });
    const data = await res.json();
    if (data.success) {
      const mb = (data.freedBytes / (1024 * 1024)).toFixed(2);
      setPurgeMsg(
        dryRun
          ? `Dry-Run Preview: ${data.purgedCount} sesi (>90 hari) siap dibersihkan (${mb} MB).`
          : `Pembersihan selesai: ${data.purgedCount} sesi dihapus, menghemat ${mb} MB.`
      );
      loadHealth();
    }
  };

  const cardBg = isLight ? 'bg-white border-[#E8EDF1]' : 'bg-[#1E293B] border-slate-700';
  const textPrimary = isLight ? 'text-[#17212B]' : 'text-slate-100';
  const textMuted = isLight ? 'text-[#6B7280]' : 'text-slate-400';

  const sizeMb = health ? (health.outputSizeBytes / (1024 * 1024)).toFixed(2) : '0.00';

  return (
    <div className={`rounded-2xl border p-6 space-y-4 ${cardBg}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-[#22B573] flex items-center justify-center">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <h3 className={`text-base font-bold ${textPrimary}`}>
              Cloud Sync &amp; Kebijakan Retensi Media (90 Hari)
            </h3>
            <p className={`text-xs ${textMuted}`}>
              Pembersihan otomatis media &gt; 3 bulan pukul 03:00 AM (data finansial tetap tersimpan).
            </p>
          </div>
        </div>
        <button
          onClick={loadHealth}
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className={`p-3 rounded-xl border ${isLight ? 'bg-gray-50 border-gray-200' : 'bg-slate-800/60 border-slate-700'}`}>
          <div className={`text-[10px] font-bold uppercase ${textMuted}`}>Total Sesi Media</div>
          <div className={`text-lg font-black mt-0.5 ${textPrimary}`}>{health?.totalSessions ?? 0}</div>
        </div>
        <div className={`p-3 rounded-xl border ${isLight ? 'bg-gray-50 border-gray-200' : 'bg-slate-800/60 border-slate-700'}`}>
          <div className={`text-[10px] font-bold uppercase ${textMuted}`}>Ukuran Output</div>
          <div className={`text-lg font-black mt-0.5 ${textPrimary}`}>{sizeMb} MB</div>
        </div>
        <div className={`p-3 rounded-xl border ${isLight ? 'bg-gray-50 border-gray-200' : 'bg-slate-800/60 border-slate-700'}`}>
          <div className={`text-[10px] font-bold uppercase ${textMuted}`}>Media &gt; 90 Hari</div>
          <div className="text-lg font-black mt-0.5 text-amber-500">
            {health?.expiredMediaSessions ?? 0}
          </div>
        </div>
        <div className={`p-3 rounded-xl border ${isLight ? 'bg-gray-50 border-gray-200' : 'bg-slate-800/60 border-slate-700'}`}>
          <div className={`text-[10px] font-bold uppercase ${textMuted}`}>Antrean Cloud Sync</div>
          <div className="text-lg font-black mt-0.5 text-[#22B573] flex items-center gap-1">
            <Cloud className="w-4 h-4" />
            {health?.pendingSyncCount ?? 0}
          </div>
        </div>
      </div>

      {purgeMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{purgeMsg}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <button
          onClick={() => handlePurge(true)}
          className={`px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
            isLight
              ? 'border-gray-200 hover:bg-gray-50 text-gray-700'
              : 'border-slate-700 hover:bg-slate-800 text-slate-200'
          }`}
        >
          Dry-Run Preview (&gt;90 Hari)
        </button>
        <button
          onClick={() => handlePurge(false)}
          className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Purge Media Kedaluwarsa</span>
        </button>
      </div>
    </div>
  );
};
