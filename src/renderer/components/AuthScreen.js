import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { ArrowLeft, Building2, Eye, EyeOff, Lock, LogIn, Mail, Shield, User, UserPlus, AlertCircle, Loader2, } from 'lucide-react';
import { PhotoEzLogo } from './PhotoEzLogo';
export const AuthScreen = ({ initialMode = 'login', onSuccess, onBack, }) => {
    const [mode, setMode] = useState(initialMode);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [businessName, setBusinessName] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const serverBase = window.location.port === '5173' ? 'http://localhost:4000' : '';
    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            const endpoint = mode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/register';
            const body = mode === 'login'
                ? { email, password }
                : { email, password, name, businessName };
            const res = await fetch(`${serverBase}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Autentikasi gagal');
            }
            localStorage.setItem('photoez_token', data.token);
            onSuccess({ token: data.token, user: data.user, overview: data.overview || null });
        }
        catch (err) {
            setError(err?.message || 'Terjadi kesalahan saat menghubungi server');
        }
        finally {
            setLoading(false);
        }
    };
    const fillDemo = (role) => {
        setMode('login');
        setError(null);
        if (role === 'superadmin') {
            setEmail('owner@photoez.id');
            setPassword('admin123');
        }
        else {
            setEmail('demo@photoez.id');
            setPassword('demo123');
        }
    };
    return (_jsxs("div", { className: "min-h-screen w-full bg-[#0D0E12] flex items-center justify-center p-4 relative overflow-hidden", children: [_jsx("div", { className: "absolute -top-40 -left-40 w-[500px] h-[500px] rounded-full bg-[#22B573]/15 blur-[140px] pointer-events-none" }), _jsx("div", { className: "absolute -bottom-40 -right-40 w-[500px] h-[500px] rounded-full bg-blue-600/10 blur-[140px] pointer-events-none" }), _jsxs("div", { className: "relative z-10 w-full max-w-md bg-white dark:bg-[#1E293B] text-[#17212B] dark:text-slate-100 rounded-2xl shadow-2xl border border-gray-200 dark:border-slate-700 overflow-hidden", children: [_jsxs("div", { className: "px-6 pt-6 pb-4 border-b border-gray-100 dark:border-slate-700/80 flex items-center justify-between", children: [_jsxs("button", { type: "button", onClick: onBack, className: "inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer", children: [_jsx(ArrowLeft, { className: "w-4 h-4" }), _jsx("span", { children: "Kembali" })] }), _jsx(PhotoEzLogo, { variant: "emerald", size: "sm" })] }), _jsxs("div", { className: "p-6 sm:p-8", children: [_jsxs("div", { className: "grid grid-cols-2 p-1 bg-gray-100 dark:bg-slate-800 rounded-xl mb-6", children: [_jsxs("button", { type: "button", onClick: () => {
                                            setMode('login');
                                            setError(null);
                                        }, className: `py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${mode === 'login'
                                            ? 'bg-white dark:bg-slate-700 text-[#17212B] dark:text-white shadow-sm'
                                            : 'text-gray-500 dark:text-slate-400 hover:text-gray-700'}`, children: [_jsx(LogIn, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Masuk (Login)" })] }), _jsxs("button", { type: "button", onClick: () => {
                                            setMode('register');
                                            setError(null);
                                        }, className: `py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${mode === 'register'
                                            ? 'bg-white dark:bg-slate-700 text-[#17212B] dark:text-white shadow-sm'
                                            : 'text-gray-500 dark:text-slate-400 hover:text-gray-700'}`, children: [_jsx(UserPlus, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Daftar (Register)" })] })] }), _jsxs("div", { className: "mb-6", children: [_jsx("h2", { className: "text-xl font-bold text-[#17212B] dark:text-white", children: mode === 'login' ? 'Selamat Datang Kembali' : 'Buat Akun Tenant PhotoEZ' }), _jsx("p", { className: "text-xs text-gray-500 dark:text-slate-400 mt-1", children: mode === 'login'
                                            ? 'Masuk untuk mengelola mesin photobooth, lisensi, dan transaksi QRIS.'
                                            : 'Daftar gratis untuk mendapatkan masa Trial 3 Hari & License Key perangkat.' })] }), error && (_jsxs("div", { className: "mb-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center gap-2", children: [_jsx(AlertCircle, { className: "w-4 h-4 shrink-0" }), _jsx("span", { children: error })] })), _jsxs("form", { onSubmit: handleSubmit, className: "space-y-4", children: [mode === 'register' && (_jsxs(_Fragment, { children: [_jsxs("div", { children: [_jsx("label", { className: "block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1.5", children: "Nama Lengkap" }), _jsxs("div", { className: "relative", children: [_jsx(User, { className: "w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" }), _jsx("input", { type: "text", required: true, value: name, onChange: (e) => setName(e.target.value), placeholder: "Budi Santoso", className: "w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:border-[#22B573]" })] })] }), _jsxs("div", { children: [_jsx("label", { className: "block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1.5", children: "Nama Bisnis / Studio Photobooth" }), _jsxs("div", { className: "relative", children: [_jsx(Building2, { className: "w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" }), _jsx("input", { type: "text", required: true, value: businessName, onChange: (e) => setBusinessName(e.target.value), placeholder: "E-Zi Photobooth Jakarta", className: "w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:border-[#22B573]" })] })] })] })), _jsxs("div", { children: [_jsx("label", { className: "block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1.5", children: "Alamat Email" }), _jsxs("div", { className: "relative", children: [_jsx(Mail, { className: "w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" }), _jsx("input", { type: "email", required: true, value: email, onChange: (e) => setEmail(e.target.value), placeholder: "nama@studio.com", className: "w-full pl-10 pr-4 py-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:border-[#22B573]" })] })] }), _jsxs("div", { children: [_jsx("label", { className: "block text-xs font-semibold text-gray-700 dark:text-slate-300 mb-1.5", children: "Kata Sandi" }), _jsxs("div", { className: "relative", children: [_jsx(Lock, { className: "w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" }), _jsx("input", { type: showPassword ? 'text' : 'password', required: true, value: password, onChange: (e) => setPassword(e.target.value), placeholder: "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022", className: "w-full pl-10 pr-10 py-2.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-sm text-gray-900 dark:text-white focus:outline-none focus:border-[#22B573]" }), _jsx("button", { type: "button", onClick: () => setShowPassword(!showPassword), className: "absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer", children: showPassword ? _jsx(EyeOff, { className: "w-4 h-4" }) : _jsx(Eye, { className: "w-4 h-4" }) })] })] }), _jsxs("button", { type: "submit", disabled: loading, className: "w-full py-3 rounded-xl bg-[#22B573] hover:bg-[#15945A] text-white font-bold text-sm shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60", children: [loading ? (_jsx(Loader2, { className: "w-4 h-4 animate-spin" })) : mode === 'login' ? (_jsx(LogIn, { className: "w-4 h-4" })) : (_jsx(UserPlus, { className: "w-4 h-4" })), _jsx("span", { children: mode === 'login' ? 'Masuk ke Dashboard' : 'Daftar Sekarang' })] })] }), _jsxs("div", { className: "mt-6 pt-5 border-t border-gray-100 dark:border-slate-700/80", children: [_jsx("p", { className: "text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2.5 text-center", children: "Akses Cepat Akun Demo" }), _jsxs("div", { className: "grid grid-cols-2 gap-2", children: [_jsxs("button", { type: "button", onClick: () => fillDemo('superadmin'), className: "px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer", children: [_jsx(Shield, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Super Admin" })] }), _jsxs("button", { type: "button", onClick: () => fillDemo('tenant'), className: "px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer", children: [_jsx(User, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Tenant Studio" })] })] })] })] })] })] }));
};
