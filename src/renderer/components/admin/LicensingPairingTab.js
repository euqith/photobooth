import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useEffect } from 'react';
import { KeyRound, Monitor, Copy, Check, RefreshCw, ShieldCheck, AlertTriangle, Plus, Unlink, Link2, Clock, } from 'lucide-react';
import { copyToClipboard } from '../../utils/clipboard';
const getApiUrl = (endpoint) => {
    if (typeof window !== 'undefined' && window.location.port === '5173') {
        return `http://localhost:4000${endpoint}`;
    }
    return endpoint;
};
export const LicensingPairingTab = ({ authToken, isLight, }) => {
    const [overview, setOverview] = useState(null);
    const [localStatus, setLocalStatus] = useState(null);
    const [inputKey, setInputKey] = useState('');
    const [copiedKey, setCopiedKey] = useState(null);
    const [feedback, setFeedback] = useState(null);
    const [loading, setLoading] = useState(false);
    const loadData = async () => {
        setLoading(true);
        try {
            const localRes = await fetch(getApiUrl('/api/v1/license/local'));
            const localJson = await localRes.json();
            if (localJson.success)
                setLocalStatus(localJson);
            if (authToken) {
                const tenantRes = await fetch(getApiUrl('/api/v1/tenant/licenses'), {
                    headers: { Authorization: `Bearer ${authToken}` },
                });
                const tenantJson = await tenantRes.json();
                if (tenantJson.success)
                    setOverview(tenantJson.overview);
            }
        }
        catch (err) {
            console.error('Failed to load licensing info:', err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        loadData();
    }, [authToken]);
    const handleActivate = async (e) => {
        e.preventDefault();
        if (!inputKey.trim())
            return;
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
            }
            else {
                setFeedback({ ok: false, msg: data.error || 'Gagal mengaktifkan key' });
            }
        }
        catch (err) {
            setFeedback({ ok: false, msg: err.message });
        }
    };
    const handleUnbind = async () => {
        await fetch(getApiUrl('/api/v1/license/unbind'), { method: 'POST' });
        setFeedback({ ok: true, msg: 'Lisensi pada mesin lokal berhasil dilepas (Unbind).' });
        loadData();
    };
    const handleGenerateKey = async () => {
        if (!authToken)
            return;
        const res = await fetch(getApiUrl('/api/v1/tenant/licenses/generate'), {
            method: 'POST',
            headers: { Authorization: `Bearer ${authToken}` },
        });
        const data = await res.json();
        if (data.success) {
            setFeedback({ ok: true, msg: `License Key baru berhasil dibuat: ${data.license.licenseKey}` });
            loadData();
        }
        else {
            setFeedback({ ok: false, msg: data.error || 'Gagal membuat key baru' });
        }
    };
    const handleCopy = async (k) => {
        const ok = await copyToClipboard(k);
        if (ok) {
            setCopiedKey(k);
            setTimeout(() => setCopiedKey(null), 2000);
        }
    };
    const cardBg = isLight ? 'bg-white border-[#E8EDF1]' : 'bg-[#1E293B] border-slate-700';
    const textPrimary = isLight ? 'text-[#17212B]' : 'text-slate-100';
    const textMuted = isLight ? 'text-[#6B7280]' : 'text-slate-400';
    return (_jsxs("div", { className: "space-y-6", children: [feedback && (_jsxs("div", { className: `p-3.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${feedback.ok
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300'}`, children: [feedback.ok ? _jsx(ShieldCheck, { className: "w-4 h-4" }) : _jsx(AlertTriangle, { className: "w-4 h-4" }), _jsx("span", { children: feedback.msg })] })), _jsxs("div", { className: "grid grid-cols-1 lg:grid-cols-2 gap-6", children: [_jsxs("div", { className: `rounded-2xl border p-6 space-y-5 ${cardBg}`, children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx("div", { className: "w-10 h-10 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center", children: _jsx(Monitor, { className: "w-5 h-5" }) }), _jsxs("div", { children: [_jsx("h3", { className: `text-base font-bold ${textPrimary}`, children: "Status Pairing Mesin Kiosk Lokal" }), _jsxs("p", { className: `text-xs ${textMuted}`, children: ["Hardware Fingerprint: ", _jsx("code", { className: "font-mono", children: localStatus?.machineFingerprint || '...' })] })] })] }), _jsx("button", { onClick: loadData, className: "p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 cursor-pointer", children: _jsx(RefreshCw, { className: `w-4 h-4 ${loading ? 'animate-spin' : ''}` }) })] }), localStatus?.paired && localStatus.license ? (_jsxs("div", { className: `p-4 rounded-xl border space-y-2.5 ${localStatus.allowed
                                    ? 'bg-emerald-500/5 border-emerald-500/25'
                                    : 'bg-rose-500/5 border-rose-500/25'}`, children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsx("span", { className: "text-xs font-bold uppercase tracking-wider text-gray-500", children: "Status Kiosk" }), _jsx("span", { className: `px-2.5 py-0.5 rounded-full text-[11px] font-bold ${localStatus.allowed
                                                    ? 'bg-emerald-500 text-white'
                                                    : 'bg-rose-500 text-white'}`, children: localStatus.allowed ? 'TERHUBUNG & AKTIF' : `TERKUNCI (${localStatus.license.status})` })] }), _jsxs("div", { className: "flex items-center justify-between text-xs", children: [_jsx("span", { className: textMuted, children: "License Key Terpasang:" }), _jsx("code", { className: `font-mono font-bold ${textPrimary}`, children: localStatus.license.licenseKey })] }), _jsxs("div", { className: "flex items-center justify-between text-xs", children: [_jsx("span", { className: textMuted, children: "Paket / Pemilik:" }), _jsxs("span", { className: `font-semibold ${textPrimary}`, children: [localStatus.license.planName, " (", localStatus.license.businessName, ")"] })] }), _jsxs("div", { className: "flex items-center justify-between text-xs", children: [_jsx("span", { className: textMuted, children: "Offline Grace Period:" }), _jsxs("span", { className: "text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1", children: [_jsx(Clock, { className: "w-3.5 h-3.5" }), localStatus.graceRemainingHours, " Jam Tersisa (Maks 72 Jam)"] })] }), localStatus.reason && (_jsx("p", { className: "text-xs text-rose-500 font-semibold pt-1", children: localStatus.reason })), _jsx("div", { className: "pt-2 flex justify-end", children: _jsxs("button", { onClick: handleUnbind, className: "px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-xs font-bold flex items-center gap-1.5 cursor-pointer", children: [_jsx(Unlink, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Lepas Lisensi (Unbind PC)" })] }) })] })) : (_jsx("div", { className: "p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-600 dark:text-amber-300 text-xs font-medium", children: "Mesin PC Kiosk ini belum diaktivasi. Masukkan License Key di bawah untuk memulai operasional." })), _jsxs("form", { onSubmit: handleActivate, className: "space-y-2", children: [_jsx("label", { className: `block text-xs font-bold ${textPrimary}`, children: "Pasang / Ganti License Key pada Mesin Ini" }), _jsxs("div", { className: "flex gap-2", children: [_jsx("input", { type: "text", placeholder: "PEZ-LIC-XXXX-YYYY-ZZZZ", value: inputKey, onChange: (e) => setInputKey(e.target.value), className: `flex-1 px-3.5 py-2.5 rounded-xl border text-xs font-mono uppercase ${isLight
                                                    ? 'bg-gray-50 border-gray-200 text-gray-900'
                                                    : 'bg-slate-800 border-slate-700 text-white'}` }), _jsxs("button", { type: "submit", className: "px-4 py-2.5 rounded-xl bg-[#22B573] hover:bg-[#15945A] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer", children: [_jsx(Link2, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Pair Key" })] })] })] })] }), _jsxs("div", { className: `rounded-2xl border p-6 space-y-5 ${cardBg}`, children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx("div", { className: "w-10 h-10 rounded-xl bg-[#22B573]/15 text-[#22B573] flex items-center justify-center", children: _jsx(KeyRound, { className: "w-5 h-5" }) }), _jsxs("div", { children: [_jsx("h3", { className: `text-base font-bold ${textPrimary}`, children: "Langganan & Daftar License Key Anda" }), _jsx("p", { className: `text-xs ${textMuted}`, children: overview
                                                            ? `${overview.user.businessName} — Paket ${overview.subscription.planName}`
                                                            : 'Login dengan akun PhotoEZ untuk melihat daftar License Key Anda.' })] })] }), overview && (_jsxs("button", { onClick: handleGenerateKey, className: "px-3 py-1.5 rounded-xl bg-[#22B573]/15 hover:bg-[#22B573]/25 text-[#22B573] text-xs font-bold flex items-center gap-1 cursor-pointer", children: [_jsx(Plus, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Key Baru" })] }))] }), overview ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: `p-4 rounded-xl border grid grid-cols-3 gap-3 text-center ${isLight ? 'bg-gray-50 border-gray-200' : 'bg-slate-800/60 border-slate-700'}`, children: [_jsxs("div", { children: [_jsx("div", { className: `text-[10px] uppercase font-bold ${textMuted}`, children: "Status" }), _jsx("div", { className: "text-sm font-black text-[#22B573] mt-0.5", children: overview.subscription.status })] }), _jsxs("div", { children: [_jsx("div", { className: `text-[10px] uppercase font-bold ${textMuted}`, children: "Sisa Aktif" }), _jsx("div", { className: `text-sm font-black mt-0.5 ${textPrimary}`, children: overview.isLifetime ? 'Lifetime' : `${overview.remainingDays ?? 0} Hari` })] }), _jsxs("div", { children: [_jsx("div", { className: `text-[10px] uppercase font-bold ${textMuted}`, children: "Kuota Mesin" }), _jsxs("div", { className: `text-sm font-black mt-0.5 ${textPrimary}`, children: [overview.licenses.length, " / ", overview.subscription.maxDevices] })] })] }), _jsx("div", { className: "space-y-2.5", children: overview.licenses.map((lic) => (_jsxs("div", { className: `p-3 rounded-xl border flex items-center justify-between gap-2 ${isLight ? 'border-gray-200 bg-white' : 'border-slate-700 bg-slate-800/40'}`, children: [_jsxs("div", { children: [_jsxs("div", { className: "flex items-center gap-2", children: [_jsx("code", { className: `font-mono text-xs font-bold ${textPrimary}`, children: lic.licenseKey }), _jsx("button", { onClick: () => handleCopy(lic.licenseKey), className: "p-1 text-gray-400 hover:text-[#22B573] cursor-pointer", children: copiedKey === lic.licenseKey ? (_jsx(Check, { className: "w-3.5 h-3.5 text-emerald-500" })) : (_jsx(Copy, { className: "w-3.5 h-3.5" })) })] }), _jsx("div", { className: `text-[11px] mt-0.5 ${textMuted}`, children: lic.machineFingerprint
                                                                ? `Terpasang di: ${lic.deviceName} (${lic.machineFingerprint.slice(0, 8)}...)`
                                                                : 'Belum terpasang di mesin manapun' })] }), !lic.machineFingerprint && (_jsx("button", { onClick: () => setInputKey(lic.licenseKey), className: "px-2.5 py-1 rounded-lg bg-[#22B573]/10 text-[#22B573] text-[11px] font-bold cursor-pointer", children: "Pakai di PC Ini" }))] }, lic.licenseKey))) })] })) : (_jsx("div", { className: `text-xs py-6 text-center ${textMuted}`, children: "Anda sedang membuka Admin melalui PIN Kiosk lokal tanpa login akun SaaS." }))] })] })] }));
};
