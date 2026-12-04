import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Tag,
  Clock,
  Sparkles,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { QrisTransaction } from '../../shared/types';
import { copyToClipboard } from '../utils/clipboard';

interface PaymentQrisScreenProps {
  transaction?: QrisTransaction;
  onCancel: () => void;
  onSimulatePaid?: () => void;
  onApplyVoucher: (code: string) => void;
  voucherFeedback?: { success: boolean; message: string } | null;
}

function parseQrisMerchantInfo(qrString?: string): { merchantName: string; nmid: string } {
  const fallback = { merchantName: 'PhotoEZ', nmid: '-' };
  if (!qrString) return fallback;
  try {
    let idx = 0;
    let merchantName = '';
    let nmid = '';
    while (idx + 4 <= qrString.length) {
      const tag = qrString.slice(idx, idx + 2);
      const len = parseInt(qrString.slice(idx + 2, idx + 4), 10);
      if (isNaN(len) || idx + 4 + len > qrString.length) break;
      const val = qrString.slice(idx + 4, idx + 4 + len);
      if (tag === '59') {
        merchantName = val.trim();
      } else if (tag === '51') {
        // Parse sub-TLV inside tag 51 for tag 02 (NMID)
        let subIdx = 0;
        while (subIdx + 4 <= val.length) {
          const subTag = val.slice(subIdx, subIdx + 2);
          const subLen = parseInt(val.slice(subIdx + 2, subIdx + 4), 10);
          if (isNaN(subLen) || subIdx + 4 + subLen > val.length) break;
          const subVal = val.slice(subIdx + 4, subIdx + 4 + subLen);
          if (subTag === '02') nmid = subVal.trim();
          subIdx += 4 + subLen;
        }
      }
      idx += 4 + len;
    }
    return {
      merchantName: merchantName || fallback.merchantName,
      nmid: nmid || fallback.nmid,
    };
  } catch {
    return fallback;
  }
}

export const PaymentQrisScreen: React.FC<PaymentQrisScreenProps> = ({
  transaction,
  onCancel,
  onSimulatePaid,
  onApplyVoucher,
  voucherFeedback,
}) => {
  const [timeLeft, setTimeLeft] = useState(300);
  const [showDetail, setShowDetail] = useState(false);
  const [showHowToPay, setShowHowToPay] = useState(false);
  const [voucherCode, setVoucherCode] = useState('');
  const [copiedOrderId, setCopiedOrderId] = useState(false);
  const [copiedSimulatorUrl, setCopiedSimulatorUrl] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const onCancelRef = useRef(onCancel);
  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    if (!transaction) return;
    const expiresAt =
      transaction.expiresAt && transaction.expiresAt > Date.now()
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
  const orderDate = new Date(
    transaction?.expiresAt ? transaction.expiresAt - 5 * 60 * 1000 : Date.now()
  );
  const formattedDate = orderDate.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleCopyOrderId = async () => {
    if (!transaction?.orderId) return;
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

  const handleVoucherSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voucherCode.trim()) return;
    onApplyVoucher(voucherCode.trim());
    setVoucherCode('');
  };

  const handleCheckTransaction = async () => {
    setIsCheckingStatus(true);
    setStatusMessage(null);
    try {
      const apiUrl =
        window.location.port === '5173'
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
      } else {
        setStatusMessage(data.message || 'Pembayaran belum terdeteksi. Silakan coba lagi.');
        setTimeout(() => setStatusMessage(null), 3500);
      }
    } catch (err: any) {
      setStatusMessage('Gagal memeriksa status: ' + err.message);
      setTimeout(() => setStatusMessage(null), 3500);
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const handleAutoSimulateMidtrans = async () => {
    if (!transaction?.qrCodeUrl) return;
    setIsSimulating(true);
    try {
      const apiUrl =
        window.location.port === '5173'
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
      } else {
        alert('Gagal simulasi: ' + (data.error || 'Terjadi kesalahan'));
      }
    } catch (err: any) {
      alert('Error simulasi: ' + err.message);
    } finally {
      setIsSimulating(false);
    }
  };

  const merchantInfo = parseQrisMerchantInfo(transaction?.qrString);

  return (
    <div className="relative w-full h-full min-h-screen bg-gradient-to-br from-[#F1F5F9] via-[#F8FAFC] to-[#E2E8F0] flex flex-col items-center justify-center p-4 overflow-y-auto select-none font-sans">
      {/* Subtle Light Dot-Matrix Pattern Overlay */}
      <div
        className="absolute inset-0 pointer-events-none opacity-40"
        style={{
          backgroundImage: `radial-gradient(rgba(15, 23, 42, 0.12) 1px, transparent 1px)`,
          backgroundSize: '16px 16px',
        }}
      />

      {/* Main Payment Card */}
      <div className="relative z-10 w-full max-w-[420px] bg-white rounded-xl shadow-xl shadow-slate-900/10 overflow-hidden flex flex-col border border-gray-200">
        
        {/* ================= 1. CARD HEADER ================= */}
        <div className="w-full bg-white px-4 py-3 flex items-center justify-between border-b border-gray-100">
          <button
            type="button"
            onClick={onCancel}
            className="p-1 -ml-1 text-gray-400 hover:text-gray-700 transition-colors cursor-pointer"
            title="Kembali / Batalkan"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
          </button>

          <div className="text-center">
            <h1 className="text-sm font-bold text-gray-800 tracking-tight">
              {merchantInfo.merchantName}
            </h1>
          </div>

          {/* Visible Payment Countdown Timer */}
          <div className="flex items-center gap-1.5 px-3.5 py-1.5 bg-rose-50 border-2 border-rose-300 rounded-full text-rose-600 font-mono font-extrabold text-sm shadow-sm">
            <Clock className="w-4 h-4 text-rose-500 animate-spin" style={{ animationDuration: '6s' }} />
            <span>{timeFormatted}</span>
          </div>
        </div>

        {/* ================= 2. PRICE STRIP & SHOW DETAIL ================= */}
        <div className="w-full bg-white px-6 py-4 flex items-center justify-between border-b border-gray-100">
          <div>
            <div className="flex items-baseline">
              <span className="text-sm font-medium text-gray-700 mr-1.5">Rp</span>
              <span className="text-2xl font-bold text-gray-900 tracking-tight">
                {formattedAmount}
              </span>
            </div>
            {transaction?.originalAmount && transaction?.discountAmount ? (
              <div className="flex items-center gap-2 mt-0.5 text-[11px]">
                <span className="text-gray-400 line-through">
                  Rp {transaction.originalAmount.toLocaleString('id-ID')}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                  Hemat Rp {transaction.discountAmount.toLocaleString('id-ID')} ({transaction.voucherCode})
                </span>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setShowDetail(!showDetail)}
            className="text-xs font-medium text-gray-700 hover:text-gray-900 flex items-center gap-1 cursor-pointer transition-colors shrink-0"
          >
            <span>{showDetail ? 'Hide Detail' : 'Show Detail'}</span>
            {showDetail ? (
              <ChevronUp className="w-3.5 h-3.5 text-gray-600" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-gray-600" />
            )}
          </button>
        </div>

        {/* Direct Claim Voucher Bar (Always Visible) */}
        <div className="w-full bg-[#F8FAFC] px-6 py-3 border-b border-gray-100 space-y-2">
          <form onSubmit={handleVoucherSubmit} className="flex items-center gap-2">
            <div className="relative flex-1">
              <Tag className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Punya Kode Voucher? Ketik di sini..."
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-white border border-gray-200 rounded-lg text-xs text-gray-800 font-mono uppercase focus:outline-none focus:border-[#183153]"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-1.5 bg-[#183153] hover:bg-[#102340] text-white font-bold text-xs rounded-lg transition-colors cursor-pointer shrink-0"
            >
              Klaim
            </button>
          </form>

          {voucherFeedback && (
            <div
              className={`p-2 rounded-lg text-[11px] font-medium flex items-center gap-1.5 ${
                voucherFeedback.success
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {voucherFeedback.success ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
              )}
              <span>{voucherFeedback.message}</span>
            </div>
          )}
        </div>

        {/* Collapsible Invoice Details Drawer */}
        {showDetail && (
          <div className="w-full bg-gray-50/90 px-6 py-4 border-b border-gray-200 text-xs space-y-2.5 transition-all">
            <div className="flex items-center justify-between">
              <span className="text-gray-500 font-medium">No. Pesanan:</span>
              <div className="flex items-center gap-1 font-mono font-bold text-gray-800">
                <span>{transaction?.orderId || 'PB-XXXXXX'}</span>
                <button
                  type="button"
                  onClick={handleCopyOrderId}
                  className="p-1 hover:bg-gray-200 rounded text-gray-500 cursor-pointer"
                  title="Salin No. Pesanan"
                >
                  {copiedOrderId ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-gray-500 font-medium">Waktu Transaksi:</span>
              <span className="text-gray-700 font-medium">{formattedDate}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-gray-500 font-medium">Batas Waktu Bayar:</span>
              <span className="text-rose-600 font-mono font-bold flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {timeFormatted}
              </span>
            </div>

            {transaction?.originalAmount && transaction?.discountAmount ? (
              <>
                <div className="flex items-center justify-between pt-1 border-t border-gray-200">
                  <span className="text-gray-500">Harga Normal:</span>
                  <span className="text-gray-500 line-through">
                    Rp {transaction.originalAmount.toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex items-center justify-between text-emerald-600 font-semibold">
                  <span>Diskon Voucher ({transaction.voucherCode}):</span>
                  <span>-Rp {transaction.discountAmount.toLocaleString('id-ID')}</span>
                </div>
              </>
            ) : null}
          </div>
        )}

        {/* ================= 3. QRIS CODE SECTION ================= */}
        <div className="w-full bg-white px-6 pt-6 pb-4 flex flex-col items-center">
          {/* Official Geometric QRIS Logo */}
          <div className="mb-4 flex items-center justify-center">
            <svg
              className="h-8 w-auto"
              viewBox="0 0 160 52"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Q */}
              <path
                d="M12 4H36V40H28V48H20V40H12V4ZM20 12V32H28V12H20Z"
                fill="#1C1C1E"
              />
              <path d="M28 32H36V40H28V32Z" fill="#1C1C1E" />
              {/* R */}
              <path
                d="M44 4H68V24H60V28H68V48H60V32H52V48H44V4ZM52 12V20H60V12H52Z"
                fill="#1C1C1E"
              />
              {/* I */}
              <path d="M76 4H84V48H76V4Z" fill="#1C1C1E" />
              {/* S */}
              <path
                d="M92 4H116V16H100V20H116V48H92V36H108V32H92V4ZM100 12H108V12H100Z"
                fill="#1C1C1E"
              />
            </svg>
          </div>

          {/* Centered QR Code */}
          <div className="w-56 h-56 sm:w-60 sm:h-60 bg-white p-1 flex items-center justify-center">
            {transaction?.qrImageUrl ? (
              <img
                src={transaction.qrImageUrl}
                alt="QRIS Code"
                className="w-full h-full object-contain select-none"
                style={{ imageRendering: 'pixelated' }}
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-gray-500 gap-2">
                <RefreshCw className="w-8 h-8 animate-spin text-[#173a67]" />
                <span className="text-xs font-medium">Membuat Kode QRIS...</span>
              </div>
            )}
          </div>

          {/* NMID Indicator */}
          <div className="mt-3 text-center">
            <span className="text-xs font-mono font-medium text-gray-700">
              NMID: {merchantInfo.nmid}
            </span>
          </div>

          {/* Supported Payment Logos Grid (2 rows x 4 cols, exact match to image.png) */}
          <div className="w-full mt-4 pt-3 border-t border-gray-100 flex flex-col gap-2.5 px-2">
            {/* Row 1: OVO, gopay, DANA, LinkAja! */}
            <div className="grid grid-cols-4 items-center gap-3 text-center">
              {/* OVO */}
              <div className="flex items-center justify-center">
                <span className="font-bold text-[13px] text-[#4C3494] tracking-wider flex items-center gap-0.5">
                  <span className="w-2.5 h-2.5 rounded-full border-[2.5px] border-[#4C3494] inline-block mr-0.5" />
                  OVO
                </span>
              </div>

              {/* gopay */}
              <div className="flex items-center justify-center gap-1">
                <span className="w-3 h-3 rounded-full border-2 border-[#00AED6] flex items-center justify-center">
                  <span className="w-1 h-1 rounded-full bg-[#00AED6]" />
                </span>
                <span className="font-bold text-[13px] text-[#00AED6] lowercase tracking-tight">
                  gopay
                </span>
              </div>

              {/* DANA */}
              <div className="flex items-center justify-center">
                <span className="bg-[#118EEA] text-white px-2 py-0.5 rounded font-black text-[10px] tracking-wide">
                  DANA
                </span>
              </div>

              {/* LinkAja! */}
              <div className="flex items-center justify-center">
                <span className="font-bold text-[11px] text-[#ED1C24] leading-tight text-center font-sans tracking-tight">
                  Link<br /><span className="text-[10px]">Aja!</span>
                </span>
              </div>
            </div>

            {/* Row 2: BCA, mandiri pay, CIMB BANK, BNI */}
            <div className="grid grid-cols-4 items-center gap-3 text-center">
              {/* BCA */}
              <div className="flex items-center justify-center gap-1">
                <span className="w-2.5 h-2.5 bg-[#005EAA] rotate-45 inline-block" />
                <span className="font-extrabold text-[12px] text-[#005EAA] tracking-tighter">
                  BCA
                </span>
              </div>

              {/* mandiri pay */}
              <div className="flex items-center justify-center">
                <span className="text-[11px] font-bold text-[#002D62] tracking-tight">
                  mandırı <span className="text-[#F5A623] font-normal text-[10px]">pay</span>
                </span>
              </div>

              {/* CIMB BANK */}
              <div className="flex items-center justify-center gap-0.5">
                <span className="w-2.5 h-2.5 bg-[#ED1B2F] flex items-center justify-center text-white text-[8px] font-bold">
                  ▶
                </span>
                <span className="font-bold text-[10px] text-[#ED1B2F] tracking-tighter">
                  CIMB BANK
                </span>
              </div>

              {/* BNI */}
              <div className="flex items-center justify-center">
                <span className="font-black italic text-[12px] text-[#005E6A] tracking-tight">
                  B<span className="text-[#F15A24]">N</span>I
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ================= 4. ACCORDION: HOW TO PAY ================= */}
        <div className="w-full border-t border-gray-100 bg-white">
          <button
            type="button"
            onClick={() => setShowHowToPay(!showHowToPay)}
            className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-normal text-gray-700 hover:text-gray-900 transition-colors cursor-pointer"
          >
            <span>How to pay</span>
            <ChevronDown
              className={`w-4 h-4 text-gray-500 transition-transform duration-200 ${
                showHowToPay ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showHowToPay && (
            <div className="px-5 pb-4 pt-1 text-xs text-gray-600 space-y-2 border-t border-gray-50 bg-gray-50/50">
              <ol className="list-decimal list-inside space-y-1 text-[11px] leading-relaxed">
                <li>Buka aplikasi m-Banking atau e-Wallet (BCA, Mandiri, GoPay, OVO, DANA, ShopeePay, dll).</li>
                <li>Pilih menu <b>Scan QR / QRIS</b> pada aplikasi Anda.</li>
                <li>Arahkan kamera ponsel pada kode QRIS di atas.</li>
                <li>Pastikan nama merchant <b>{merchantInfo.merchantName}</b> dan nominal sesuai.</li>
                <li>Konfirmasi pembayaran dan masukkan PIN. Sesi foto otomatis dimulai setelah lunas.</li>
              </ol>
            </div>
          )}
        </div>

        {/* Status Notice (if any) */}
        {statusMessage && (
          <div className="w-full px-4 py-2 bg-blue-50 border-t border-blue-200 text-blue-800 text-xs text-center font-medium animate-fade-in flex items-center justify-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* ================= 5. BOTTOM ACTION: CHECK TRANSACTION ================= */}
        <button
          type="button"
          onClick={handleCheckTransaction}
          disabled={isCheckingStatus}
          className="w-full bg-[#183153] hover:bg-[#122540] active:bg-[#0c192c] text-white py-4 text-xs font-bold tracking-wider uppercase transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-inner"
        >
          {isCheckingStatus ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin text-white" />
              <span>Memeriksa Status...</span>
            </>
          ) : (
            <span>CHECK TRANSACTION</span>
          )}
        </button>

      </div>

      {/* ================= OPERATOR / DEVELOPER / SIMULATOR TOOLBAR ================= */}
      {/* Discreet floating bar for sandbox test, URL copy, and direct bypass */}
      <div className="relative z-10 mt-4 flex flex-wrap items-center justify-center gap-2 max-w-[420px] w-full text-xs">
        {/* Sandbox Mock Quick Pay */}
        {transaction?.provider === 'sandbox' && onSimulatePaid && (
          <button
            type="button"
            onClick={onSimulatePaid}
            className="px-3 py-1.5 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-lg font-semibold text-[11px] flex items-center gap-1 shadow cursor-pointer transition-all active:scale-95"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>⚡ Bayar Instan (Sandbox)</span>
          </button>
        )}

        {/* Midtrans 1-Click Pay Simulation */}
        {transaction?.provider === 'midtrans' && (
          <>
            <button
              type="button"
              onClick={handleAutoSimulateMidtrans}
              disabled={isSimulating}
              className="px-3 py-1.5 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-lg font-semibold text-[11px] flex items-center gap-1 shadow cursor-pointer transition-all active:scale-95"
            >
              {isSimulating ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>⚡ Bayar Instan (Midtrans Test)</span>
            </button>

            <button
              type="button"
              onClick={handleCopySimulatorUrl}
              className="px-3 py-1.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 shadow-sm rounded-lg text-[11px] font-medium flex items-center gap-1 transition-all cursor-pointer"
            >
              {copiedSimulatorUrl ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>URL Tersalin!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-gray-500" />
                  <span>Salin URL Simulator</span>
                </>
              )}
            </button>

            <a
              href="https://simulator.sandbox.midtrans.com/v2/qris/index"
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 shadow-sm rounded-lg text-[11px] flex items-center gap-1 transition-all cursor-pointer"
              title="Buka Website Midtrans Simulator"
            >
              <span>Simulator ↗</span>
            </a>
          </>
        )}
      </div>

    </div>
  );
};
