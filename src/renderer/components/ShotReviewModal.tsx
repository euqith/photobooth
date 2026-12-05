import React, { useState, useEffect, useRef } from 'react';
import { RotateCcw, Check, Sparkles, Clock } from 'lucide-react';
import { SlotBox } from '../../shared/types';

interface ShotReviewModalProps {
  photoPath: string;
  currentPose: number;
  totalPoses: number;
  retakeCount: number;
  activeSlot?: SlotBox;
  onRetake: () => void;
  onAccept: () => void;
}

export const ShotReviewModal: React.FC<ShotReviewModalProps> = ({
  photoPath,
  currentPose,
  totalPoses,
  retakeCount,
  activeSlot,
  onRetake,
  onAccept,
}) => {
  const [autoSeconds, setAutoSeconds] = useState(15);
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

  // Auto accept after 15 seconds (safe against StrictMode double-invoke & re-renders)
  useEffect(() => {
    setAutoSeconds(15);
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
    if (hasTriggeredRef.current) return;
    hasTriggeredRef.current = true;
    onAccept();
  };

  const handleManualRetake = () => {
    if (hasTriggeredRef.current) return;
    hasTriggeredRef.current = true;
    onRetake();
  };

  // Transform local path (Windows "\" or POSIX "/") to /output/sessions/... URL with cache buster
  const photoUrl = (() => {
    if (!photoPath) return '';
    const normalized = photoPath.replace(/\\/g, '/');
    const idx = normalized.lastIndexOf('/sessions/');
    const rel = idx >= 0 ? normalized.slice(idx + '/sessions/'.length) : normalized.replace(/^\/+/, '');
    return `/output/sessions/${rel}?r=${retakeCount}&p=${currentPose}`;
  })();

  return (
    <div className="relative w-full h-full bg-black/90 backdrop-blur-xl flex flex-col items-center justify-between p-8 z-40">
      {/* Header */}
      <div className="flex items-center justify-between w-full max-w-4xl pt-4">
        <div className="flex items-center gap-3">
          <Sparkles className="w-7 h-7 text-pink-400" />
          <h2 className="text-2xl font-display font-extrabold text-white">
            Hasil Pose {currentPose + 1} dari {totalPoses}
          </h2>
        </div>
        <div className="px-5 py-2.5 bg-pink-500/15 border-2 border-pink-500/60 rounded-2xl flex items-center gap-2.5 shadow-lg shadow-pink-500/20">
          <Clock className="w-5 h-5 text-pink-400 animate-pulse" />
          <span className="text-sm font-bold text-gray-200">Lanjut otomatis:</span>
          <span className="text-2xl font-mono font-black text-pink-400">{autoSeconds}s</span>
        </div>
      </div>

      {/* Captured High-Res Photo Preview matching active slot aspect ratio */}
      <div
        style={{
          aspectRatio: `${slotRatio}`,
          maxHeight: '62vh',
          maxWidth: isLandscape ? '75vw' : '48vw',
        }}
        className="rounded-3xl overflow-hidden border-4 border-pink-500/70 shadow-2xl bg-gray-900 flex items-center justify-center relative"
      >
        {photoUrl ? (
          <img src={photoUrl} alt="Review Shot" className="w-full h-full object-cover" />
        ) : (
          <div className="text-gray-500">Memuat foto...</div>
        )}
        <div className="absolute top-3.5 right-3.5 bg-black/80 px-3.5 py-1 rounded-full text-xs font-bold text-pink-400 uppercase tracking-wider border border-pink-500/40 shadow-lg">
          {isLandscape ? 'Landscape' : 'Portrait'}
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="flex items-center gap-6 pb-6 w-full max-w-md">
        {retakeCount === 0 && (
          <button
            onClick={handleManualRetake}
            className="flex-1 py-4 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-white rounded-2xl font-bold text-lg flex items-center justify-center gap-2 active:scale-95 transition-all"
          >
            <RotateCcw className="w-5 h-5 text-yellow-400" />
            <span>Foto Ulang</span>
          </button>
        )}

        <button
          onClick={handleManualAccept}
          className="flex-1 py-4 bg-gradient-to-r from-rose-500 to-pink-600 text-white rounded-2xl font-display font-bold text-xl shadow-xl shadow-pink-500/30 flex items-center justify-center gap-2 active:scale-95 transition-all"
        >
          <Check className="w-6 h-6 stroke-[3]" />
          <span>Suka, Lanjut!</span>
        </button>
      </div>
    </div>
  );
};
