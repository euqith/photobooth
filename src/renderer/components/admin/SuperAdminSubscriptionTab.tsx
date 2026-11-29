import React, { useState, useEffect } from 'react';
import {
  Shield,
  Users,
  KeyRound,
  PauseCircle,
  PlayCircle,
  Ban,
  CheckCircle2,
  Clock,
  Plus,
  RefreshCw,
  Copy,
  Check,
  Calendar,
  Zap,
  Monitor,
} from 'lucide-react';
import { TenantOverview, SubscriptionPreset, SubscriptionStatus } from '../../../shared/types';
import { copyToClipboard } from '../../utils/clipboard';

interface SuperAdminSubscriptionTabProps {
  authToken: string;
  isLight: boolean;
}

const getApiUrl = (endpoint: string) => {
  if (typeof window !== 'undefined' && window.location.port === '5173') {
    return `http://localhost:4000${endpoint}`;
  }
  return endpoint;
};

const PRESET_OPTIONS: { value: SubscriptionPreset; label: string }[] = [
  { value: 'EVENT_1D', label: 'Per-Event (1 Hari / 24 Jam)' },
  { value: 'EVENT_3D', label: 'Weekend Event (3 Hari)' },
  { value: 'WEEKLY_7D', label: 'Mingguan (7 Hari)' },
  { value: 'MONTHLY_1M', label: 'Bulanan (30 Hari)' },
  { value: 'QUARTERLY_3M', label: 'Triwulan (90 Hari)' },
  { value: 'SEMIANNUAL_6M', label: '6 Bulan (180 Hari)' },
  { value: 'YEARLY_1Y', label: 'Tahunan (365 Hari)' },
  { value: 'LIFETIME', label: 'Lifetime Permanent' },
  { value: 'CUSTOM', label: 'Custom Tanggal & Jam' },
];

export const SuperAdminSubscriptionTab: React.FC<SuperAdminSubscriptionTabProps> = ({
  authToken,
  isLight,
}) => {
  const [tenants, setTenants] = useState<TenantOverview[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<TenantOverview | null>(null);
  const [preset, setPreset] = useState<SubscriptionPreset>('MONTHLY_1M');
  const [customDate, setCustomDate] = useState<string>('');
  const [maxDevices, setMaxDevices] = useState<number>(1);
  const [statusOverride, setStatusOverride] = useState<SubscriptionStatus>('ACTIVE');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const fetchTenants = async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiUrl('/api/v1/superadmin/tenants'), {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.tenants)) {
        setTenants(data.tenants);
        if (selectedTenant) {
          const updated = data.tenants.find((t: TenantOverview) => t.user.id === selectedTenant.user.id);
          if (updated) setSelectedTenant(updated);
        }
      }
    } catch (err) {
      console.error('Failed to fetch tenants:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTenants();
  }, [authToken]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleUpdateSubscription = async (
    userId: string,
    payload: {
      preset?: SubscriptionPreset;
      customExpiresAt?: number | null;
      quickExtendDays?: number;
      maxDevices?: number;
      status?: SubscriptionStatus;
    }
  ) => {
    try {
      const res = await fetch(getApiUrl(`/api/v1/superadmin/tenants/${userId}/subscription`), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.success) {
        showToast('Pengaturan langganan berhasil diperbarui!');
        fetchTenants();
      } else {
        alert(data.error || 'Gagal memperbarui langganan');
      }
    } catch (err: any) {
      alert('Error: ' + err.message);
    }
  };

  const handleToggleFreeze = async (userId: string, freeze: boolean) => {
    const res = await fetch(getApiUrl(`/api/v1/superadmin/tenants/${userId}/freeze`), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ freeze }),
    });
    const data = await res.json();
    if (data.success) {
      showToast(freeze ? 'Langganan dibekukan (PAUSED).' : 'Langganan diaktifkan kembali (RESUMED).');
      fetchTenants();
    }
  };

  const handleSuspend = async (userId: string, suspend: boolean) => {
    const res = await fetch(getApiUrl(`/api/v1/superadmin/tenants/${userId}/suspend`), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ suspend }),
    });
    const data = await res.json();
    if (data.success) {
      showToast(
        suspend
          ? 'Tenant disuspend! Mesin Kiosk terkait otomatis terkunci.'
          : 'Tenant diaktifkan kembali.'
      );
      fetchTenants();
    }
  };

  const handleGenerateKey = async (userId: string) => {
    const res = await fetch(getApiUrl(`/api/v1/superadmin/tenants/${userId}/generate-key`), {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const data = await res.json();
    if (data.success) {
      showToast(`License Key baru dibuat: ${data.license.licenseKey}`);
      fetchTenants();
    } else {
      alert(data.error || 'Gagal membuat License Key');
    }
  };

  const handleCopy = async (key: string) => {
    const ok = await copyToClipboard(key);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  const cardBg = isLight ? 'bg-white border-[#E8EDF1]' : 'bg-[#1E293B] border-slate-700';
  const textPrimary = isLight ? 'text-[#17212B]' : 'text-slate-100';
  const textMuted = isLight ? 'text-[#6B7280]' : 'text-slate-400';

  const getStatusBadge = (t: TenantOverview) => {
    const s = t.subscription.status;
    if (s === 'ACTIVE') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          {t.isLifetime ? 'ACTIVE (Lifetime)' : `ACTIVE (${t.remainingDays} Hari)`}
        </span>
      );
    }
    if (s === 'TRIAL') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          TRIAL ({t.remainingDays} Hari)
        </span>
      );
    }
    if (s === 'PAUSED') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
          <PauseCircle className="w-3 h-3" />
          PAUSED ({t.remainingDays} Hari Beku)
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
        <Ban className="w-3 h-3" />
        {s}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className={`rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4 ${cardBg}`}>
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#22B573]/15 text-[#22B573] flex items-center justify-center">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h2 className={`text-lg font-bold ${textPrimary}`}>
              Super-Admin Master Subscription &amp; Tenant Control
            </h2>
            <p className={`text-xs ${textMuted}`}>
              Kelola masa berlangganan seluruh penyewa PhotoEZ, durasi preset, freeze/pause, dan remote kill-switch.
            </p>
          </div>
        </div>

        <button
          onClick={fetchTenants}
          className="px-4 py-2 rounded-xl bg-[#22B573] hover:bg-[#15945A] text-white text-xs font-bold flex items-center gap-2 transition-all cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Tenants Table */}
      <div className={`rounded-2xl border overflow-hidden ${cardBg}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr
                className={`text-[11px] uppercase tracking-wider border-b ${
                  isLight
                    ? 'bg-gray-50 text-gray-500 border-[#E8EDF1]'
                    : 'bg-slate-800/70 text-slate-400 border-slate-700'
                }`}
              >
                <th className="py-3.5 px-4 font-bold">Tenant / Bisnis</th>
                <th className="py-3.5 px-4 font-bold">Status &amp; Sisa Waktu</th>
                <th className="py-3.5 px-4 font-bold">Paket &amp; Kuota</th>
                <th className="py-3.5 px-4 font-bold">License Key &amp; Device</th>
                <th className="py-3.5 px-4 font-bold text-right">Aksi Cepat</th>
              </tr>
            </thead>
            <tbody className={`divide-y text-xs ${isLight ? 'divide-[#E8EDF1]' : 'divide-slate-700/70'}`}>
              {tenants.map((t) => (
                <tr
                  key={t.user.id}
                  className={isLight ? 'hover:bg-gray-50/80' : 'hover:bg-slate-800/40'}
                >
                  <td className="py-3.5 px-4">
                    <div className={`font-bold ${textPrimary}`}>{t.user.businessName}</div>
                    <div className={`text-[11px] ${textMuted}`}>
                      {t.user.name} &bull; {t.user.email}
                    </div>
                    {t.user.role === 'SUPER_ADMIN' && (
                      <span className="inline-block mt-1 px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] font-bold">
                        OWNER / SUPER ADMIN
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">{getStatusBadge(t)}</td>
                  <td className="py-3.5 px-4">
                    <div className={`font-semibold ${textPrimary}`}>{t.subscription.planName}</div>
                    <div className={`text-[11px] ${textMuted}`}>
                      Kuota: {t.licenses.length} / {t.subscription.maxDevices} Mesin
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="space-y-1">
                      {t.licenses.map((lic) => (
                        <div key={lic.licenseKey} className="flex items-center gap-1.5">
                          <code
                            className={`px-2 py-0.5 rounded font-mono text-[11px] ${
                              isLight ? 'bg-gray-100 text-gray-800' : 'bg-slate-800 text-slate-200'
                            }`}
                          >
                            {lic.licenseKey}
                          </code>
                          <button
                            onClick={() => handleCopy(lic.licenseKey)}
                            className="p-1 text-gray-400 hover:text-[#22B573] cursor-pointer"
                            title="Salin Key"
                          >
                            {copiedKey === lic.licenseKey ? (
                              <Check className="w-3 h-3 text-emerald-500" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                          {lic.machineFingerprint ? (
                            <span className="text-[10px] text-emerald-500 font-semibold flex items-center gap-0.5">
                              <Monitor className="w-3 h-3" /> {lic.deviceName || 'Bound'}
                            </span>
                          ) : (
                            <span className="text-[10px] text-gray-400">Unbound</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {t.user.role !== 'SUPER_ADMIN' && (
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          onClick={() => {
                            setSelectedTenant(t);
                            setMaxDevices(t.subscription.maxDevices);
                            setStatusOverride(t.subscription.status);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#22B573]/15 hover:bg-[#22B573]/25 text-[#22B573] font-bold text-[11px] cursor-pointer"
                        >
                          Atur Durasi
                        </button>
                        <button
                          onClick={() => handleToggleFreeze(t.user.id, t.subscription.status !== 'PAUSED')}
                          className="px-2.5 py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-500 font-bold text-[11px] cursor-pointer"
                        >
                          {t.subscription.status === 'PAUSED' ? 'Resume' : 'Freeze'}
                        </button>
                        <button
                          onClick={() => handleSuspend(t.user.id, t.subscription.status !== 'SUSPENDED')}
                          className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] cursor-pointer ${
                            t.subscription.status === 'SUSPENDED'
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : 'bg-rose-500/15 text-rose-500'
                          }`}
                        >
                          {t.subscription.status === 'SUSPENDED' ? 'Aktifkan' : 'Suspend'}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Duration & Preset Editor Drawer/Card */}
      {selectedTenant && (
        <div className={`rounded-2xl border p-6 space-y-5 ${cardBg}`}>
          <div className="flex items-center justify-between border-b pb-4 border-gray-200 dark:border-slate-700">
            <div>
              <h3 className={`text-base font-bold ${textPrimary}`}>
                Atur Durasi &amp; Lisensi: {selectedTenant.user.businessName}
              </h3>
              <p className={`text-xs ${textMuted}`}>{selectedTenant.user.email}</p>
            </div>
            <button
              onClick={() => setSelectedTenant(null)}
              className={`text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer ${
                isLight ? 'border-gray-200 text-gray-600' : 'border-slate-700 text-slate-300'
              }`}
            >
              Tutup
            </button>
          </div>

          {/* 1-Click Quick Extend */}
          <div>
            <label className={`block text-xs font-bold mb-2 ${textPrimary}`}>
              ⚡ 1-Klik Perpanjang Durasi (Quick Extend)
            </label>
            <div className="flex flex-wrap gap-2">
              {[
                { days: 1, label: '+1 Hari' },
                { days: 7, label: '+7 Hari' },
                { days: 30, label: '+30 Hari' },
                { days: 90, label: '+90 Hari' },
                { days: 365, label: '+365 Hari' },
              ].map((btn) => (
                <button
                  key={btn.days}
                  onClick={() =>
                    handleUpdateSubscription(selectedTenant.user.id, { quickExtendDays: btn.days })
                  }
                  className="px-3.5 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-bold cursor-pointer transition-all"
                >
                  {btn.label}
                </button>
              ))}
              <button
                onClick={() => handleGenerateKey(selectedTenant.user.id)}
                className="px-3.5 py-2 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Generate Key Baru</span>
              </button>
            </div>
          </div>

          {/* Preset / Custom Date Form */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-2">
            <div>
              <label className={`block text-xs font-bold mb-1.5 ${textMuted}`}>Preset Durasi</label>
              <select
                value={preset}
                onChange={(e) => setPreset(e.target.value as SubscriptionPreset)}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold ${
                  isLight
                    ? 'bg-gray-50 border-gray-200 text-gray-800'
                    : 'bg-slate-800 border-slate-700 text-white'
                }`}
              >
                {PRESET_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {preset === 'CUSTOM' && (
              <div>
                <label className={`block text-xs font-bold mb-1.5 ${textMuted}`}>
                  Tanggal &amp; Jam Berakhir
                </label>
                <input
                  type="datetime-local"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border text-xs ${
                    isLight
                      ? 'bg-gray-50 border-gray-200 text-gray-800'
                      : 'bg-slate-800 border-slate-700 text-white'
                  }`}
                />
              </div>
            )}

            <div>
              <label className={`block text-xs font-bold mb-1.5 ${textMuted}`}>Status</label>
              <select
                value={statusOverride}
                onChange={(e) => setStatusOverride(e.target.value as SubscriptionStatus)}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold ${
                  isLight
                    ? 'bg-gray-50 border-gray-200 text-gray-800'
                    : 'bg-slate-800 border-slate-700 text-white'
                }`}
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="TRIAL">TRIAL</option>
                <option value="PAUSED">PAUSED (Freeze)</option>
                <option value="EXPIRED">EXPIRED</option>
                <option value="SUSPENDED">SUSPENDED</option>
              </select>
            </div>

            <div>
              <label className={`block text-xs font-bold mb-1.5 ${textMuted}`}>Kuota Mesin Kiosk</label>
              <input
                type="number"
                min={1}
                value={maxDevices}
                onChange={(e) => setMaxDevices(parseInt(e.target.value) || 1)}
                className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold ${
                  isLight
                    ? 'bg-gray-50 border-gray-200 text-gray-800'
                    : 'bg-slate-800 border-slate-700 text-white'
                }`}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={() =>
                handleUpdateSubscription(selectedTenant.user.id, {
                  preset,
                  customExpiresAt:
                    preset === 'CUSTOM' && customDate ? new Date(customDate).getTime() : undefined,
                  maxDevices,
                  status: statusOverride,
                })
              }
              className="px-6 py-2.5 rounded-xl bg-[#22B573] hover:bg-[#15945A] text-white text-xs font-bold shadow-md shadow-emerald-500/20 cursor-pointer"
            >
              Simpan Perubahan Langganan
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
