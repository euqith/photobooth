import React, { useState, useEffect, useRef } from 'react';
import { Printer, QrCode, Sparkles, Check, Home, Plus, Minus, Clock, Lock, Delete, X, Loader2 } from 'lucide-react';
import { ColorFilter } from '../../shared/types';

interface ResultShareScreenProps {
  sessionId: string;
  templateId: string;
  activeFilter: ColorFilter;
  printVersion: number;
  onApplyFilter: (filter: ColorFilter) => void;
  onPrint: (copies: number) => void;
  onDone: () => void;
}

export const ResultShareScreen: React.FC<ResultShareScreenProps> = ({
  sessionId,
  templateId,
  activeFilter,
  printVersion,
  onApplyFilter,
  onPrint,
  onDone,
}) => {
  const [copies, setCopies] = useState(1);
  const [isPrinting, setIsPrinting] = useState(false);
  const [printSuccess, setPrintSuccess] = useState(false);
  const [qrCodeDataUri, setQrCodeDataUri] = useState<string | null>(null);
  const [qrUrl, setQrUrl] = useState<string>('');
  const [selectedFilter, setSelectedFilter] = useState<ColorFilter>(activeFilter);
  const [isApplyingFilter, setIsApplyingFilter] = useState(false);
  const [displayedImageUrl, setDisplayedImageUrl] = useState<string>(
    `/output/sessions/${sessionId}/print_4x6_2up.jpg?v=${printVersion}`
  );
  // Timer 2 menit (120 detik) baru berjalan setelah tombol Print ditekan
  const [autoDoneSeconds, setAutoDoneSeconds] = useState<number | null>(null);
  const [adminPin, setAdminPin] = useState<string>('1234');
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  const timerStarted = autoDoneSeconds !== null;

  useEffect(() => {
    if (!timerStarted) return;
    const timer = setInterval(() => {
      setAutoDoneSeconds((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [timerStarted]);

  useEffect(() => {
    if (autoDoneSeconds === 0) {
      onDoneRef.current();
    }
  }, [autoDoneSeconds]);

  // Fetch QR Code data for mobile sharing & current adminPin for multi-copy guard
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

    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => {
        if (data?.settings?.adminPin) {
          setAdminPin(String(data.settings.adminPin));
        }
      })
      .catch(() => {});
  }, [sessionId]);

  const executePrint = () => {
    setIsPrinting(true);
    onPrint(copies);
    // Mulai (atau reset) timer 2 menit (120 detik) setelah tombol Print ditekan
    setAutoDoneSeconds(120);
    setTimeout(() => {
      setIsPrinting(false);
      setPrintSuccess(true);
    }, 2500);
  };

  const handlePrint = () => {
    if (copies > 1) {
      setPinInput('');
      setPinError('');
      setShowPinModal(true);
      return;
    }
    executePrint();
  };

  const handlePinVerify = () => {
    if (pinInput === adminPin) {
      setShowPinModal(false);
      setPinInput('');
      setPinError('');
      executePrint();
    } else {
      setPinError('PIN salah. Masukkan PIN operator yang benar.');
      setPinInput('');
    }
  };

  // Optional physical keyboard support while PIN modal is open
  useEffect(() => {
    if (!showPinModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        setPinError('');
        setPinInput((prev) => (prev.length < 8 ? prev + e.key : prev));
      } else if (e.key === 'Backspace') {
        setPinError('');
        setPinInput((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handlePinVerify();
      } else if (e.key === 'Escape') {
        setShowPinModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPinModal, pinInput, adminPin]);

  const doneTimerFormatted =
    autoDoneSeconds !== null
      ? `${Math.floor(autoDoneSeconds / 60)
          .toString()
          .padStart(2, '0')}:${(autoDoneSeconds % 60).toString().padStart(2, '0')}`
      : null;

  const selectedFilterRef = useRef<ColorFilter>(selectedFilter);
  useEffect(() => {
    selectedFilterRef.current = selectedFilter;
  }, [selectedFilter]);

  // Preload updated collage image whenever server bumps printVersion so preview swaps smoothly with zero flicker
  useEffect(() => {
    const nextUrl = `/output/sessions/${sessionId}/print_4x6_2up.jpg?v=${printVersion}&f=${activeFilter}`;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      setDisplayedImageUrl(nextUrl);
      if (activeFilter === selectedFilterRef.current) {
        setIsApplyingFilter(false);
      }
    };
    img.onerror = () => {
      if (cancelled) return;
      setDisplayedImageUrl(nextUrl);
      setIsApplyingFilter(false);
    };
    img.src = nextUrl;
    return () => {
      cancelled = true;
    };
  }, [sessionId, printVersion, activeFilter]);

  // Safety fallback: clear spinner if server filter state syncs
  useEffect(() => {
    if (!isApplyingFilter) {
      setSelectedFilter(activeFilter);
    }
  }, [activeFilter, isApplyingFilter]);

  const handleSelectFilter = (filterId: ColorFilter) => {
    if (filterId === selectedFilter && !isApplyingFilter) return;
    setSelectedFilter(filterId);
    setIsApplyingFilter(true);
    onApplyFilter(filterId);
  };

  const filters: { id: ColorFilter; label: string }[] = [
    { id: 'original', label: 'Original' },
    { id: 'bw', label: 'B & W' },
    { id: 'vintage', label: 'Vintage' },
    { id: 'bright', label: 'Bright' },
  ];

  return (
    <div className="relative w-full h-full bg-gray-950 flex flex-col p-8 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between pb-6 border-b border-gray-800">
        <div className="flex items-center gap-3">
          <Sparkles className="w-8 h-8 text-pink-500" />
          <h1 className="text-3xl font-display font-extrabold text-white">
            Hasil Foto Kamu Siap!
          </h1>
        </div>
        <div className="flex items-center gap-4">
          {doneTimerFormatted !== null && (
            <div className="px-5 py-2.5 bg-emerald-500/15 border-2 border-emerald-500/60 rounded-2xl flex items-center gap-2.5 shadow-lg shadow-emerald-500/15">
              <Clock className="w-5 h-5 text-emerald-400 animate-pulse" />
              <span className="text-sm font-bold text-gray-200">Kembali ke awal:</span>
              <span className="text-2xl font-mono font-black text-emerald-400 tracking-wider">
                {doneTimerFormatted}
              </span>
            </div>
          )}
          <button
            onClick={onDone}
            className="flex items-center gap-2 px-6 py-3 bg-gray-800 hover:bg-gray-700 text-white rounded-2xl font-semibold transition-all active:scale-95"
          >
            <Home className="w-5 h-5 text-pink-400" />
            <span>Selesai</span>
          </button>
        </div>
      </div>

      {/* Main Content Split: Left Image Preview, Right Print & QR Panel */}
      <div className="flex-1 grid grid-cols-12 gap-8 py-6 overflow-hidden">
        {/* Left: Collage Image Preview (7 cols) */}
        <div className="col-span-7 bg-gray-900 border border-gray-800 rounded-3xl p-6 flex flex-col items-center justify-between shadow-2xl">
          <div className="relative w-full flex justify-center items-center flex-1 max-h-[62vh]">
            <img
              src={displayedImageUrl}
              alt="Final Collage"
              className={`h-full max-w-full object-contain rounded-2xl shadow-2xl border-2 border-gray-700 transition-opacity duration-150 ${
                isApplyingFilter ? 'opacity-80' : 'opacity-100'
              }`}
            />
            {isApplyingFilter && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="px-4 py-2 rounded-full bg-black/80 border border-pink-500/50 text-white text-xs font-bold flex items-center gap-2 shadow-xl backdrop-blur-md">
                  <Loader2 className="w-4 h-4 text-pink-400 animate-spin" />
                  <span>Menerapkan filter...</span>
                </div>
              </div>
            )}
          </div>

          {/* Color Filter Selector Bar */}
          <div className="flex items-center gap-3 pt-4">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400 mr-2">Filter:</span>
            {filters.map((f) => {
              const isSelected = selectedFilter === f.id;
              return (
                <button
                  key={f.id}
                  onClick={() => handleSelectFilter(f.id)}
                  className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-95 cursor-pointer flex items-center gap-2 ${
                    isSelected
                      ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-lg shadow-pink-500/25'
                      : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                  }`}
                >
                  {isSelected && isApplyingFilter && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>{f.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Print & QR Digital Download (5 cols) */}
        <div className="col-span-5 flex flex-col gap-6 justify-between">
          {/* Silent Print Card */}
          <div className="bg-gray-900 border border-gray-800 rounded-3xl p-6 flex flex-col justify-between shadow-2xl">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <Printer className="w-6 h-6 text-pink-400" />
                <h2 className="text-xl font-bold text-white">Cetak Foto Fisik</h2>
              </div>
              <p className="text-gray-400 text-sm">
                Cetak foto strip instan tanpa antri (1 lembar = 2 strip potong).
              </p>
            </div>

            {/* Copies Counter */}
            <div className="bg-gray-800/80 px-4 py-3 rounded-2xl my-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-gray-300">Jumlah Cetak</span>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setCopies((prev) => Math.max(1, prev - 1))}
                    className="w-9 h-9 rounded-xl bg-gray-700 hover:bg-gray-600 flex items-center justify-center text-white active:scale-95"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="text-lg font-bold font-mono text-white px-2">{copies}</span>
                  <button
                    onClick={() => setCopies((prev) => Math.min(2, prev + 1))}
                    className="w-9 h-9 rounded-xl bg-gray-700 hover:bg-gray-600 flex items-center justify-center text-white active:scale-95"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {copies > 1 && (
                <div className="mt-2 flex items-center gap-1.5 text-xs text-amber-400 font-medium">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>Cetak lebih dari 1 lembar memerlukan PIN operator</span>
                </div>
              )}
            </div>

            {/* Print Trigger Button */}
            <button
              onClick={handlePrint}
              disabled={isPrinting || printSuccess}
              className={`w-full py-4 rounded-2xl font-display font-bold text-xl text-white shadow-xl flex items-center justify-center gap-3 transition-all ${
                printSuccess
                  ? 'bg-green-600 text-white'
                  : 'bg-gradient-to-r from-rose-500 to-pink-600 shadow-pink-500/25 active:scale-95'
              }`}
            >
              {printSuccess ? (
                <>
                  <Check className="w-6 h-6 stroke-[3]" />
                  <span>Sedang Dicetak!</span>
                </>
              ) : isPrinting ? (
                <span>Mengirim ke Printer...</span>
              ) : (
                <>
                  <Printer className="w-6 h-6" />
                  <span>Cetak {copies} Lembar</span>
                </>
              )}
            </button>
          </div>

          {/* QR Code Digital Download Card */}
          <div className="bg-gray-900 border border-gray-800 rounded-3xl p-6 flex flex-col items-center justify-center text-center shadow-2xl flex-1">
            <div className="flex items-center gap-2 mb-2 text-pink-400">
              <QrCode className="w-5 h-5" />
              <span className="text-xs font-bold uppercase tracking-wider">Unduh Digital</span>
            </div>
            <h3 className="text-lg font-bold text-white mb-3">Scan QR di Ponselmu</h3>

            {qrCodeDataUri ? (
              <div className="p-3 bg-white rounded-2xl shadow-2xl border border-gray-700">
                <img src={qrCodeDataUri} alt="QR Code" className="w-40 h-40 object-contain" />
              </div>
            ) : (
              <div className="w-40 h-40 bg-gray-800 rounded-2xl animate-pulse flex items-center justify-center text-xs text-gray-500">
                Membuat QR...
              </div>
            )}
            <p className="text-xs text-gray-400 mt-3 font-mono truncate max-w-xs">{qrUrl}</p>
          </div>
        </div>
      </div>
      {/* PIN Modal for printing > 1 copy */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="w-full max-w-sm bg-gray-900 border border-gray-700 rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-pink-500/15 border border-pink-500/40 flex items-center justify-center">
                  <Lock className="w-5 h-5 text-pink-400" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">PIN Operator</h3>
                  <p className="text-xs text-gray-400">Untuk cetak {copies} lembar</p>
                </div>
              </div>
              <button
                onClick={() => setShowPinModal(false)}
                className="w-9 h-9 rounded-xl bg-gray-800 hover:bg-gray-700 flex items-center justify-center text-gray-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Masked PIN display */}
            <div className="my-4 bg-gray-950 border border-gray-800 rounded-2xl py-3.5 px-4 flex items-center justify-center gap-3 min-h-[56px]">
              {pinInput.length === 0 ? (
                <span className="text-sm text-gray-500">Masukkan PIN...</span>
              ) : (
                Array.from({ length: pinInput.length }).map((_, i) => (
                  <span key={i} className="w-3.5 h-3.5 rounded-full bg-pink-400 shadow-sm shadow-pink-500/50" />
                ))
              )}
            </div>

            {pinError && (
              <p className="text-center text-xs font-semibold text-rose-400 mb-3">{pinError}</p>
            )}

            {/* Touch-friendly numeric keypad */}
            <div className="grid grid-cols-3 gap-2.5 mb-4">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => {
                    setPinError('');
                    setPinInput((prev) => (prev.length < 8 ? prev + digit : prev));
                  }}
                  className="py-3.5 rounded-2xl bg-gray-800 hover:bg-gray-700 active:scale-95 text-xl font-bold text-white transition-all"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setPinError('');
                  setPinInput('');
                }}
                className="py-3.5 rounded-2xl bg-gray-800/70 hover:bg-gray-700 active:scale-95 text-sm font-bold text-gray-300 transition-all"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => {
                  setPinError('');
                  setPinInput((prev) => (prev.length < 8 ? prev + '0' : prev));
                }}
                className="py-3.5 rounded-2xl bg-gray-800 hover:bg-gray-700 active:scale-95 text-xl font-bold text-white transition-all"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => {
                  setPinError('');
                  setPinInput((prev) => prev.slice(0, -1));
                }}
                className="py-3.5 rounded-2xl bg-gray-800/70 hover:bg-gray-700 active:scale-95 flex items-center justify-center text-gray-300 transition-all"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="py-3 rounded-2xl bg-gray-800 hover:bg-gray-700 text-sm font-bold text-gray-300 active:scale-95 transition-all"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handlePinVerify}
                disabled={pinInput.length === 0}
                className="py-3 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-600 disabled:opacity-40 text-sm font-bold text-white shadow-lg shadow-pink-500/25 active:scale-95 transition-all"
              >
                Konfirmasi & Cetak
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
