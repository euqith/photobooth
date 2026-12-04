import React, { useState, useEffect, useRef } from 'react';
import { TemplateMetadata } from '../../shared/types';
import { Check, Camera, Sparkles, Clock } from 'lucide-react';

interface TemplateSelectorProps {
  templates: TemplateMetadata[];
  selectedId: string;
  onSelect: (id: string) => void;
  onReady: () => void;
  onCancel: () => void;
}

export const TemplateSelectorScreen: React.FC<TemplateSelectorProps> = ({
  templates,
  selectedId,
  onSelect,
  onReady,
  onCancel,
}) => {
  const [filterPose, setFilterPose] = useState<number | 'all'>('all');
  const [timeoutSeconds, setTimeoutSeconds] = useState(120);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});
  const onCancelRef = useRef(onCancel);

  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  // Auto return to idle if inactive for 2 minutes (120 seconds)
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeoutSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          onCancelRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const templateTimerFormatted = `${Math.floor(timeoutSeconds / 60)
    .toString()
    .padStart(2, '0')}:${(timeoutSeconds % 60).toString().padStart(2, '0')}`;

  const availablePoseCounts = Array.from(new Set(templates.map((t) => t.poseCount))).sort((a, b) => a - b);

  const filteredTemplates = templates.filter((t) => {
    if (filterPose === 'all') return true;
    return t.poseCount === filterPose;
  });

  const selectedTemplate = templates.find((t) => t.id === selectedId) || templates[0];

  return (
    <div className="relative w-full h-full bg-gray-950 flex flex-col p-8 overflow-hidden">
      {/* Top Header */}
      <div className="flex items-center justify-between pb-6 border-b border-gray-800">
        <div>
          <h1 className="text-3xl font-display font-extrabold text-white flex items-center gap-3">
            <Sparkles className="w-8 h-8 text-pink-500" />
            Pilih Desain Kolase Foto
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            Sentuh desain yang kamu suka, lalu tekan tombol Lanjut di bawah.
          </p>
        </div>

        {/* Filter Tabs & Auto Timeout Badge */}
        <div className="flex items-center gap-3">
          <div className="flex bg-gray-900 p-1.5 rounded-2xl border border-gray-800">
            {(['all', ...availablePoseCounts] as const).map((count) => (
              <button
                key={count}
                onClick={() => setFilterPose(count)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                  filterPose === count
                    ? 'bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-lg'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {count === 'all' ? `Semua (${templates.length})` : `${count} Pose`}
              </button>
            ))}
          </div>

          <div className="px-5 py-2.5 bg-rose-500/15 border-2 border-rose-500/60 rounded-2xl flex items-center gap-2.5 shadow-lg shadow-rose-500/15">
            <Clock className="w-5 h-5 text-rose-400 animate-pulse" />
            <span className="text-sm font-bold text-gray-200">Sisa Waktu:</span>
            <span className="text-2xl font-mono font-black text-rose-400 tracking-wider">
              {templateTimerFormatted}
            </span>
          </div>
        </div>
      </div>

      {/* Main Grid & Preview Split */}
      <div className="flex-1 grid grid-cols-12 gap-8 py-6 overflow-hidden">
        {/* Template Catalog Grid (Left 8 cols) */}
        <div className="col-span-8 overflow-y-auto pr-2 grid grid-cols-4 gap-4 scrollbar-thin scrollbar-thumb-gray-800">
          {filteredTemplates.length === 0 ? (
            <div className="col-span-4 flex flex-col items-center justify-center rounded-3xl border border-dashed border-gray-800 bg-gray-900/60 p-12 text-center">
              <Sparkles className="w-10 h-10 text-pink-400 mb-3 opacity-80" />
              <p className="text-lg font-bold text-white">Belum ada template strip tersedia</p>
              <p className="text-sm text-gray-400 mt-1">
                Silakan upload atau aktifkan template di menu Admin (tap 5x pojok kiri atas).
              </p>
            </div>
          ) : (
          filteredTemplates.map((t) => {
            const isSelected = t.id === selectedId;
            const isBroken = !!brokenIds[t.id];
            return (
              <div
                key={t.id}
                onClick={() => onSelect(t.id)}
                className={`relative group rounded-2xl overflow-hidden border-2 cursor-pointer transition-all duration-200 transform active:scale-95 ${
                  isSelected
                    ? 'border-pink-500 shadow-2xl shadow-pink-500/30 scale-[1.02]'
                    : 'border-gray-800 hover:border-gray-700 bg-gray-900'
                }`}
              >
                {/* Thumbnail Image */}
                <div className="aspect-[2/3] w-full bg-gray-900 flex items-center justify-center overflow-hidden">
                  {isBroken ? (
                    <div className="flex flex-col items-center justify-center text-gray-500 p-4 text-center">
                      <Camera className="w-8 h-8 mb-2 opacity-60" />
                      <span className="text-[11px] font-semibold">Preview tidak tersedia</span>
                    </div>
                  ) : (
                    <img
                      src={t.processedImagePath || `/templates/${t.id}.png`}
                      alt={t.title}
                      onError={() => setBrokenIds((prev) => ({ ...prev, [t.id]: true }))}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                  )}
                </div>

                {/* Pose & Strip Badge */}
                <div className="absolute top-2 right-2 px-2.5 py-1 bg-black/80 backdrop-blur-md rounded-lg text-xs font-bold text-pink-400 border border-pink-500/30">
                  {t.stripCount === 1 ? '1 Strip' : '2 Strip'} • {t.poseCount} Pose
                </div>

                {/* Selected Checkmark Indicator */}
                {isSelected && (
                  <div className="absolute top-2 left-2 w-7 h-7 bg-pink-500 rounded-full flex items-center justify-center shadow-lg">
                    <Check className="w-4 h-4 text-white stroke-[3]" />
                  </div>
                )}

                {/* Bottom Label */}
                <div className="p-2.5 bg-gray-900/95 flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-200 truncate">
                    {t.title || `Template #${t.id}`}
                  </span>
                </div>
              </div>
            );
          })
          )}
        </div>

        {/* Selected Preview & Action Card (Right 4 cols) */}
        <div className="col-span-4 bg-gray-900 border border-gray-800 rounded-3xl p-6 flex flex-col justify-between shadow-2xl">
          <div className="flex flex-col items-center">
            <span className="text-xs font-bold uppercase tracking-wider text-pink-400 mb-2">
              Preview Terpilih
            </span>
            <h2 className="text-xl font-bold text-white mb-4">
              {selectedTemplate?.title || `Template #${selectedTemplate?.id}`}
            </h2>

            {/* Large Preview */}
            <div className="w-56 aspect-[2/3] rounded-2xl overflow-hidden border-2 border-pink-500/40 shadow-2xl bg-black">
              {selectedTemplate && (
                <img
                  src={selectedTemplate.processedImagePath || `/templates/${selectedTemplate.id}.png`}
                  alt="Preview"
                  className="w-full h-full object-contain"
                />
              )}
            </div>

            {/* Info Badges */}
            <div className="flex gap-4 mt-6">
              <div className="flex items-center gap-2 px-4 py-2 bg-gray-800 rounded-xl text-sm font-semibold text-gray-300">
                <Camera className="w-4 h-4 text-pink-400" />
                <span>{selectedTemplate?.poseCount} Kali Foto</span>
              </div>
              <div className="px-4 py-2 bg-gray-800 rounded-xl text-sm font-semibold text-gray-300">
                {selectedTemplate?.stripCount === 1 ? '1 Lembar Strip 4x6"' : '2 Lembar Strip 2x6"'}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-3 pt-6 border-t border-gray-800">
            <button
              onClick={onReady}
              className="w-full py-4 bg-gradient-to-r from-rose-500 to-pink-600 rounded-2xl text-xl font-display font-extrabold text-white shadow-xl shadow-pink-500/25 active:scale-95 transition-all flex items-center justify-center gap-3"
            >
              <span>SIAP FOTO</span>
              <span className="text-pink-200">➔</span>
            </button>

            <button
              onClick={onCancel}
              className="w-full py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-2xl text-sm font-semibold transition-all"
            >
              Kembali ke Depan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
