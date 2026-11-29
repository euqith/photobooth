import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useEffect } from 'react';
import { HardDrive, Trash2, RefreshCw, Cloud, CheckCircle2 } from 'lucide-react';
const getApiUrl = (endpoint) => {
    if (typeof window !== 'undefined' && window.location.port === '5173') {
        return `http://localhost:4000${endpoint}`;
    }
    return endpoint;
};
export const StorageRetentionCard = ({ isLight }) => {
    const [health, setHealth] = useState(null);
    const [purgeMsg, setPurgeMsg] = useState(null);
    const [loading, setLoading] = useState(false);
    const loadHealth = async () => {
        setLoading(true);
        try {
            const res = await fetch(getApiUrl('/api/v1/storage/health'));
            const data = await res.json();
            if (data.success)
                setHealth(data.health);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        loadHealth();
    }, []);
    const handlePurge = async (dryRun) => {
        const res = await fetch(getApiUrl('/api/v1/storage/purge-expired'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ dryRun }),
        });
        const data = await res.json();
        if (data.success) {
            const mb = (data.freedBytes / (1024 * 1024)).toFixed(2);
            setPurgeMsg(dryRun
                ? `Dry-Run Preview: ${data.purgedCount} sesi (>90 hari) siap dibersihkan (${mb} MB).`
                : `Pembersihan selesai: ${data.purgedCount} sesi dihapus, menghemat ${mb} MB.`);
            loadHealth();
        }
    };
    const cardBg = isLight ? 'bg-white border-[#E8EDF1]' : 'bg-[#1E293B] border-slate-700';
    const textPrimary = isLight ? 'text-[#17212B]' : 'text-slate-100';
    const textMuted = isLight ? 'text-[#6B7280]' : 'text-slate-400';
    const sizeMb = health ? (health.outputSizeBytes / (1024 * 1024)).toFixed(2) : '0.00';
    return (_jsxs("div", { className: `rounded-2xl border p-6 space-y-4 ${cardBg}`, children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx("div", { className: "w-10 h-10 rounded-xl bg-emerald-500/15 text-[#22B573] flex items-center justify-center", children: _jsx(HardDrive, { className: "w-5 h-5" }) }), _jsxs("div", { children: [_jsx("h3", { className: `text-base font-bold ${textPrimary}`, children: "Cloud Sync & Kebijakan Retensi Media (90 Hari)" }), _jsx("p", { className: `text-xs ${textMuted}`, children: "Pembersihan otomatis media > 3 bulan pukul 03:00 AM (data finansial tetap tersimpan)." })] })] }), _jsx("button", { onClick: loadHealth, className: "p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-800 text-gray-400 cursor-pointer", children: _jsx(RefreshCw, { className: `w-4 h-4 ${loading ? 'animate-spin' : ''}` }) })] }), _jsxs("div", { className: "grid grid-cols-2 sm:grid-cols-4 gap-3", children: [_jsxs("div", { className: `p-3 rounded-xl border ${isLight ? 'bg-gray-50 border-gray-200' : 'bg-slate-800/60 border-slate-700'}`, children: [_jsx("div", { className: `text-[10px] font-bold uppercase ${textMuted}`, children: "Total Sesi Media" }), _jsx("div", { className: `text-lg font-black mt-0.5 ${textPrimary}`, children: health?.totalSessions ?? 0 })] }), _jsxs("div", { className: `p-3 rounded-xl border ${isLight ? 'bg-gray-50 border-gray-200' : 'bg-slate-800/60 border-slate-700'}`, children: [_jsx("div", { className: `text-[10px] font-bold uppercase ${textMuted}`, children: "Ukuran Output" }), _jsxs("div", { className: `text-lg font-black mt-0.5 ${textPrimary}`, children: [sizeMb, " MB"] })] }), _jsxs("div", { className: `p-3 rounded-xl border ${isLight ? 'bg-gray-50 border-gray-200' : 'bg-slate-800/60 border-slate-700'}`, children: [_jsx("div", { className: `text-[10px] font-bold uppercase ${textMuted}`, children: "Media > 90 Hari" }), _jsx("div", { className: "text-lg font-black mt-0.5 text-amber-500", children: health?.expiredMediaSessions ?? 0 })] }), _jsxs("div", { className: `p-3 rounded-xl border ${isLight ? 'bg-gray-50 border-gray-200' : 'bg-slate-800/60 border-slate-700'}`, children: [_jsx("div", { className: `text-[10px] font-bold uppercase ${textMuted}`, children: "Antrean Cloud Sync" }), _jsxs("div", { className: "text-lg font-black mt-0.5 text-[#22B573] flex items-center gap-1", children: [_jsx(Cloud, { className: "w-4 h-4" }), health?.pendingSyncCount ?? 0] })] })] }), purgeMsg && (_jsxs("div", { className: "p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2", children: [_jsx(CheckCircle2, { className: "w-4 h-4 shrink-0" }), _jsx("span", { children: purgeMsg })] })), _jsxs("div", { className: "flex flex-wrap gap-2 pt-1", children: [_jsx("button", { onClick: () => handlePurge(true), className: `px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${isLight
                            ? 'border-gray-200 hover:bg-gray-50 text-gray-700'
                            : 'border-slate-700 hover:bg-slate-800 text-slate-200'}`, children: "Dry-Run Preview (>90 Hari)" }), _jsxs("button", { onClick: () => handlePurge(false), className: "px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-500 text-xs font-bold flex items-center gap-1.5 cursor-pointer", children: [_jsx(Trash2, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Purge Media Kedaluwarsa" })] })] })] }));
};
