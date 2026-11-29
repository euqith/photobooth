import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useEffect, useRef } from 'react';
import { RotateCcw, Check, Sparkles } from 'lucide-react';
export const ShotReviewModal = ({ photoPath, currentPose, totalPoses, retakeCount, activeSlot, onRetake, onAccept, }) => {
    const [autoSeconds, setAutoSeconds] = useState(4);
    const onAcceptRef = useRef(onAccept);
    const hasTriggeredRef = useRef(false);
    // Calculate slot aspect ratio (default to landscape 1.37 if not provided)
    const slotRatio = activeSlot && activeSlot.height > 0
        ? activeSlot.width / activeSlot.height
        : 1.37;
    const isLandscape = slotRatio > 1.05;
    useEffect(() => {
        onAcceptRef.current = onAccept;
    }, [onAccept]);
    // Auto accept after 4 seconds (safe against StrictMode double-invoke & re-renders)
    useEffect(() => {
        setAutoSeconds(4);
        hasTriggeredRef.current = false;
        const timer = setInterval(() => {
            setAutoSeconds((prev) => {
                if (prev <= 1) {
                    clearInterval(timer);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [photoPath, currentPose]);
    useEffect(() => {
        if (autoSeconds === 0 && !hasTriggeredRef.current) {
            hasTriggeredRef.current = true;
            onAcceptRef.current();
        }
    }, [autoSeconds]);
    const handleManualAccept = () => {
        if (hasTriggeredRef.current)
            return;
        hasTriggeredRef.current = true;
        onAccept();
    };
    const handleManualRetake = () => {
        if (hasTriggeredRef.current)
            return;
        hasTriggeredRef.current = true;
        onRetake();
    };
    // Transform local path to URL
    const photoUrl = photoPath ? `/output/sessions/${photoPath.split('/sessions/')[1]}` : '';
    return (_jsxs("div", { className: "relative w-full h-full bg-black/90 backdrop-blur-xl flex flex-col items-center justify-between p-8 z-40", children: [_jsxs("div", { className: "flex items-center justify-between w-full max-w-4xl pt-4", children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx(Sparkles, { className: "w-7 h-7 text-pink-400" }), _jsxs("h2", { className: "text-2xl font-display font-extrabold text-white", children: ["Hasil Pose ", currentPose + 1, " dari ", totalPoses] })] }), _jsxs("div", { className: "px-4 py-2 bg-gray-900 border border-gray-800 rounded-xl text-sm font-mono text-gray-300", children: ["Lanjut otomatis dalam: ", _jsxs("span", { className: "text-pink-400 font-bold", children: [autoSeconds, "s"] })] })] }), _jsxs("div", { style: {
                    aspectRatio: `${slotRatio}`,
                    maxHeight: '62vh',
                    maxWidth: isLandscape ? '75vw' : '48vw',
                }, className: "rounded-3xl overflow-hidden border-4 border-pink-500/70 shadow-2xl bg-gray-900 flex items-center justify-center relative", children: [photoUrl ? (_jsx("img", { src: photoUrl, alt: "Review Shot", className: "w-full h-full object-cover" })) : (_jsx("div", { className: "text-gray-500", children: "Memuat foto..." })), _jsx("div", { className: "absolute top-3.5 right-3.5 bg-black/80 px-3.5 py-1 rounded-full text-xs font-bold text-pink-400 uppercase tracking-wider border border-pink-500/40 shadow-lg", children: isLandscape ? 'Landscape' : 'Portrait' })] }), _jsxs("div", { className: "flex items-center gap-6 pb-6 w-full max-w-md", children: [retakeCount === 0 && (_jsxs("button", { onClick: handleManualRetake, className: "flex-1 py-4 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-white rounded-2xl font-bold text-lg flex items-center justify-center gap-2 active:scale-95 transition-all", children: [_jsx(RotateCcw, { className: "w-5 h-5 text-yellow-400" }), _jsx("span", { children: "Foto Ulang" })] })), _jsxs("button", { onClick: handleManualAccept, className: "flex-1 py-4 bg-gradient-to-r from-rose-500 to-pink-600 text-white rounded-2xl font-display font-bold text-xl shadow-xl shadow-pink-500/30 flex items-center justify-center gap-2 active:scale-95 transition-all", children: [_jsx(Check, { className: "w-6 h-6 stroke-[3]" }), _jsx("span", { children: "Suka, Lanjut!" })] })] })] }));
};
