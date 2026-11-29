import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { Lock, KeyRound, AlertTriangle, RefreshCw, LogIn } from 'lucide-react';
import { PhotoEzLogo } from './PhotoEzLogo';
const getApiUrl = (endpoint) => {
    if (typeof window !== 'undefined' && window.location.port === '5173') {
        return `http://localhost:4000${endpoint}`;
    }
    return endpoint;
};
export const LicenseGuardOverlay = ({ reason, machineFingerprint, onActivated, onOpenPortal, }) => {
    const [key, setKey] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const handleActivate = async (e) => {
        e.preventDefault();
        if (!key.trim())
            return;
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
            }
            else {
                setError(data.error || 'Aktivasi gagal');
            }
        }
        catch (err) {
            setError(err.message);
        }
        finally {
            setLoading(false);
        }
    };
    return (_jsx("div", { className: "fixed inset-0 z-[100] bg-[#0D0E12] flex items-center justify-center p-6 select-none", children: _jsxs("div", { className: "max-w-md w-full bg-[#161820] border border-white/10 rounded-3xl p-8 text-center shadow-2xl space-y-6", children: [_jsx("div", { className: "flex justify-center", children: _jsx(PhotoEzLogo, { variant: "light", size: "md" }) }), _jsx("div", { className: "w-16 h-16 rounded-2xl bg-rose-500/15 text-rose-400 border border-rose-500/25 flex items-center justify-center mx-auto", children: _jsx(Lock, { className: "w-8 h-8" }) }), _jsxs("div", { className: "space-y-2", children: [_jsx("h2", { className: "text-xl font-black text-white", children: "Sistem Kiosk Terkunci" }), _jsx("p", { className: "text-xs text-gray-400 leading-relaxed", children: reason ||
                                'Masa berlangganan software PhotoEZ telah berakhir atau ditangguhkan oleh Administrator.' }), _jsxs("p", { className: "text-[11px] font-mono text-gray-500", children: ["Machine ID: ", machineFingerprint] })] }), error && (_jsxs("div", { className: "p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-300 text-xs font-medium flex items-center gap-2 text-left", children: [_jsx(AlertTriangle, { className: "w-4 h-4 shrink-0" }), _jsx("span", { children: error })] })), _jsxs("form", { onSubmit: handleActivate, className: "space-y-3 text-left", children: [_jsx("label", { className: "block text-xs font-bold text-gray-300", children: "Masukkan License Key Aktif" }), _jsxs("div", { className: "flex gap-2", children: [_jsx("input", { type: "text", placeholder: "PEZ-LIC-XXXX-YYYY-ZZZZ", value: key, onChange: (e) => setKey(e.target.value), className: "flex-1 px-3.5 py-2.5 bg-[#0D0E12] border border-white/15 rounded-xl text-xs font-mono uppercase text-white focus:outline-none focus:border-[#22B573]" }), _jsxs("button", { type: "submit", disabled: loading, className: "px-4 py-2.5 rounded-xl bg-[#22B573] hover:bg-[#15945A] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer", children: [loading ? _jsx(RefreshCw, { className: "w-3.5 h-3.5 animate-spin" }) : _jsx(KeyRound, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Aktivasi" })] })] })] }), _jsx("div", { className: "pt-2 border-t border-white/10", children: _jsxs("button", { type: "button", onClick: onOpenPortal, className: "w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer", children: [_jsx(LogIn, { className: "w-3.5 h-3.5 text-[#22B573]" }), _jsx("span", { children: "Buka Portal Login / Admin PhotoEZ" })] }) })] }) }));
};
