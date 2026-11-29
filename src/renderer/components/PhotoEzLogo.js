import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Camera } from 'lucide-react';
export const PhotoEzLogo = ({ variant = 'dark', size = 'md', showTagline = false, }) => {
    const iconSize = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
    const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';
    const textColor = variant === 'light'
        ? 'text-white'
        : variant === 'emerald'
            ? 'text-[#17212B] dark:text-white'
            : 'text-[#17212B]';
    const accentColor = variant === 'emerald' ? 'text-[#22B573]' : variant === 'light' ? 'text-[#22B573]' : 'text-[#22B573]';
    return (_jsxs("div", { className: "inline-flex items-center gap-2.5 select-none", children: [_jsx("div", { className: `${iconSize} rounded-xl bg-gradient-to-br from-[#22B573] to-[#15945A] flex items-center justify-center text-white shadow-md shadow-emerald-500/20 shrink-0`, children: _jsx(Camera, { className: size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-6 h-6' : 'w-5 h-5' }) }), _jsxs("div", { className: "flex flex-col leading-none", children: [_jsxs("span", { className: `${textSize} font-black tracking-tight ${textColor}`, children: ["Photo", _jsx("span", { className: accentColor, children: "EZ" })] }), showTagline && (_jsx("span", { className: "text-[10px] font-semibold uppercase tracking-widest text-gray-400 mt-0.5", children: "DSLR Photobooth SaaS" }))] })] }));
};
