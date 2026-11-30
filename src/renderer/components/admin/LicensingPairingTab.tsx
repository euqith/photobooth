import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  Monitor,
  Copy,
  Check,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Plus,
  Unlink,
  Link2,
  Clock,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';
import { TenantOverview, LocalLicenseConfig } from '../../../shared/types';
import { copyToClipboard } from '../../utils/clipboard';

interface LicensingPairingTabProps {
  authToken: string | null;
  isLight: boolean;
  currentPin?: string;
  onUpdatePin?: (newPin: string) => Promise<void>;
}

const getApiUrl = (endpoint: string) => {
  if (typeof window !== 'undefined' && window.location.port === '5173') {
    return `http://localhost:4000${endpoint}`;
  }
  return endpoint;
};

export const LicensingPairingTab: React.FC<LicensingPairingTabProps> = ({
  authToken,
  isLight,
  currentPin = '1234',
  onUpdatePin,
}) => {
  const [overview, setOverview] = useState<TenantOverview | null>(null);
  const [localStatus, setLocalStatus] = useState<{
    paired: boolean;
    allowed: boolean;
    reason?: string;
    gracePeriodActive: boolean;
    graceRemainingHours: number;
    license: LocalLicenseConfig | null;
    machineFingerprint: string;
  } | null>(null);
  const [inputKey, setInputKey] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showCurrentPin, setShowCurrentPin] = useState(false);
  const [savingPin, setSavingPin] = useState(false);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPin.trim() || newPin.trim().length < 4) {
      setFeedback({ ok: false, msg: 'PIN minimal 4 digit/karakter.' });
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setFeedback({ ok: false, msg: 'Konfirmasi PIN tidak cocok.' });
      return;
    }
    if (!onUpdatePin) return;
    setSavingPin(true);
    try {
      await onUpdatePin(newPin.trim());
      setFeedback({ ok: true, msg: 'PIN Kiosk akun berhasil diperbarui & disinkronkan!' });
      setNewPin('');
      setConfirmPin('');
    } catch (err: any) {
      setFeedback({ ok: false, msg: err?.message || 'Gagal memperbarui PIN' });
    } finally {
      setSavingPin(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const localRes = await fetch(getApiUrl('/api/v1/license/local'));
      const localJson = await localRes.json();
      if (localJson.success) setLocalStatus(localJson);

      if (authToken) {
        const tenantRes = await fetch(getApiUrl('/api/v1/tenant/licenses'), {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        const tenantJson = await tenantRes.json();
        if (tenantJson.success) setOverview(tenantJson.overview);
      }
    } catch (err) {
      console.error('Failed to load licensing info:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [authToken]);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputKey.trim()) return;
    setFeedback(null);
    try {
      const res = await fetch(getApiUrl('/api/v1/license/activate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ licenseKey: inputKey.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setFeedback({ ok: true, msg: 'Mesin Kiosk berhasil dipairing dengan License Key!' });
        setInputKey('');
        loadData();
      } else {
        setFeedback({ ok: false, msg: data.error || 'Gagal mengaktifkan key' });
      }
    } catch (err: any) {
      setFeedback({ ok: false, msg: err.message });
    }
  };

  const handleUnbind = async () => {
    await fetch(getApiUrl('/api/v1/license/unbind'), { method: 'POST' });
    setFeedback({ ok: true, msg: 'Lisensi pada mesin lokal berhasil dilepas (Unbind).' });
    loadData();
  };

  const handleGenerateKey = async () => {
    if (!authToken) return;
    const res = await fetch(getApiUrl('/api/v1/tenant/licenses/generate'), {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const data = await res.json();
    if (data.success) {
      setFeedback({ ok: true, msg: `License Key baru berhasil dibuat: ${data.license.licenseKey}` });
      loadData();
    } else {
      setFeedback({ ok: false, msg: data.error || 'Gagal membuat key baru' });
    }
  };

  const handleCopy = async (k: string) => {
    const ok = await copyToClipboard(k);
    if (ok) {
      setCopiedKey(k);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  const cardBg = isLight ? 'bg-white border-[#E8EDF1]' : 'bg-[#1E293B] border-slate-700';
  const textPrimary = isLight ? 'text-[#17212B]' : 'text-slate-100';
  const textMuted = isLight ? 'text-[#6B7280]' : 'text-slate-400';

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            feedback.ok
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300'
          }`}
        >
          {feedback.ok ? <ShieldCheck className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Local Kiosk Pairing Card */}
        <div className={`rounded-2xl border p-6 space-y-5 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center">
                <Monitor className="w-5 h-5" />
              </div>
              <div>
                <h3 className={`text-base font-bold ${textPrimary}`}>Status Pairing Mesin Kiosk Lokal</h3>
                <p className={`text-xs ${textMuted}`}>
                  Hardware Fingerprint: <code className="font-mono">{localStatus?.machineFingerprint || '...'}</code>
                </p>
              </div>
            </div>
            <button
              onClick={loadData}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {localStatus?.paired && localStatus.license ? (
            <div
              className={`p-4 rounded-xl border space-y-2.5 ${
                localStatus.allowed
                  ? 'bg-emerald-500/5 border-emerald-500/25'
                  : 'bg-rose-500/5 border-rose-500/25'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Status Kiosk
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    localStatus.allowed
                      ? 'bg-emerald-500 text-white'
                      : 'bg-rose-500 text-white'
                  }`}
                >
                  {localStatus.allowed ? 'TERHUBUNG & AKTIF' : `TERKUNCI (${localStatus.license.status})`}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className={textMuted}>License Key Terpasang:</span>
                <code className={`font-mono font-bold ${textPrimary}`}>{localStatus.license.licenseKey}</code>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className={textMuted}>Paket / Pemilik:</span>
                <span className={`font-semibold ${textPrimary}`}>
                  {localStatus.license.planName} ({localStatus.license.businessName})
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className={textMuted}>Offline Grace Period:</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {localStatus.graceRemainingHours} Jam Tersisa (Maks 72 Jam)
                </span>
              </div>

              {localStatus.reason && (
                <p className="text-xs text-rose-500 font-semibold pt-1">{localStatus.reason}</p>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  onClick={handleUnbind}
                  className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Unlink className="w-3.5 h-3.5" />
                  <span>Lepas Lisensi (Unbind PC)</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-600 dark:text-amber-300 text-xs font-medium">
              Mesin PC Kiosk ini belum diaktivasi. Masukkan License Key di bawah untuk memulai operasional.
            </div>
          )}

          {/* Pair Form */}
          <form onSubmit={handleActivate} className="space-y-2">
            <label className={`block text-xs font-bold ${textPrimary}`}>
              Pasang / Ganti License Key pada Mesin Ini
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="PEZ-LIC-XXXX-YYYY-ZZZZ"
                value={inputKey}
                onChange={(e) => setInputKey(e.target.value)}
                className={`flex-1 px-3.5 py-2.5 rounded-xl border text-xs font-mono uppercase ${
                  isLight
                    ? 'bg-gray-50 border-gray-200 text-gray-900'
                    : 'bg-slate-800 border-slate-700 text-white'
                }`}
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[#22B573] hover:bg-[#15945A] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Pair Key</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right: Tenant Account Subscription & Keys */}
        <div className={`rounded-2xl border p-6 space-y-5 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#22B573]/15 text-[#22B573] flex items-center justify-center">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className={`text-base font-bold ${textPrimary}`}>Langganan &amp; Daftar License Key Anda</h3>
                <p className={`text-xs ${textMuted}`}>
                  {overview
                    ? `${overview.user.businessName} — Paket ${overview.subscription.planName}`
                    : 'Login dengan akun PhotoEZ untuk melihat daftar License Key Anda.'}
                </p>
              </div>
            </div>

            {overview && (
              <button
                onClick={handleGenerateKey}
                className="px-3 py-1.5 rounded-xl bg-[#22B573]/15 hover:bg-[#22B573]/25 text-[#22B573] text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Key Baru</span>
              </button>
            )}
          </div>

          {overview ? (
            <>
              <div
                className={`p-4 rounded-xl border grid grid-cols-3 gap-3 text-center ${
                  isLight ? 'bg-gray-50 border-gray-200' : 'bg-slate-800/60 border-slate-700'
                }`}
              >
                <div>
                  <div className={`text-[10px] uppercase font-bold ${textMuted}`}>Status</div>
                  <div className="text-sm font-black text-[#22B573] mt-0.5">
                    {overview.subscription.status}
                  </div>
                </div>
                <div>
                  <div className={`text-[10px] uppercase font-bold ${textMuted}`}>Sisa Aktif</div>
                  <div className={`text-sm font-black mt-0.5 ${textPrimary}`}>
                    {overview.isLifetime ? 'Lifetime' : `${overview.remainingDays ?? 0} Hari`}
                  </div>
                </div>
                <div>
                  <div className={`text-[10px] uppercase font-bold ${textMuted}`}>Kuota Mesin</div>
                  <div className={`text-sm font-black mt-0.5 ${textPrimary}`}>
                    {overview.licenses.length} / {overview.subscription.maxDevices}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                {overview.licenses.map((lic) => (
                  <div
                    key={lic.licenseKey}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                      isLight ? 'border-gray-200 bg-white' : 'border-slate-700 bg-slate-800/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <code className={`font-mono text-xs font-bold ${textPrimary}`}>
                          {lic.licenseKey}
                        </code>
                        <button
                          onClick={() => handleCopy(lic.licenseKey)}
                          className="p-1 text-gray-400 hover:text-[#22B573] cursor-pointer"
                        >
                          {copiedKey === lic.licenseKey ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <div className={`text-[11px] mt-0.5 ${textMuted}`}>
                        {lic.machineFingerprint
                          ? `Terpasang di: ${lic.deviceName} (${lic.machineFingerprint.slice(0, 8)}...)`
                          : 'Belum terpasang di mesin manapun'}
                      </div>
                    </div>

                    {!lic.machineFingerprint && (
                      <button
                        onClick={() => setInputKey(lic.licenseKey)}
                        className="px-2.5 py-1 rounded-lg bg-[#22B573]/10 text-[#22B573] text-[11px] font-bold cursor-pointer"
                      >
                        Pakai di PC Ini
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className={`text-xs py-6 text-center ${textMuted}`}>
              Anda sedang membuka Admin melalui PIN Kiosk lokal tanpa login akun SaaS.
            </div>
          )}
        </div>
      </div>

      {/* Ganti PIN Keamanan Kiosk (Per Akun) */}
      <div className={`rounded-2xl border p-6 space-y-4 ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`text-base font-bold ${textPrimary}`}>
                Pengaturan PIN Operator Kiosk (Per Akun)
              </h3>
              <p className={`text-xs ${textMuted}`}>
                PIN digunakan untuk membuka menu Setting tersembunyi (tap 5x pojok kiri atas) di layar Kiosk PC lokal.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className={textMuted}>PIN Saat Ini:</span>
            <code
              className={`px-2.5 py-1 rounded-lg font-mono font-bold ${
                isLight ? 'bg-gray-100 text-gray-800' : 'bg-slate-800 text-slate-200'
              }`}
            >
              {showCurrentPin ? currentPin : '••••'}
            </code>
            <button
              type="button"
              onClick={() => setShowCurrentPin(!showCurrentPin)}
              className="p-1.5 rounded-lg text-gray-400 hover:text-[#22B573] cursor-pointer"
              title="Tampilkan / Sembunyikan PIN"
            >
              {showCurrentPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <form onSubmit={handleSavePin} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>PIN Baru</label>
            <input
              type="password"
              inputMode="numeric"
              placeholder="Minimal 4 digit (mis: 5678)"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-mono ${
                isLight
                  ? 'bg-gray-50 border-gray-200 text-gray-900'
                  : 'bg-slate-800 border-slate-700 text-white'
              }`}
            />
          </div>
          <div>
            <label className={`block text-xs font-semibold mb-1.5 ${textMuted}`}>Konfirmasi PIN Baru</label>
            <input
              type="password"
              inputMode="numeric"
              placeholder="Ulangi PIN baru"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs font-mono ${
                isLight
                  ? 'bg-gray-50 border-gray-200 text-gray-900'
                  : 'bg-slate-800 border-slate-700 text-white'
              }`}
            />
          </div>
          <button
            type="submit"
            disabled={savingPin}
            className="py-2.5 px-4 rounded-xl bg-[#22B573] hover:bg-[#15945A] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-60"
          >
            {savingPin ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Lock className="w-3.5 h-3.5" />}
            <span>Simpan PIN Baru</span>
          </button>
        </form>
      </div>
    </div>
  );
};
