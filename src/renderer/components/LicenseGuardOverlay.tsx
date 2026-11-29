import React, { useState } from 'react';
import { Lock, KeyRound, AlertTriangle, RefreshCw } from 'lucide-react';
import { PhotoEzLogo } from './PhotoEzLogo';

interface LicenseGuardOverlayProps {
  reason?: string;
  machineFingerprint: string;
  onActivated: () => void;
  onOpenPortal: () => void;
}

const getApiUrl = (endpoint: string) => {
  if (typeof window !== 'undefined' && window.location.port === '5173') {
    return `http://localhost:4000${endpoint}`;
  }
  return endpoint;
};

export const LicenseGuardOverlay: React.FC<LicenseGuardOverlayProps> = ({
  reason,
  machineFingerprint,
  onActivated,
  onOpenPortal,
}) => {
  const [key, setKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tapCount, setTapCount] = useState(0);

  const handleHiddenTap = () => {
    setTapCount((prev) => {
      if (prev + 1 >= 5) {
        onOpenPortal();
        return 0;
      }
      return prev + 1;
    });
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!key.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(getApiUrl('/api/v1/license/activate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ licenseKey: key.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        onActivated();
      } else {
        setError(data.error || 'Aktivasi gagal. Periksa kembali License Key Anda.');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-[#0D0E12] flex items-center justify-center p-6 select-none">
      {/* Hidden 5x Top-Left Tap for Technician / Admin */}
      <div
        className="absolute top-0 left-0 w-24 h-24 z-50 opacity-0 cursor-pointer"
        onClick={handleHiddenTap}
      />

      <div className="max-w-md w-full bg-[#161820] border border-white/10 rounded-3xl p-8 text-center shadow-2xl space-y-6">
        <div className="flex justify-center">
          <PhotoEzLogo variant="light" size="md" />
        </div>

        <div className="w-16 h-16 rounded-2xl bg-[#22B573]/15 text-[#22B573] border border-[#22B573]/25 flex items-center justify-center mx-auto">
          <Lock className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-black text-white">Aktivasi Lisensi PhotoEZ</h2>
          <p className="text-xs text-gray-400 leading-relaxed">
            {reason ||
              'Masukkan License Key yang Anda dapatkan dari Owner untuk mengaktifkan aplikasi Photobooth pada perangkat ini.'}
          </p>
          <p className="text-[11px] font-mono text-gray-500">
            Machine ID: {machineFingerprint || 'MENGHITUNG...'}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-300 text-xs font-medium flex items-center gap-2 text-left">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleActivate} className="space-y-3 text-left">
          <label className="block text-xs font-bold text-gray-300">
            License Key dari Owner
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="PEZ-LIC-XXXX-YYYY-ZZZZ"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              autoFocus
              className="flex-1 px-3.5 py-2.5 bg-[#0D0E12] border border-white/15 rounded-xl text-xs font-mono uppercase text-white focus:outline-none focus:border-[#22B573]"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2.5 rounded-xl bg-[#22B573] hover:bg-[#15945A] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
              <span>Aktivasi</span>
            </button>
          </div>
        </form>

        <p className="text-[11px] text-gray-500 pt-2">
          Belum punya License Key? Daftar &amp; berlangganan melalui portal web PhotoEZ.
        </p>
      </div>
    </div>
  );
};
