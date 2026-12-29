import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Camera, Sparkles, RefreshCw, AlertTriangle } from 'lucide-react';
import { PhotoboothState, SlotBox } from '../../shared/types';

interface LiveViewScreenProps {
  currentPose: number;
  totalPoses: number;
  countdown: number;
  isFlashing: boolean;
  state: PhotoboothState;
  activeSlot?: SlotBox;
  onStartCountdown: () => void;
}

const CAPTURE_CARD_REGEX =
  /usb\s*video|capture|hdmi|cam\s*link|elgato|avermedia|blackmagic|magewell|uvc|video\s*grabber|mirabox|ezcap/i;
const INTEGRATED_CAMERA_REGEX =
  /integrated|built-?in|facetime|hd\s*user\s*facing|ir\s*camera|virtual|obs|snap/i;

function pickPreferredVideoDevice(devices: MediaDeviceInfo[]): MediaDeviceInfo | null {
  const videoInputs = devices.filter((d) => d.kind === 'videoinput');
  if (videoInputs.length === 0) return null;

  // 1. Prioritize HDMI Capture Card keywords
  const captureCard = videoInputs.find((d) => CAPTURE_CARD_REGEX.test(d.label));
  if (captureCard) return captureCard;

  // 2. Fallback to first external / non-integrated camera
  const externalCam = videoInputs.find(
    (d) => d.label && !INTEGRATED_CAMERA_REGEX.test(d.label)
  );
  if (externalCam) return externalCam;

  // 3. Final fallback to first available video input
  return videoInputs[0];
}

export const LiveViewScreen: React.FC<LiveViewScreenProps> = ({
  currentPose,
  totalPoses,
  countdown,
  isFlashing,
  state,
  activeSlot,
  onStartCountdown,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);
  const isStartingRef = useRef(false);

  const [hasReceivedFrame, setHasReceivedFrame] = useState(false);
  const [activeDeviceLabel, setActiveDeviceLabel] = useState<string>('');
  const [streamError, setStreamError] = useState<string | null>(null);

  // Calculate slot aspect ratio (default to landscape 1.37 if not provided)
  const slotRatio = activeSlot && activeSlot.height > 0
    ? activeSlot.width / activeSlot.height
    : 1.37;
  const isLandscape = slotRatio > 1.05;
  const isSquare = slotRatio >= 0.95 && slotRatio <= 1.05;

  const stopCurrentStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.onended = null;
        track.onmute = null;
        track.stop();
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const scheduleRetry = useCallback(
    (delayMs: number, startFn: () => void) => {
      if (!isMountedRef.current) return;
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
      }
      retryTimerRef.current = window.setTimeout(() => {
        retryTimerRef.current = null;
        if (isMountedRef.current) {
          startFn();
        }
      }, delayMs);
    },
    []
  );

  const startCaptureCardStream = useCallback(async () => {
    if (!isMountedRef.current || isStartingRef.current) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setStreamError('Perangkat media WebRTC tidak tersedia di browser ini.');
      return;
    }

    isStartingRef.current = true;
    setStreamError(null);

    try {
      stopCurrentStream();

      // Enumerate devices first; if labels are hidden prior to first grant, acquire a quick bootstrap stream
      let devices = await navigator.mediaDevices.enumerateDevices();
      let videoInputs = devices.filter((d) => d.kind === 'videoinput');
      const labelsMissing = videoInputs.length > 0 && videoInputs.every((d) => !d.label);

      if (labelsMissing) {
        const bootstrap = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        bootstrap.getTracks().forEach((t) => t.stop());
        devices = await navigator.mediaDevices.enumerateDevices();
        videoInputs = devices.filter((d) => d.kind === 'videoinput');
      }

      const preferred = pickPreferredVideoDevice(devices);
      let stream: MediaStream;

      if (preferred?.deviceId) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              deviceId: { exact: preferred.deviceId },
              width: { ideal: 1920 },
              height: { ideal: 1080 },
              frameRate: { ideal: 30 },
            },
            audio: false,
          });
        } catch {
          // Relax exact deviceId / frameRate if the capture card driver rejects strict constraints
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              deviceId: { ideal: preferred.deviceId },
              width: { ideal: 1920 },
              height: { ideal: 1080 },
            },
            audio: false,
          });
        }
      } else {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        });
      }

      if (!isMountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        setActiveDeviceLabel(videoTrack.label || preferred?.label || 'HDMI Capture Card');

        // Auto-recover if HDMI signal briefly drops/flickers right after Canon shutter fires
        videoTrack.onended = () => {
          if (!isMountedRef.current) return;
          setHasReceivedFrame(false);
          scheduleRetry(900, () => {
            void startCaptureCardStream();
          });
        };

        videoTrack.onmute = () => {
          if (!isMountedRef.current) return;
          scheduleRetry(1500, () => {
            const track = streamRef.current?.getVideoTracks()[0];
            if (!track || track.readyState !== 'live' || track.muted) {
              void startCaptureCardStream();
            }
          });
        };
      }

      const videoEl = videoRef.current;
      if (videoEl) {
        videoEl.srcObject = stream;
        await videoEl.play().catch(() => {});
      }
    } catch (err: any) {
      if (!isMountedRef.current) return;
      console.error('[LiveViewScreen] HDMI capture stream error:', err);
      setHasReceivedFrame(false);
      setStreamError(
        err?.message || 'Tidak dapat membuka HDMI Capture Card. Mencoba menghubungkan ulang...'
      );
      scheduleRetry(1500, () => {
        void startCaptureCardStream();
      });
    } finally {
      isStartingRef.current = false;
    }
  }, [scheduleRetry, stopCurrentStream]);

  // Mount / unmount capture card stream + watch for USB/HDMI hot-plug events
  useEffect(() => {
    isMountedRef.current = true;
    void startCaptureCardStream();

    const handleDeviceChange = () => {
      const track = streamRef.current?.getVideoTracks()[0];
      if (!track || track.readyState !== 'live') {
        scheduleRetry(600, () => {
          void startCaptureCardStream();
        });
      }
    };

    navigator.mediaDevices?.addEventListener?.('devicechange', handleDeviceChange);

    return () => {
      isMountedRef.current = false;
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      navigator.mediaDevices?.removeEventListener?.('devicechange', handleDeviceChange);
      stopCurrentStream();
    };
  }, [scheduleRetry, startCaptureCardStream, stopCurrentStream]);

  // Recover automatically if returning to LIVEVIEW_PREP after a shot and HDMI track dropped during shutter release
  useEffect(() => {
    if (state !== 'LIVEVIEW_PREP') return;
    const track = streamRef.current?.getVideoTracks()[0];
    const videoEl = videoRef.current;
    if (!track || track.readyState !== 'live' || track.muted) {
      void startCaptureCardStream();
    } else if (videoEl && videoEl.paused) {
      void videoEl.play().catch(() => {});
    }
  }, [state, currentPose, startCaptureCardStream]);

  // Play audio beep cue on countdown tick
  useEffect(() => {
    if (countdown > 0 && countdown <= 3) {
      try {
        const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.frequency.value = countdown === 1 ? 880 : 440; // High beep on 1
        gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.15);
      } catch {
        // ignore audio error
      }
    }
  }, [countdown]);

  return (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-hidden select-none p-4 sm:p-8"
      style={{
        background:
          'radial-gradient(ellipse at center, #18181f 0%, #09090d 65%, #030305 100%)',
      }}
    >
      {/* Clean HD 3:2 Live View stage powered by 1080p HDMI Capture Card */}
      <div className="relative aspect-[3/2] max-h-[88vh] max-w-[92vw] w-full flex items-center justify-center overflow-hidden rounded-3xl border border-white/15 bg-black shadow-[0_24px_80px_rgba(0,0,0,0.85)] ring-1 ring-pink-500/20">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onLoadedData={() => {
            setHasReceivedFrame(true);
            setStreamError(null);
          }}
          onPlaying={() => {
            setHasReceivedFrame(true);
            setStreamError(null);
          }}
          onStalled={() => {
            scheduleRetry(1200, () => {
              const videoEl = videoRef.current;
              if (!videoEl || videoEl.readyState < 2) {
                void startCaptureCardStream();
              }
            });
          }}
          className="w-full h-full object-cover"
        />

        {/* Dynamic Camera Slot Framing Guide Overlay matching exact mathematical crop of the slot */}
        <div
          style={{
            width: slotRatio <= 1.5 ? `${(slotRatio / 1.5) * 100}%` : '100%',
            height: slotRatio > 1.5 ? `${(1.5 / slotRatio) * 100}%` : '100%',
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.35)', // Dim only the slight cropped-out borders
          }}
          className="absolute inset-auto z-20 border-3 border-dashed border-pink-400 rounded-2xl pointer-events-none transition-all duration-300 flex items-center justify-center"
        >
          {/* Corner Markers */}
          <div className="absolute -top-1 -left-1 w-6 h-6 border-t-3 border-l-3 border-pink-500 rounded-tl-xl shadow-md" />
          <div className="absolute -top-1 -right-1 w-6 h-6 border-t-3 border-r-3 border-pink-500 rounded-tr-xl shadow-md" />
          <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-3 border-l-3 border-pink-500 rounded-bl-xl shadow-md" />
          <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-3 border-r-3 border-pink-500 rounded-br-xl shadow-md" />

          {/* Top Label Badge */}
          <div className="absolute top-3 left-1/2 transform -translate-x-1/2 bg-black/90 px-4 py-1 rounded-full text-xs font-black text-pink-400 uppercase tracking-widest border border-pink-500/60 shadow-xl flex items-center gap-1.5 whitespace-nowrap">
            <Sparkles className="w-3.5 h-3.5 text-pink-400" />
            <span>Area Foto Kolase ({isLandscape ? 'Landscape' : isSquare ? 'Persegi' : 'Portrait'})</span>
          </div>
        </div>
      </div>

      {/* HDMI Capture Card Initializing / Reconnecting Loader */}
      {!hasReceivedFrame && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-950/85 backdrop-blur-sm z-20 px-6 text-center">
          {streamError ? (
            <>
              <AlertTriangle className="w-11 h-11 text-amber-400 mb-3" />
              <p className="text-white font-bold text-base mb-1">Sinyal HDMI Live View Terputus</p>
              <p className="text-gray-400 text-xs max-w-md mb-4">{streamError}</p>
              <button
                type="button"
                onClick={() => void startCaptureCardStream()}
                className="px-5 py-2.5 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer active:scale-95 transition-all"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Hubungkan Ulang HDMI</span>
              </button>
            </>
          ) : (
            <>
              <div className="w-12 h-12 rounded-full border-4 border-pink-500 border-t-transparent animate-spin mb-4" />
              <p className="text-gray-300 font-semibold text-sm">
                Menghubungkan HDMI Capture Card 1080p...
              </p>
              {activeDeviceLabel && (
                <p className="text-gray-500 text-xs mt-1">{activeDeviceLabel}</p>
              )}
            </>
          )}
        </div>
      )}

      {/* Interactive "AMBIL FOTO" Button during LIVEVIEW_PREP */}
      {state === 'LIVEVIEW_PREP' && countdown === 0 && (
        <div className="absolute bottom-10 inset-x-0 flex flex-col items-center justify-center z-30 pointer-events-auto animate-fade-in">
          <button
            onClick={onStartCountdown}
            className="px-12 py-5 bg-gradient-to-r from-rose-500 via-pink-500 to-rose-600 hover:from-rose-600 hover:to-pink-700 text-white rounded-full font-display font-black text-2xl shadow-[0_0_50px_rgba(244,63,94,0.7)] flex items-center gap-4 active:scale-95 transition-all cursor-pointer border-3 border-white/50 animate-bounce"
          >
            <Camera className="w-8 h-8" />
            <span>AMBIL FOTO</span>
          </button>
          <span className="text-white text-sm font-bold mt-3 bg-black/80 px-6 py-1.5 rounded-full backdrop-blur-md border border-white/20 shadow-lg">
            Atur posisimu di dalam kotak, lalu sentuh tombol untuk mulai!
          </span>
        </div>
      )}

      {/* Top Header: Pose Counter Badge */}
      <div className="absolute top-8 left-8 flex items-center gap-3 bg-black/80 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/10 shadow-2xl z-20">
        <div className="w-3.5 h-3.5 rounded-full bg-rose-500 animate-ping" />
        <Camera className="w-6 h-6 text-pink-400" />
        <span className="text-xl font-display font-extrabold text-white">
          Pose {currentPose + 1} <span className="text-gray-400">/ {totalPoses}</span>
        </span>
      </div>

      {/* Giant Animated Countdown Number */}
      {countdown > 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
          <div
            key={countdown}
            className="w-48 h-48 rounded-full bg-black/70 backdrop-blur-xl border-4 border-pink-500 flex items-center justify-center shadow-2xl animate-ping"
            style={{ animationDuration: '0.9s' }}
          >
            <span className="text-8xl font-display font-black text-white drop-shadow-2xl">
              {countdown}
            </span>
          </div>
        </div>
      )}

      {/* White Screen Flash Transition on Shutter Release */}
      {isFlashing && (
        <div className="absolute inset-0 bg-white z-50 flash-screen pointer-events-none" />
      )}
    </div>
  );
};
