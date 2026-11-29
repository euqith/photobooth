import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Copy, Check, Clock, CheckCircle2, AlertCircle, RefreshCw, } from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';
export const PaymentQrisScreen = ({ transaction, onCancel, onSimulatePaid, onApplyVoucher, voucherFeedback, }) => {
    const [timeLeft, setTimeLeft] = useState(300);
    const [showDetail, setShowDetail] = useState(false);
    const [showHowToPay, setShowHowToPay] = useState(false);
    const [voucherCode, setVoucherCode] = useState('');
    const [copiedOrderId, setCopiedOrderId] = useState(false);
    const [copiedSimulatorUrl, setCopiedSimulatorUrl] = useState(false);
    const [isSimulating, setIsSimulating] = useState(false);
    const [isCheckingStatus, setIsCheckingStatus] = useState(false);
    const [statusMessage, setStatusMessage] = useState(null);
    const onCancelRef = useRef(onCancel);
    useEffect(() => {
        onCancelRef.current = onCancel;
    }, [onCancel]);
    useEffect(() => {
        if (!transaction)
            return;
        const expiresAt = transaction.expiresAt && transaction.expiresAt > Date.now()
            ? transaction.expiresAt
            : Date.now() + 5 * 60 * 1000;
        const initialRemaining = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
        setTimeLeft(initialRemaining);
        const timer = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    clearInterval(timer);
                    onCancelRef.current();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [transaction?.orderId]);
    const minutes = Math.floor(timeLeft / 60);
    const seconds = timeLeft % 60;
    const timeFormatted = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    const formattedAmount = (transaction?.amount ?? 35000).toLocaleString('id-ID');
    const orderDate = new Date(transaction?.expiresAt ? transaction.expiresAt - 5 * 60 * 1000 : Date.now());
    const formattedDate = orderDate.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
    const handleCopyOrderId = async () => {
        if (!transaction?.orderId)
            return;
        const ok = await copyToClipboard(transaction.orderId);
        if (ok) {
            setCopiedOrderId(true);
            setTimeout(() => setCopiedOrderId(false), 2000);
        }
    };
    const handleCopySimulatorUrl = async () => {
        const toCopy = transaction?.qrCodeUrl || '';
        if (!toCopy) {
            alert('URL gambar QR Simulator belum tersedia.');
            return;
        }
        const ok = await copyToClipboard(toCopy);
        if (ok) {
            setCopiedSimulatorUrl(true);
            setTimeout(() => setCopiedSimulatorUrl(false), 2500);
        }
    };
    const handleVoucherSubmit = (e) => {
        e.preventDefault();
        if (!voucherCode.trim())
            return;
        onApplyVoucher(voucherCode.trim());
        setVoucherCode('');
    };
    const handleCheckTransaction = async () => {
        setIsCheckingStatus(true);
        setStatusMessage(null);
        try {
            const apiUrl = window.location.port === '5173'
                ? 'http://localhost:4000/api/payment/check-status'
                : '/api/payment/check-status';
            const res = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ orderId: transaction?.orderId }),
            });
            const data = await res.json();
            if (data.status === 'PAID') {
                setStatusMessage('Pembayaran berhasil dikonfirmasi! Memulai sesi foto...');
            }
            else {
                setStatusMessage(data.message || 'Pembayaran belum terdeteksi. Silakan coba lagi.');
                setTimeout(() => setStatusMessage(null), 3500);
            }
        }
        catch (err) {
            setStatusMessage('Gagal memeriksa status: ' + err.message);
            setTimeout(() => setStatusMessage(null), 3500);
        }
        finally {
            setIsCheckingStatus(false);
        }
    };
    const handleAutoSimulateMidtrans = async () => {
        if (!transaction?.qrCodeUrl)
            return;
        setIsSimulating(true);
        try {
            const apiUrl = window.location.port === '5173'
                ? 'http://localhost:4000/api/payment/simulate-midtrans-pay'
                : '/api/payment/simulate-midtrans-pay';
            const res = await fetch(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ qrCodeUrl: transaction.qrCodeUrl }),
            });
            const data = await res.json();
            if (data.success) {
                setStatusMessage('Simulasi berhasil! Transaksi dinyatakan lunas.');
            }
            else {
                alert('Gagal simulasi: ' + (data.error || 'Terjadi kesalahan'));
            }
        }
        catch (err) {
            alert('Error simulasi: ' + err.message);
        }
        finally {
            setIsSimulating(false);
        }
    };
    return (_jsxs("div", { className: "relative w-full h-full min-h-screen bg-gradient-to-r from-[#173a67] via-[#1a4a75] to-[#1d5b78] flex flex-col items-center justify-center p-4 overflow-y-auto select-none font-sans", children: [_jsx("div", { className: "absolute inset-0 pointer-events-none opacity-20", style: {
                    backgroundImage: `radial-gradient(rgba(255, 255, 255, 0.4) 1px, transparent 1px)`,
                    backgroundSize: '16px 16px',
                } }), _jsxs("div", { className: "relative z-10 w-full max-w-[420px] bg-white rounded-lg shadow-2xl overflow-hidden flex flex-col border border-gray-100", children: [_jsxs("div", { className: "w-full bg-white px-4 py-3 flex items-center justify-between border-b border-gray-100", children: [_jsx("button", { type: "button", onClick: onCancel, className: "p-1 -ml-1 text-gray-400 hover:text-gray-700 transition-colors cursor-pointer", title: "Kembali / Batalkan", children: _jsx(ChevronLeft, { className: "w-6 h-6 stroke-[2.5]" }) }), _jsx("div", { className: "text-center", children: _jsx("h1", { className: "text-sm font-semibold text-gray-800 tracking-tight", children: "SvcHostID" }) }), _jsxs("div", { className: "flex items-center gap-1.5 text-[#ee4d2d]", children: [_jsx("div", { className: "w-4 h-4 rounded bg-[#ee4d2d] flex items-center justify-center text-white font-black text-[10px] leading-none shadow-sm", children: "S" }), _jsx("span", { className: "font-bold text-xs tracking-tight", children: "ShopeePay" })] })] }), _jsxs("div", { className: "w-full bg-white px-6 py-4 flex items-center justify-between border-b border-gray-100", children: [_jsxs("div", { className: "flex items-baseline", children: [_jsx("span", { className: "text-sm font-medium text-gray-700 mr-1.5", children: "Rp" }), _jsx("span", { className: "text-2xl font-bold text-gray-900 tracking-tight", children: formattedAmount })] }), _jsxs("button", { type: "button", onClick: () => setShowDetail(!showDetail), className: "text-xs font-medium text-gray-700 hover:text-gray-900 flex items-center gap-1 cursor-pointer transition-colors", children: [_jsx("span", { children: showDetail ? 'Hide Detail' : 'Show Detail' }), showDetail ? (_jsx(ChevronUp, { className: "w-3.5 h-3.5 text-gray-600" })) : (_jsx(ChevronRight, { className: "w-3.5 h-3.5 text-gray-600" }))] })] }), showDetail && (_jsxs("div", { className: "w-full bg-gray-50/90 px-6 py-4 border-b border-gray-200 text-xs space-y-2.5 transition-all", children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsx("span", { className: "text-gray-500 font-medium", children: "No. Pesanan:" }), _jsxs("div", { className: "flex items-center gap-1 font-mono font-bold text-gray-800", children: [_jsx("span", { children: transaction?.orderId || 'PB-XXXXXX' }), _jsx("button", { type: "button", onClick: handleCopyOrderId, className: "p-1 hover:bg-gray-200 rounded text-gray-500 cursor-pointer", title: "Salin No. Pesanan", children: copiedOrderId ? _jsx(Check, { className: "w-3 h-3 text-emerald-600" }) : _jsx(Copy, { className: "w-3 h-3" }) })] })] }), _jsxs("div", { className: "flex items-center justify-between", children: [_jsx("span", { className: "text-gray-500 font-medium", children: "Waktu Transaksi:" }), _jsx("span", { className: "text-gray-700 font-medium", children: formattedDate })] }), _jsxs("div", { className: "flex items-center justify-between", children: [_jsx("span", { className: "text-gray-500 font-medium", children: "Batas Waktu Bayar:" }), _jsxs("span", { className: "text-rose-600 font-mono font-bold flex items-center gap-1", children: [_jsx(Clock, { className: "w-3 h-3" }), timeFormatted] })] }), transaction?.originalAmount && transaction?.discountAmount ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "flex items-center justify-between pt-1 border-t border-gray-200", children: [_jsx("span", { className: "text-gray-500", children: "Harga Normal:" }), _jsxs("span", { className: "text-gray-500 line-through", children: ["Rp ", transaction.originalAmount.toLocaleString('id-ID')] })] }), _jsxs("div", { className: "flex items-center justify-between text-emerald-600 font-semibold", children: [_jsxs("span", { children: ["Diskon Voucher (", transaction.voucherCode, "):"] }), _jsxs("span", { children: ["-Rp ", transaction.discountAmount.toLocaleString('id-ID')] })] })] })) : null, _jsxs("form", { onSubmit: handleVoucherSubmit, className: "pt-2 flex gap-1.5", children: [_jsx("input", { type: "text", placeholder: "Kode Promo / Voucher", value: voucherCode, onChange: (e) => setVoucherCode(e.target.value), className: "flex-1 px-2.5 py-1.5 bg-white border border-gray-300 rounded text-xs text-gray-800 font-mono uppercase focus:outline-none focus:border-blue-600" }), _jsx("button", { type: "submit", className: "px-3 py-1.5 bg-[#173a67] hover:bg-[#122a4d] text-white font-bold text-xs rounded transition-colors cursor-pointer", children: "Gunakan" })] }), voucherFeedback && (_jsxs("div", { className: `p-2 rounded text-[11px] font-medium flex items-center gap-1.5 ${voucherFeedback.success
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-rose-50 text-rose-700 border border-rose-200'}`, children: [voucherFeedback.success ? (_jsx(CheckCircle2, { className: "w-3.5 h-3.5 shrink-0 text-emerald-600" })) : (_jsx(AlertCircle, { className: "w-3.5 h-3.5 shrink-0 text-rose-600" })), _jsx("span", { children: voucherFeedback.message })] }))] })), _jsxs("div", { className: "w-full bg-white px-6 pt-6 pb-4 flex flex-col items-center", children: [_jsx("div", { className: "mb-4 flex items-center justify-center", children: _jsxs("svg", { className: "h-8 w-auto", viewBox: "0 0 160 52", fill: "none", xmlns: "http://www.w3.org/2000/svg", children: [_jsx("path", { d: "M12 4H36V40H28V48H20V40H12V4ZM20 12V32H28V12H20Z", fill: "#1C1C1E" }), _jsx("path", { d: "M28 32H36V40H28V32Z", fill: "#1C1C1E" }), _jsx("path", { d: "M44 4H68V24H60V28H68V48H60V32H52V48H44V4ZM52 12V20H60V12H52Z", fill: "#1C1C1E" }), _jsx("path", { d: "M76 4H84V48H76V4Z", fill: "#1C1C1E" }), _jsx("path", { d: "M92 4H116V16H100V20H116V48H92V36H108V32H92V4ZM100 12H108V12H100Z", fill: "#1C1C1E" })] }) }), _jsx("div", { className: "w-56 h-56 sm:w-60 sm:h-60 bg-white p-1 flex items-center justify-center", children: transaction?.qrImageUrl ? (_jsx("img", { src: transaction.qrImageUrl, alt: "QRIS Code", className: "w-full h-full object-contain select-none", style: { imageRendering: 'pixelated' } })) : (_jsxs("div", { className: "flex flex-col items-center justify-center text-gray-500 gap-2", children: [_jsx(RefreshCw, { className: "w-8 h-8 animate-spin text-[#173a67]" }), _jsx("span", { className: "text-xs font-medium", children: "Membuat Kode QRIS..." })] })) }), _jsx("div", { className: "mt-3 text-center", children: _jsx("span", { className: "text-xs font-mono font-medium text-gray-700", children: "NMID: -" }) }), _jsxs("div", { className: "w-full mt-4 pt-3 border-t border-gray-100 flex flex-col gap-2.5 px-2", children: [_jsxs("div", { className: "grid grid-cols-4 items-center gap-3 text-center", children: [_jsx("div", { className: "flex items-center justify-center", children: _jsxs("span", { className: "font-bold text-[13px] text-[#4C3494] tracking-wider flex items-center gap-0.5", children: [_jsx("span", { className: "w-2.5 h-2.5 rounded-full border-[2.5px] border-[#4C3494] inline-block mr-0.5" }), "OVO"] }) }), _jsxs("div", { className: "flex items-center justify-center gap-1", children: [_jsx("span", { className: "w-3 h-3 rounded-full border-2 border-[#00AED6] flex items-center justify-center", children: _jsx("span", { className: "w-1 h-1 rounded-full bg-[#00AED6]" }) }), _jsx("span", { className: "font-bold text-[13px] text-[#00AED6] lowercase tracking-tight", children: "gopay" })] }), _jsx("div", { className: "flex items-center justify-center", children: _jsx("span", { className: "bg-[#118EEA] text-white px-2 py-0.5 rounded font-black text-[10px] tracking-wide", children: "DANA" }) }), _jsx("div", { className: "flex items-center justify-center", children: _jsxs("span", { className: "font-bold text-[11px] text-[#ED1C24] leading-tight text-center font-sans tracking-tight", children: ["Link", _jsx("br", {}), _jsx("span", { className: "text-[10px]", children: "Aja!" })] }) })] }), _jsxs("div", { className: "grid grid-cols-4 items-center gap-3 text-center", children: [_jsxs("div", { className: "flex items-center justify-center gap-1", children: [_jsx("span", { className: "w-2.5 h-2.5 bg-[#005EAA] rotate-45 inline-block" }), _jsx("span", { className: "font-extrabold text-[12px] text-[#005EAA] tracking-tighter", children: "BCA" })] }), _jsx("div", { className: "flex items-center justify-center", children: _jsxs("span", { className: "text-[11px] font-bold text-[#002D62] tracking-tight", children: ["mand\u0131r\u0131 ", _jsx("span", { className: "text-[#F5A623] font-normal text-[10px]", children: "pay" })] }) }), _jsxs("div", { className: "flex items-center justify-center gap-0.5", children: [_jsx("span", { className: "w-2.5 h-2.5 bg-[#ED1B2F] flex items-center justify-center text-white text-[8px] font-bold", children: "\u25B6" }), _jsx("span", { className: "font-bold text-[10px] text-[#ED1B2F] tracking-tighter", children: "CIMB BANK" })] }), _jsx("div", { className: "flex items-center justify-center", children: _jsxs("span", { className: "font-black italic text-[12px] text-[#005E6A] tracking-tight", children: ["B", _jsx("span", { className: "text-[#F15A24]", children: "N" }), "I"] }) })] })] })] }), _jsxs("div", { className: "w-full border-t border-gray-100 bg-white", children: [_jsxs("button", { type: "button", onClick: () => setShowHowToPay(!showHowToPay), className: "w-full px-5 py-3.5 flex items-center justify-between text-xs font-normal text-gray-700 hover:text-gray-900 transition-colors cursor-pointer", children: [_jsx("span", { children: "How to pay" }), _jsx(ChevronDown, { className: `w-4 h-4 text-gray-500 transition-transform duration-200 ${showHowToPay ? 'rotate-180' : ''}` })] }), showHowToPay && (_jsx("div", { className: "px-5 pb-4 pt-1 text-xs text-gray-600 space-y-2 border-t border-gray-50 bg-gray-50/50", children: _jsxs("ol", { className: "list-decimal list-inside space-y-1 text-[11px] leading-relaxed", children: [_jsx("li", { children: "Buka aplikasi m-Banking atau e-Wallet (BCA, Mandiri, GoPay, OVO, DANA, ShopeePay, dll)." }), _jsxs("li", { children: ["Pilih menu ", _jsx("b", { children: "Scan QR / QRIS" }), " pada aplikasi Anda."] }), _jsx("li", { children: "Arahkan kamera ponsel pada kode QRIS di atas." }), _jsxs("li", { children: ["Pastikan nama merchant ", _jsx("b", { children: "SvcHostID" }), " dan nominal sesuai."] }), _jsx("li", { children: "Konfirmasi pembayaran dan masukkan PIN. Sesi foto otomatis dimulai setelah lunas." })] }) }))] }), statusMessage && (_jsxs("div", { className: "w-full px-4 py-2 bg-blue-50 border-t border-blue-200 text-blue-800 text-xs text-center font-medium animate-fade-in flex items-center justify-center gap-1.5", children: [_jsx(RefreshCw, { className: "w-3.5 h-3.5 animate-spin text-blue-600" }), _jsx("span", { children: statusMessage })] })), _jsx("button", { type: "button", onClick: handleCheckTransaction, disabled: isCheckingStatus, className: "w-full bg-[#183153] hover:bg-[#122540] active:bg-[#0c192c] text-white py-4 text-xs font-bold tracking-wider uppercase transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-inner", children: isCheckingStatus ? (_jsxs(_Fragment, { children: [_jsx(RefreshCw, { className: "w-4 h-4 animate-spin text-white" }), _jsx("span", { children: "Memeriksa Status..." })] })) : (_jsx("span", { children: "CHECK TRANSACTION" })) })] }), _jsxs("div", { className: "relative z-10 mt-4 flex flex-wrap items-center justify-center gap-2 max-w-[420px] w-full text-xs", children: [transaction?.provider === 'sandbox' && onSimulatePaid && (_jsxs("button", { type: "button", onClick: onSimulatePaid, className: "px-3 py-1.5 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-lg font-semibold text-[11px] flex items-center gap-1 shadow cursor-pointer transition-all active:scale-95", children: [_jsx(CheckCircle2, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "\u26A1 Bayar Instan (Sandbox)" })] })), transaction?.provider === 'midtrans' && (_jsxs(_Fragment, { children: [_jsxs("button", { type: "button", onClick: handleAutoSimulateMidtrans, disabled: isSimulating, className: "px-3 py-1.5 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-lg font-semibold text-[11px] flex items-center gap-1 shadow cursor-pointer transition-all active:scale-95", children: [isSimulating ? (_jsx(RefreshCw, { className: "w-3.5 h-3.5 animate-spin" })) : (_jsx(CheckCircle2, { className: "w-3.5 h-3.5" })), _jsx("span", { children: "\u26A1 Bayar Instan (Midtrans Test)" })] }), _jsx("button", { type: "button", onClick: handleCopySimulatorUrl, className: "px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white/90 border border-white/20 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-all cursor-pointer", children: copiedSimulatorUrl ? (_jsxs(_Fragment, { children: [_jsx(Check, { className: "w-3.5 h-3.5 text-emerald-400" }), _jsx("span", { children: "URL Tersalin!" })] })) : (_jsxs(_Fragment, { children: [_jsx(Copy, { className: "w-3.5 h-3.5 text-white/80" }), _jsx("span", { children: "Salin URL Simulator" })] })) }), _jsx("a", { href: "https://simulator.sandbox.midtrans.com/v2/qris/index", target: "_blank", rel: "noreferrer", className: "px-2.5 py-1.5 bg-white/10 hover:bg-white/20 text-white/90 border border-white/20 rounded-lg text-[11px] flex items-center gap-1 transition-all cursor-pointer", title: "Buka Website Midtrans Simulator", children: _jsx("span", { children: "Simulator \u2197" }) })] }))] })] }));
};
