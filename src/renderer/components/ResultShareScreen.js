import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useEffect } from 'react';
import { Printer, QrCode, Sparkles, Check, Home, Plus, Minus } from 'lucide-react';
export const ResultShareScreen = ({ sessionId, templateId, activeFilter, onApplyFilter, onPrint, onDone, }) => {
    const [copies, setCopies] = useState(1);
    const [isPrinting, setIsPrinting] = useState(false);
    const [printSuccess, setPrintSuccess] = useState(false);
    const [qrCodeDataUri, setQrCodeDataUri] = useState(null);
    const [qrUrl, setQrUrl] = useState('');
    const [autoDoneSeconds, setAutoDoneSeconds] = useState(60);
    // Auto return to home
    useEffect(() => {
        const timer = setInterval(() => {
            setAutoDoneSeconds((prev) => {
                if (prev <= 1) {
                    clearInterval(timer);
                    onDone();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [onDone]);
    // Fetch QR Code data for mobile sharing
    useEffect(() => {
        fetch(`/api/qr/${sessionId}`)
            .then((res) => res.json())
            .then((data) => {
            if (data.qrDataUri) {
                setQrCodeDataUri(data.qrDataUri);
                setQrUrl(data.url);
            }
        })
            .catch((err) => console.error('Error fetching QR:', err));
    }, [sessionId]);
    const handlePrint = () => {
        setIsPrinting(true);
        onPrint(copies);
        setTimeout(() => {
            setIsPrinting(false);
            setPrintSuccess(true);
        }, 2500);
    };
    const printImageUrl = `/output/sessions/${sessionId}/print_4x6_2up.jpg?t=${Date.now()}`;
    const filters = [
        { id: 'original', label: 'Original' },
        { id: 'bw', label: 'B & W' },
        { id: 'vintage', label: 'Vintage' },
        { id: 'bright', label: 'Bright' },
    ];
    return (_jsxs("div", { className: "relative w-full h-full bg-gray-950 flex flex-col p-8 overflow-hidden", children: [_jsxs("div", { className: "flex items-center justify-between pb-6 border-b border-gray-800", children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx(Sparkles, { className: "w-8 h-8 text-pink-500" }), _jsx("h1", { className: "text-3xl font-display font-extrabold text-white", children: "Hasil Foto Kamu Siap!" })] }), _jsxs("div", { className: "flex items-center gap-4", children: [_jsxs("div", { className: "px-4 py-2 bg-gray-900 border border-gray-800 rounded-xl text-sm font-mono text-gray-400", children: ["Kembali ke awal: ", _jsxs("span", { className: "text-pink-400 font-bold", children: [autoDoneSeconds, "s"] })] }), _jsxs("button", { onClick: onDone, className: "flex items-center gap-2 px-6 py-3 bg-gray-800 hover:bg-gray-700 text-white rounded-2xl font-semibold transition-all active:scale-95", children: [_jsx(Home, { className: "w-5 h-5 text-pink-400" }), _jsx("span", { children: "Selesai" })] })] })] }), _jsxs("div", { className: "flex-1 grid grid-cols-12 gap-8 py-6 overflow-hidden", children: [_jsxs("div", { className: "col-span-7 bg-gray-900 border border-gray-800 rounded-3xl p-6 flex flex-col items-center justify-between shadow-2xl", children: [_jsx("div", { className: "w-full flex justify-center flex-1 max-h-[62vh]", children: _jsx("img", { src: printImageUrl, alt: "Final Collage", className: "h-full max-w-full object-contain rounded-2xl shadow-2xl border-2 border-gray-700" }) }), _jsxs("div", { className: "flex items-center gap-3 pt-4", children: [_jsx("span", { className: "text-xs font-bold uppercase tracking-wider text-gray-400 mr-2", children: "Filter:" }), filters.map((f) => (_jsx("button", { onClick: () => onApplyFilter(f.id), className: `px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${activeFilter === f.id
                                            ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-lg shadow-pink-500/25'
                                            : 'bg-gray-800 text-gray-300 hover:bg-gray-700'}`, children: f.label }, f.id)))] })] }), _jsxs("div", { className: "col-span-5 flex flex-col gap-6 justify-between", children: [_jsxs("div", { className: "bg-gray-900 border border-gray-800 rounded-3xl p-6 flex flex-col justify-between shadow-2xl", children: [_jsxs("div", { children: [_jsxs("div", { className: "flex items-center gap-3 mb-2", children: [_jsx(Printer, { className: "w-6 h-6 text-pink-400" }), _jsx("h2", { className: "text-xl font-bold text-white", children: "Cetak Foto Fisik" })] }), _jsx("p", { className: "text-gray-400 text-sm", children: "Cetak foto strip instan tanpa antri (1 lembar = 2 strip potong)." })] }), _jsxs("div", { className: "flex items-center justify-between bg-gray-800/80 px-4 py-3 rounded-2xl my-4", children: [_jsx("span", { className: "text-sm font-semibold text-gray-300", children: "Jumlah Cetak" }), _jsxs("div", { className: "flex items-center gap-3", children: [_jsx("button", { onClick: () => setCopies((prev) => Math.max(1, prev - 1)), className: "w-9 h-9 rounded-xl bg-gray-700 hover:bg-gray-600 flex items-center justify-center text-white active:scale-95", children: _jsx(Minus, { className: "w-4 h-4" }) }), _jsx("span", { className: "text-lg font-bold font-mono text-white px-2", children: copies }), _jsx("button", { onClick: () => setCopies((prev) => Math.min(2, prev + 1)), className: "w-9 h-9 rounded-xl bg-gray-700 hover:bg-gray-600 flex items-center justify-center text-white active:scale-95", children: _jsx(Plus, { className: "w-4 h-4" }) })] })] }), _jsx("button", { onClick: handlePrint, disabled: isPrinting || printSuccess, className: `w-full py-4 rounded-2xl font-display font-bold text-xl text-white shadow-xl flex items-center justify-center gap-3 transition-all ${printSuccess
                                            ? 'bg-green-600 text-white'
                                            : 'bg-gradient-to-r from-rose-500 to-pink-600 shadow-pink-500/25 active:scale-95'}`, children: printSuccess ? (_jsxs(_Fragment, { children: [_jsx(Check, { className: "w-6 h-6 stroke-[3]" }), _jsx("span", { children: "Sedang Dicetak!" })] })) : isPrinting ? (_jsx("span", { children: "Mengirim ke Printer..." })) : (_jsxs(_Fragment, { children: [_jsx(Printer, { className: "w-6 h-6" }), _jsxs("span", { children: ["Cetak ", copies, " Lembar"] })] })) })] }), _jsxs("div", { className: "bg-gray-900 border border-gray-800 rounded-3xl p-6 flex flex-col items-center justify-center text-center shadow-2xl flex-1", children: [_jsxs("div", { className: "flex items-center gap-2 mb-2 text-pink-400", children: [_jsx(QrCode, { className: "w-5 h-5" }), _jsx("span", { className: "text-xs font-bold uppercase tracking-wider", children: "Unduh Digital" })] }), _jsx("h3", { className: "text-lg font-bold text-white mb-3", children: "Scan QR di Ponselmu" }), qrCodeDataUri ? (_jsx("div", { className: "p-3 bg-white rounded-2xl shadow-2xl border border-gray-700", children: _jsx("img", { src: qrCodeDataUri, alt: "QR Code", className: "w-40 h-40 object-contain" }) })) : (_jsx("div", { className: "w-40 h-40 bg-gray-800 rounded-2xl animate-pulse flex items-center justify-center text-xs text-gray-500", children: "Membuat QR..." })), _jsx("p", { className: "text-xs text-gray-400 mt-3 font-mono truncate max-w-xs", children: qrUrl })] })] })] })] }));
};
