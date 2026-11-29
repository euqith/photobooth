import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useRef, useEffect, useState } from 'react';
import { Camera, Sparkles } from 'lucide-react';
export const LiveViewScreen = ({ currentPose, totalPoses, countdown, isFlashing, state, activeSlot, onStartCountdown, }) => {
    const canvasRef = useRef(null);
    const [hasReceivedFrame, setHasReceivedFrame] = useState(false);
    // Calculate slot aspect ratio (default to landscape 1.37 if not provided)
    const slotRatio = activeSlot && activeSlot.height > 0
        ? activeSlot.width / activeSlot.height
        : 1.37;
    const isLandscape = slotRatio > 1.05;
    const isSquare = slotRatio >= 0.95 && slotRatio <= 1.05;
    // Detect when frame is drawn
    useEffect(() => {
        const handleFrame = () => setHasReceivedFrame(true);
        window.addEventListener('camera:frame_received', handleFrame);
        return () => window.removeEventListener('camera:frame_received', handleFrame);
    }, []);
    // Play audio beep cue on countdown tick
    useEffect(() => {
        if (countdown > 0 && countdown <= 3) {
            try {
                const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.frequency.value = countdown === 1 ? 880 : 440; // High beep on 1
                gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
                gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
                osc.start();
                osc.stop(audioCtx.currentTime + 0.15);
            }
            catch {
                // ignore audio error
            }
        }
    }, [countdown]);
    return (_jsxs("div", { className: "relative w-full h-full bg-black flex items-center justify-center overflow-hidden select-none", children: [_jsxs("div", { className: "relative aspect-[3/2] h-full max-w-full flex items-center justify-center overflow-hidden", children: [_jsx("canvas", { ref: canvasRef, id: "liveview-canvas", width: 1056, height: 704, className: "w-full h-full object-contain" }), _jsxs("div", { style: {
                            width: slotRatio <= 1.5 ? `${(slotRatio / 1.5) * 100}%` : '100%',
                            height: slotRatio > 1.5 ? `${(1.5 / slotRatio) * 100}%` : '100%',
                            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.35)', // Dim only the slight cropped-out borders
                        }, className: "absolute inset-auto border-3 border-dashed border-pink-400 rounded-2xl pointer-events-none transition-all duration-300 flex items-center justify-center", children: [_jsx("div", { className: "absolute -top-1 -left-1 w-6 h-6 border-t-3 border-l-3 border-pink-500 rounded-tl-xl shadow-md" }), _jsx("div", { className: "absolute -top-1 -right-1 w-6 h-6 border-t-3 border-r-3 border-pink-500 rounded-tr-xl shadow-md" }), _jsx("div", { className: "absolute -bottom-1 -left-1 w-6 h-6 border-b-3 border-l-3 border-pink-500 rounded-bl-xl shadow-md" }), _jsx("div", { className: "absolute -bottom-1 -right-1 w-6 h-6 border-b-3 border-r-3 border-pink-500 rounded-br-xl shadow-md" }), _jsxs("div", { className: "absolute top-3 left-1/2 transform -translate-x-1/2 bg-black/90 px-4 py-1 rounded-full text-xs font-black text-pink-400 uppercase tracking-widest border border-pink-500/60 shadow-xl flex items-center gap-1.5 whitespace-nowrap", children: [_jsx(Sparkles, { className: "w-3.5 h-3.5 text-pink-400" }), _jsxs("span", { children: ["Area Foto Kolase (", isLandscape ? 'Landscape' : isSquare ? 'Persegi' : 'Portrait', ")"] })] })] })] }), !hasReceivedFrame && (_jsxs("div", { className: "absolute inset-0 flex flex-col items-center justify-center bg-gray-950/80 backdrop-blur-sm pointer-events-none z-20", children: [_jsx("div", { className: "w-12 h-12 rounded-full border-4 border-pink-500 border-t-transparent animate-spin mb-4" }), _jsx("p", { className: "text-gray-300 font-semibold text-sm", children: "Menghubungkan Kamera Canon 6D..." })] })), state === 'LIVEVIEW_PREP' && countdown === 0 && (_jsxs("div", { className: "absolute bottom-10 inset-x-0 flex flex-col items-center justify-center z-30 pointer-events-auto animate-fade-in", children: [_jsxs("button", { onClick: onStartCountdown, className: "px-12 py-5 bg-gradient-to-r from-rose-500 via-pink-500 to-rose-600 hover:from-rose-600 hover:to-pink-700 text-white rounded-full font-display font-black text-2xl shadow-[0_0_50px_rgba(244,63,94,0.7)] flex items-center gap-4 active:scale-95 transition-all cursor-pointer border-3 border-white/50 animate-bounce", children: [_jsx(Camera, { className: "w-8 h-8" }), _jsx("span", { children: "AMBIL FOTO" })] }), _jsx("span", { className: "text-white text-sm font-bold mt-3 bg-black/80 px-6 py-1.5 rounded-full backdrop-blur-md border border-white/20 shadow-lg", children: "Atur posisimu di dalam kotak, lalu sentuh tombol untuk mulai!" })] })), _jsxs("div", { className: "absolute top-8 left-8 flex items-center gap-3 bg-black/80 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/10 shadow-2xl z-20", children: [_jsx("div", { className: "w-3.5 h-3.5 rounded-full bg-rose-500 animate-ping" }), _jsx(Camera, { className: "w-6 h-6 text-pink-400" }), _jsxs("span", { className: "text-xl font-display font-extrabold text-white", children: ["Pose ", currentPose + 1, " ", _jsxs("span", { className: "text-gray-400", children: ["/ ", totalPoses] })] })] }), countdown > 0 && (_jsx("div", { className: "absolute inset-0 flex items-center justify-center pointer-events-none z-30", children: _jsx("div", { className: "w-48 h-48 rounded-full bg-black/70 backdrop-blur-xl border-4 border-pink-500 flex items-center justify-center shadow-2xl animate-ping", style: { animationDuration: '0.9s' }, children: _jsx("span", { className: "text-8xl font-display font-black text-white drop-shadow-2xl", children: countdown }) }, countdown) })), isFlashing && (_jsx("div", { className: "absolute inset-0 bg-white z-50 flash-screen pointer-events-none" }))] }));
};
