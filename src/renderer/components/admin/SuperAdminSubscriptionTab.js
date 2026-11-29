import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useEffect } from 'react';
import { Shield, PauseCircle, Ban, CheckCircle2, Plus, RefreshCw, Copy, Check, Monitor, } from 'lucide-react';
import { copyToClipboard } from '../../utils/clipboard';
const getApiUrl = (endpoint) => {
    if (typeof window !== 'undefined' && window.location.port === '5173') {
        return `http://localhost:4000${endpoint}`;
    }
    return endpoint;
};
const PRESET_OPTIONS = [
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
export const SuperAdminSubscriptionTab = ({ authToken, isLight, }) => {
    const [tenants, setTenants] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedTenant, setSelectedTenant] = useState(null);
    const [preset, setPreset] = useState('MONTHLY_1M');
    const [customDate, setCustomDate] = useState('');
    const [maxDevices, setMaxDevices] = useState(1);
    const [statusOverride, setStatusOverride] = useState('ACTIVE');
    const [copiedKey, setCopiedKey] = useState(null);
    const [feedback, setFeedback] = useState(null);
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
                    const updated = data.tenants.find((t) => t.user.id === selectedTenant.user.id);
                    if (updated)
                        setSelectedTenant(updated);
                }
            }
        }
        catch (err) {
            console.error('Failed to fetch tenants:', err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchTenants();
    }, [authToken]);
    const showToast = (msg) => {
        setFeedback(msg);
        setTimeout(() => setFeedback(null), 3500);
    };
    const handleUpdateSubscription = async (userId, payload) => {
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
            }
            else {
                alert(data.error || 'Gagal memperbarui langganan');
            }
        }
        catch (err) {
            alert('Error: ' + err.message);
        }
    };
    const handleToggleFreeze = async (userId, freeze) => {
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
    const handleSuspend = async (userId, suspend) => {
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
            showToast(suspend
                ? 'Tenant disuspend! Mesin Kiosk terkait otomatis terkunci.'
                : 'Tenant diaktifkan kembali.');
            fetchTenants();
        }
    };
    const handleGenerateKey = async (userId) => {
        const res = await fetch(getApiUrl(`/api/v1/superadmin/tenants/${userId}/generate-key`), {
            method: 'POST',
            headers: { Authorization: `Bearer ${authToken}` },
        });
        const data = await res.json();
        if (data.success) {
            showToast(`License Key baru dibuat: ${data.license.licenseKey}`);
            fetchTenants();
        }
        else {
            alert(data.error || 'Gagal membuat License Key');
        }
    };
    const handleCopy = async (key) => {
        const ok = await copyToClipboard(key);
        if (ok) {
            setCopiedKey(key);
            setTimeout(() => setCopiedKey(null), 2000);
        }
    };
    const cardBg = isLight ? 'bg-white border-[#E8EDF1]' : 'bg-[#1E293B] border-slate-700';
    const textPrimary = isLight ? 'text-[#17212B]' : 'text-slate-100';
    const textMuted = isLight ? 'text-[#6B7280]' : 'text-slate-400';
    const getStatusBadge = (t) => {
        const s = t.subscription.status;
        if (s === 'ACTIVE') {
            return (_jsxs("span", { className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20", children: [_jsx("span", { className: "w-1.5 h-1.5 rounded-full bg-emerald-500" }), t.isLifetime ? 'ACTIVE (Lifetime)' : `ACTIVE (${t.remainingDays} Hari)`] }));
        }
        if (s === 'TRIAL') {
            return (_jsxs("span", { className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20", children: [_jsx("span", { className: "w-1.5 h-1.5 rounded-full bg-amber-500" }), "TRIAL (", t.remainingDays, " Hari)"] }));
        }
        if (s === 'PAUSED') {
            return (_jsxs("span", { className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20", children: [_jsx(PauseCircle, { className: "w-3 h-3" }), "PAUSED (", t.remainingDays, " Hari Beku)"] }));
        }
        return (_jsxs("span", { className: "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20", children: [_jsx(Ban, { className: "w-3 h-3" }), s] }));
    };
    return (_jsxs("div", { className: "space-y-6", children: [_jsxs("div", { className: `rounded-2xl border p-5 flex flex-wrap items-center justify-between gap-4 ${cardBg}`, children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx("div", { className: "w-11 h-11 rounded-xl bg-[#22B573]/15 text-[#22B573] flex items-center justify-center", children: _jsx(Shield, { className: "w-6 h-6" }) }), _jsxs("div", { children: [_jsx("h2", { className: `text-lg font-bold ${textPrimary}`, children: "Super-Admin Master Subscription & Tenant Control" }), _jsx("p", { className: `text-xs ${textMuted}`, children: "Kelola masa berlangganan seluruh penyewa PhotoEZ, durasi preset, freeze/pause, dan remote kill-switch." })] })] }), _jsxs("button", { onClick: fetchTenants, className: "px-4 py-2 rounded-xl bg-[#22B573] hover:bg-[#15945A] text-white text-xs font-bold flex items-center gap-2 transition-all cursor-pointer", children: [_jsx(RefreshCw, { className: `w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}` }), _jsx("span", { children: "Refresh Data" })] })] }), feedback && (_jsxs("div", { className: "p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 text-xs font-bold flex items-center gap-2", children: [_jsx(CheckCircle2, { className: "w-4 h-4 shrink-0" }), _jsx("span", { children: feedback })] })), _jsx("div", { className: `rounded-2xl border overflow-hidden ${cardBg}`, children: _jsx("div", { className: "overflow-x-auto", children: _jsxs("table", { className: "w-full text-left border-collapse", children: [_jsx("thead", { children: _jsxs("tr", { className: `text-[11px] uppercase tracking-wider border-b ${isLight
                                        ? 'bg-gray-50 text-gray-500 border-[#E8EDF1]'
                                        : 'bg-slate-800/70 text-slate-400 border-slate-700'}`, children: [_jsx("th", { className: "py-3.5 px-4 font-bold", children: "Tenant / Bisnis" }), _jsx("th", { className: "py-3.5 px-4 font-bold", children: "Status & Sisa Waktu" }), _jsx("th", { className: "py-3.5 px-4 font-bold", children: "Paket & Kuota" }), _jsx("th", { className: "py-3.5 px-4 font-bold", children: "License Key & Device" }), _jsx("th", { className: "py-3.5 px-4 font-bold text-right", children: "Aksi Cepat" })] }) }), _jsx("tbody", { className: `divide-y text-xs ${isLight ? 'divide-[#E8EDF1]' : 'divide-slate-700/70'}`, children: tenants.map((t) => (_jsxs("tr", { className: isLight ? 'hover:bg-gray-50/80' : 'hover:bg-slate-800/40', children: [_jsxs("td", { className: "py-3.5 px-4", children: [_jsx("div", { className: `font-bold ${textPrimary}`, children: t.user.businessName }), _jsxs("div", { className: `text-[11px] ${textMuted}`, children: [t.user.name, " \u2022 ", t.user.email] }), t.user.role === 'SUPER_ADMIN' && (_jsx("span", { className: "inline-block mt-1 px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] font-bold", children: "OWNER / SUPER ADMIN" }))] }), _jsx("td", { className: "py-3.5 px-4", children: getStatusBadge(t) }), _jsxs("td", { className: "py-3.5 px-4", children: [_jsx("div", { className: `font-semibold ${textPrimary}`, children: t.subscription.planName }), _jsxs("div", { className: `text-[11px] ${textMuted}`, children: ["Kuota: ", t.licenses.length, " / ", t.subscription.maxDevices, " Mesin"] })] }), _jsx("td", { className: "py-3.5 px-4", children: _jsx("div", { className: "space-y-1", children: t.licenses.map((lic) => (_jsxs("div", { className: "flex items-center gap-1.5", children: [_jsx("code", { className: `px-2 py-0.5 rounded font-mono text-[11px] ${isLight ? 'bg-gray-100 text-gray-800' : 'bg-slate-800 text-slate-200'}`, children: lic.licenseKey }), _jsx("button", { onClick: () => handleCopy(lic.licenseKey), className: "p-1 text-gray-400 hover:text-[#22B573] cursor-pointer", title: "Salin Key", children: copiedKey === lic.licenseKey ? (_jsx(Check, { className: "w-3 h-3 text-emerald-500" })) : (_jsx(Copy, { className: "w-3 h-3" })) }), lic.machineFingerprint ? (_jsxs("span", { className: "text-[10px] text-emerald-500 font-semibold flex items-center gap-0.5", children: [_jsx(Monitor, { className: "w-3 h-3" }), " ", lic.deviceName || 'Bound'] })) : (_jsx("span", { className: "text-[10px] text-gray-400", children: "Unbound" }))] }, lic.licenseKey))) }) }), _jsx("td", { className: "py-3.5 px-4 text-right", children: t.user.role !== 'SUPER_ADMIN' && (_jsxs("div", { className: "inline-flex flex-wrap items-center justify-end gap-1.5", children: [_jsx("button", { onClick: () => {
                                                            setSelectedTenant(t);
                                                            setMaxDevices(t.subscription.maxDevices);
                                                            setStatusOverride(t.subscription.status);
                                                        }, className: "px-2.5 py-1.5 rounded-lg bg-[#22B573]/15 hover:bg-[#22B573]/25 text-[#22B573] font-bold text-[11px] cursor-pointer", children: "Atur Durasi" }), _jsx("button", { onClick: () => handleToggleFreeze(t.user.id, t.subscription.status !== 'PAUSED'), className: "px-2.5 py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-500 font-bold text-[11px] cursor-pointer", children: t.subscription.status === 'PAUSED' ? 'Resume' : 'Freeze' }), _jsx("button", { onClick: () => handleSuspend(t.user.id, t.subscription.status !== 'SUSPENDED'), className: `px-2.5 py-1.5 rounded-lg font-bold text-[11px] cursor-pointer ${t.subscription.status === 'SUSPENDED'
                                                            ? 'bg-emerald-500/15 text-emerald-500'
                                                            : 'bg-rose-500/15 text-rose-500'}`, children: t.subscription.status === 'SUSPENDED' ? 'Aktifkan' : 'Suspend' })] })) })] }, t.user.id))) })] }) }) }), selectedTenant && (_jsxs("div", { className: `rounded-2xl border p-6 space-y-5 ${cardBg}`, children: [_jsxs("div", { className: "flex items-center justify-between border-b pb-4 border-gray-200 dark:border-slate-700", children: [_jsxs("div", { children: [_jsxs("h3", { className: `text-base font-bold ${textPrimary}`, children: ["Atur Durasi & Lisensi: ", selectedTenant.user.businessName] }), _jsx("p", { className: `text-xs ${textMuted}`, children: selectedTenant.user.email })] }), _jsx("button", { onClick: () => setSelectedTenant(null), className: `text-xs font-semibold px-3 py-1.5 rounded-lg border cursor-pointer ${isLight ? 'border-gray-200 text-gray-600' : 'border-slate-700 text-slate-300'}`, children: "Tutup" })] }), _jsxs("div", { children: [_jsx("label", { className: `block text-xs font-bold mb-2 ${textPrimary}`, children: "\u26A1 1-Klik Perpanjang Durasi (Quick Extend)" }), _jsxs("div", { className: "flex flex-wrap gap-2", children: [[
                                        { days: 1, label: '+1 Hari' },
                                        { days: 7, label: '+7 Hari' },
                                        { days: 30, label: '+30 Hari' },
                                        { days: 90, label: '+90 Hari' },
                                        { days: 365, label: '+365 Hari' },
                                    ].map((btn) => (_jsx("button", { onClick: () => handleUpdateSubscription(selectedTenant.user.id, { quickExtendDays: btn.days }), className: "px-3.5 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-bold cursor-pointer transition-all", children: btn.label }, btn.days))), _jsxs("button", { onClick: () => handleGenerateKey(selectedTenant.user.id), className: "px-3.5 py-2 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer", children: [_jsx(Plus, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Generate Key Baru" })] })] })] }), _jsxs("div", { className: "grid grid-cols-1 md:grid-cols-4 gap-4 pt-2", children: [_jsxs("div", { children: [_jsx("label", { className: `block text-xs font-bold mb-1.5 ${textMuted}`, children: "Preset Durasi" }), _jsx("select", { value: preset, onChange: (e) => setPreset(e.target.value), className: `w-full px-3 py-2 rounded-xl border text-xs font-semibold ${isLight
                                            ? 'bg-gray-50 border-gray-200 text-gray-800'
                                            : 'bg-slate-800 border-slate-700 text-white'}`, children: PRESET_OPTIONS.map((opt) => (_jsx("option", { value: opt.value, children: opt.label }, opt.value))) })] }), preset === 'CUSTOM' && (_jsxs("div", { children: [_jsx("label", { className: `block text-xs font-bold mb-1.5 ${textMuted}`, children: "Tanggal & Jam Berakhir" }), _jsx("input", { type: "datetime-local", value: customDate, onChange: (e) => setCustomDate(e.target.value), className: `w-full px-3 py-2 rounded-xl border text-xs ${isLight
                                            ? 'bg-gray-50 border-gray-200 text-gray-800'
                                            : 'bg-slate-800 border-slate-700 text-white'}` })] })), _jsxs("div", { children: [_jsx("label", { className: `block text-xs font-bold mb-1.5 ${textMuted}`, children: "Status" }), _jsxs("select", { value: statusOverride, onChange: (e) => setStatusOverride(e.target.value), className: `w-full px-3 py-2 rounded-xl border text-xs font-semibold ${isLight
                                            ? 'bg-gray-50 border-gray-200 text-gray-800'
                                            : 'bg-slate-800 border-slate-700 text-white'}`, children: [_jsx("option", { value: "ACTIVE", children: "ACTIVE" }), _jsx("option", { value: "TRIAL", children: "TRIAL" }), _jsx("option", { value: "PAUSED", children: "PAUSED (Freeze)" }), _jsx("option", { value: "EXPIRED", children: "EXPIRED" }), _jsx("option", { value: "SUSPENDED", children: "SUSPENDED" })] })] }), _jsxs("div", { children: [_jsx("label", { className: `block text-xs font-bold mb-1.5 ${textMuted}`, children: "Kuota Mesin Kiosk" }), _jsx("input", { type: "number", min: 1, value: maxDevices, onChange: (e) => setMaxDevices(parseInt(e.target.value) || 1), className: `w-full px-3 py-2 rounded-xl border text-xs font-semibold ${isLight
                                            ? 'bg-gray-50 border-gray-200 text-gray-800'
                                            : 'bg-slate-800 border-slate-700 text-white'}` })] })] }), _jsx("div", { className: "flex justify-end", children: _jsx("button", { onClick: () => handleUpdateSubscription(selectedTenant.user.id, {
                                preset,
                                customExpiresAt: preset === 'CUSTOM' && customDate ? new Date(customDate).getTime() : undefined,
                                maxDevices,
                                status: statusOverride,
                            }), className: "px-6 py-2.5 rounded-xl bg-[#22B573] hover:bg-[#15945A] text-white text-xs font-bold shadow-md shadow-emerald-500/20 cursor-pointer", children: "Simpan Perubahan Langganan" }) })] }))] }));
};
