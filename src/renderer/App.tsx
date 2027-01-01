import React, { useState, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  PhotoboothState,
  PhotoSession,
  TemplateMetadata,
  ColorFilter,
  UserAccount,
} from '../shared/types';
import { AttractScreen } from './components/AttractScreen';
import { TemplateSelectorScreen } from './components/TemplateSelectorScreen';
import { PaymentQrisScreen } from './components/PaymentQrisScreen';
import { LiveViewScreen } from './components/LiveViewScreen';
import { ShotReviewModal } from './components/ShotReviewModal';
import { ProcessingScreen } from './components/ProcessingScreen';
import { ResultShareScreen } from './components/ResultShareScreen';
import { AdminDashboard } from './components/AdminDashboard';
import { LoadingScreen } from './components/LoadingScreen';
import { LandingPage } from './components/LandingPage';
import { AuthScreen } from './components/AuthScreen';
import { LicenseGuardOverlay } from './components/LicenseGuardOverlay';

type PortalView = 'kiosk' | 'landing' | 'auth' | 'admin';

export const App: React.FC = () => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [state, setState] = useState<PhotoboothState>('IDLE');
  const [session, setSession] = useState<PhotoSession | null>(null);
  const [countdown, setCountdown] = useState<number>(0);
  const [templates, setTemplates] = useState<TemplateMetadata[]>([]);
  const [isFlashing, setIsFlashing] = useState<boolean>(false);
  const [showAdmin, setShowAdmin] = useState<boolean>(false);
  const [adminTapCount, setAdminTapCount] = useState<number>(0);
  const [isStartingSession, setIsStartingSession] = useState<boolean>(false);
  const [voucherFeedback, setVoucherFeedback] = useState<{ success: boolean; message: string } | null>(null);
  const [loadingInfo, setLoadingInfo] = useState<{ active: boolean; message?: string; subMessage?: string }>({
    active: false,
  });

  // Phase 3 & 4: SaaS Auth, Landing & License Guard state
  const [authToken, setAuthToken] = useState<string | null>(() =>
    typeof window !== 'undefined' ? localStorage.getItem('photoez_token') : null
  );
  const [currentUser, setCurrentUser] = useState<Omit<UserAccount, 'passwordHash'> | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [licenseStatus, setLicenseStatus] = useState<{
    allowed: boolean;
    reason?: string;
    machineFingerprint: string;
  }>({ allowed: true, machineFingerprint: '' });

  const isCloudBuild = import.meta.env.VITE_APP_MODE === 'cloud';

  const initialView = (): PortalView => {
    if (typeof window === 'undefined') return isCloudBuild ? 'landing' : 'kiosk';
    const p = window.location.pathname;
    const s = window.location.search;
    const hasToken = !!localStorage.getItem('photoez_token');
    if (p.startsWith('/admin') || s.includes('admin=true') || window.location.hash.includes('admin')) {
      return hasToken ? 'admin' : 'auth';
    }
    if (p.startsWith('/landing') || s.includes('landing=true')) return 'landing';
    if (p.startsWith('/login') || p.startsWith('/register')) {
      return hasToken ? 'admin' : 'auth';
    }
    if (p.startsWith('/kiosk') || s.includes('kiosk=true')) return 'kiosk';
    return isCloudBuild ? 'landing' : 'kiosk';
  };

  const [portalView, setPortalView] = useState<PortalView>(initialView);

  const navigatePortal = (view: PortalView, mode?: 'login' | 'register') => {
    if (mode) setAuthMode(mode);
    setPortalView(view);
    if (typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
      let targetPath = '/';
      if (view === 'admin') targetPath = '/admin';
      else if (view === 'auth') targetPath = (mode || authMode) === 'register' ? '/register' : '/login';
      else if (view === 'landing') targetPath = isCloudBuild ? '/' : '/landing';
      else if (view === 'kiosk') targetPath = isCloudBuild ? '/kiosk' : '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
    }
  };

  useEffect(() => {
    const onPopState = () => setPortalView(initialView());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const serverBase =
    typeof window !== 'undefined' && window.location.port === '5173' ? 'http://localhost:4000' : '';

  // Verify existing JWT token & local kiosk license status on mount
  const fetchLicenseGuard = async () => {
    try {
      const res = await fetch(`${serverBase}/api/v1/license/local`);
      const data = await res.json();
      if (data.success) {
        setLicenseStatus({
          allowed: data.allowed,
          reason: data.reason,
          machineFingerprint: data.machineFingerprint || '',
        });
      }
    } catch {
      // ignore network error
    }
  };

  useEffect(() => {
    fetchLicenseGuard();
    if (authToken) {
      fetch(`${serverBase}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${authToken}` },
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.success && data.user) {
            setCurrentUser(data.user);
          } else {
            localStorage.removeItem('photoez_token');
            setAuthToken(null);
            setCurrentUser(null);
            if (portalView === 'admin') {
              navigatePortal('auth', 'login');
            }
          }
        })
        .catch(() => {});
    }
  }, [authToken]);

  const handleLogout = async () => {
    try {
      await fetch(`${serverBase}/api/v1/auth/logout`, { method: 'POST' });
    } catch {
      // ignore
    }
    localStorage.removeItem('photoez_token');
    setAuthToken(null);
    setCurrentUser(null);
    setShowAdmin(false);
    navigatePortal('landing');
  };

  // Initialize Socket.io connection
  useEffect(() => {
    // If running in Vite dev server (port 5173), point to backend at 4000
    const serverUrl = window.location.port === '5173' ? 'http://localhost:4000' : window.location.origin;
    const s = io(serverUrl);
    setSocket(s);

    s.on('connect', () => {
      console.log('Connected to Photobooth Backend Socket');
    });

    s.on('session:state', (data: { session: PhotoSession | null; state: PhotoboothState; countdown: number }) => {
      setSession(data.session);
      setState(data.state);
      setCountdown(data.countdown || 0);
      setIsStartingSession(false);
      setLoadingInfo({ active: false });
    });

    s.on('payment:voucherResult', (res: { success: boolean; message: string }) => {
      setVoucherFeedback(res);
      setTimeout(() => setVoucherFeedback(null), 5000);
    });

    s.on('session:loading', (info: { active: boolean; message?: string; subMessage?: string }) => {
      setLoadingInfo(info);
      if (!info.active) {
        setIsStartingSession(false);
      }
    });

    s.on('session:countdown_tick', (data: { count: number }) => {
      setCountdown(data.count);
    });

    s.on('session:flash', () => {
      setIsFlashing(true);
      setTimeout(() => setIsFlashing(false), 500);
    });

    s.on('camera:frame', async (frameBuffer: ArrayBuffer) => {
      window.dispatchEvent(new CustomEvent('camera:frame_received'));
      const canvas = document.getElementById('liveview-canvas') as HTMLCanvasElement | null;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      try {
        const blob = new Blob([frameBuffer], { type: 'image/jpeg' });
        const bitmap = await createImageBitmap(blob);
        // Keep a high-res 3:2 backing canvas (at least 1620x1080) so low-res EVF frames upscale smoothly instead of looking blocky
        const targetW = Math.max(1620, bitmap.width);
        const targetH = Math.round((targetW * bitmap.height) / Math.max(1, bitmap.width));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bitmap, 0, 0, targetW, targetH);
        bitmap.close();
      } catch (err) {
        // frame render error
      }
    });

    s.on('templates:updated', (updated: TemplateMetadata[]) => {
      console.log('[Kiosk] Received updated templates list:', updated.length);
      setTemplates(updated);
    });

    s.on('license:updated', (status: { allowed: boolean; reason?: string; machineFingerprint: string }) => {
      setLicenseStatus({
        allowed: status.allowed,
        reason: status.reason,
        machineFingerprint: status.machineFingerprint || '',
      });
    });

    // Fetch templates catalog
    fetch(`${serverUrl}/api/templates`)
      .then((res) => res.json())
      .then((data: TemplateMetadata[]) => {
        setTemplates(data);
      })
      .catch((err) => console.error('Error fetching templates:', err));

    return () => {
      s.disconnect();
    };
  }, []);

  const handleAdminTap = () => {
    setAdminTapCount((prev) => {
      if (prev + 1 >= 5) {
        setShowAdmin(true);
        return 0;
      }
      return prev + 1;
    });
  };

  const startSession = () => {
    if (isStartingSession || state !== 'IDLE') return;
    setIsStartingSession(true);
    socket?.emit('session:start');
  };

  const selectTemplate = (id: string) => {
    socket?.emit('session:selectTemplate', id);
  };

  const readyLiveView = () => {
    socket?.emit('session:readyLiveView');
  };

  const triggerCountdown = () => {
    socket?.emit('session:startCountdown');
  };

  const retakePose = () => {
    socket?.emit('session:retake');
  };

  const acceptPose = () => {
    socket?.emit('session:acceptPose');
  };

  const applyFilter = (filter: ColorFilter) => {
    socket?.emit('session:applyFilter', filter);
  };

  const printCollage = (copies: number) => {
    socket?.emit('session:print', { copies });
  };

  const endSession = () => {
    socket?.emit('session:done');
  };

  const simulatePaid = () => {
    socket?.emit('payment:simulateSuccess');
  };

  const applyVoucher = (code: string) => {
    socket?.emit('payment:applyVoucher', code);
  };

  if (portalView === 'landing') {
    return (
      <LandingPage
        currentUser={currentUser}
        onOpenAuth={(mode) => navigatePortal('auth', mode)}
        onOpenAdmin={() => navigatePortal(currentUser ? 'admin' : 'auth')}
        onOpenKiosk={() => navigatePortal('kiosk')}
        onLogout={handleLogout}
      />
    );
  }

  if (portalView === 'auth') {
    return (
      <AuthScreen
        initialMode={authMode}
        onBack={() => navigatePortal('landing')}
        onSuccess={({ token, user }) => {
          setAuthToken(token);
          setCurrentUser(user);
          navigatePortal('admin');
        }}
      />
    );
  }

  if (portalView === 'admin') {
    return (
      <div className="relative w-screen h-screen overflow-hidden bg-black font-sans select-none">
        <AdminDashboard
          isStandalone
          currentUser={currentUser}
          authToken={authToken}
          onLogout={handleLogout}
          onOpenLanding={() => navigatePortal('landing')}
          onClose={() => navigatePortal('kiosk')}
          onSetCameraProvider={(prov) => socket?.emit('admin:setCameraProvider', prov)}
          onSetPrinterDryRun={(dry) => socket?.emit('admin:setPrinterDryRun', dry)}
          onTestPrint={() => socket?.emit('admin:testPrint')}
          onTestShot={() => socket?.emit('admin:testShot')}
        />
      </div>
    );
  }

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black font-sans select-none">
      {/* Kiosk License Guard Overlay (Blocks Kiosk if Expired / Suspended / Paused) */}
      {!licenseStatus.allowed && !showAdmin && (
        <LicenseGuardOverlay
          reason={licenseStatus.reason}
          machineFingerprint={licenseStatus.machineFingerprint}
          onActivated={fetchLicenseGuard}
          onOpenPortal={() => navigatePortal(currentUser ? 'admin' : 'auth')}
        />
      )}
      {/* 0. Instant Loading Overlay when Starting Session & Generating QRIS */}
      {(isStartingSession || loadingInfo.active) && (
        <LoadingScreen
          message={loadingInfo.message || 'Menyiapkan Sesi Photobooth...'}
          subMessage={loadingInfo.subMessage || 'Sedang menghubungkan ke gateway dan membuat kode QRIS resmi...'}
        />
      )}

      {/* 1. Attract Screen (IDLE) */}
      {state === 'IDLE' && (
        <AttractScreen onStart={startSession} onAdminTap={handleAdminTap} />
      )}

      {/* 2. Template Selection */}
      {state === 'SELECT_TEMPLATE' && (
        <TemplateSelectorScreen
          templates={templates}
          selectedId={session?.templateId || '1'}
          onSelect={selectTemplate}
          onReady={readyLiveView}
          onCancel={endSession}
        />
      )}

      {/* 2.5 QRIS Payment Screen */}
      {state === 'AWAITING_PAYMENT' && (
        <PaymentQrisScreen
          transaction={session?.payment}
          onCancel={endSession}
          onSimulatePaid={simulatePaid}
          onApplyVoucher={applyVoucher}
          voucherFeedback={voucherFeedback}
        />
      )}

      {/* 2.6 Payment Success Celebration Cue */}
      {state === 'PAYMENT_SUCCESS' && (
        <div className="relative w-full h-full bg-gray-950 flex flex-col items-center justify-center">
          <div className="p-8 bg-gray-900 border-2 border-green-500 rounded-3xl flex flex-col items-center shadow-2xl animate-bounce">
            <div className="w-16 h-16 bg-green-500/20 text-green-400 rounded-full flex items-center justify-center mb-3">
              <span className="text-4xl">✓</span>
            </div>
            <h2 className="text-3xl font-display font-black text-white">Pembayaran Berhasil!</h2>
            <p className="text-gray-300 text-sm mt-1">Silakan pilih desain kolase foto favoritmu...</p>
          </div>
        </div>
      )}

      {/* 3. Live View & Countdown */}
      {(state === 'LIVEVIEW_PREP' || state === 'COUNTDOWN' || state === 'CAPTURING') && (
        <LiveViewScreen
          currentPose={session?.currentPose || 0}
          totalPoses={session?.poseCount || 3}
          countdown={countdown}
          isFlashing={isFlashing}
          state={state}
          activeSlot={session?.activeSlot}
          onStartCountdown={triggerCountdown}
        />
      )}

      {/* 4. Quick Review Modal with Retake Option */}
      {state === 'REVIEW_SHOT' && (
        <ShotReviewModal
          photoPath={session?.capturedPhotos[session?.currentPose] || ''}
          currentPose={session?.currentPose || 0}
          totalPoses={session?.poseCount || 3}
          retakeCount={session?.retakeCountForCurrentPose || 0}
          activeSlot={session?.activeSlot}
          onRetake={retakePose}
          onAccept={acceptPose}
        />
      )}

      {/* 5. Processing / Compositing Screen */}
      {state === 'PROCESSING' && <ProcessingScreen />}

      {/* 6. Result, Filter & Silent Print / QR Share */}
      {state === 'RESULT_SHARE' && session && (
        <ResultShareScreen
          sessionId={session.id}
          templateId={session.templateId}
          activeFilter={session.filter}
          printVersion={session.printVersion || 1}
          onApplyFilter={applyFilter}
          onPrint={printCollage}
          onDone={endSession}
        />
      )}

      {/* 7. Error Screen (Never blank screen) */}
      {state === 'ERROR' && (
        <div className="relative w-screen h-screen bg-gray-950 flex flex-col items-center justify-center p-8 text-center">
          <div className="w-20 h-20 rounded-full bg-rose-500/20 border-2 border-rose-500 flex items-center justify-center mb-6">
            <span className="text-4xl">⚠️</span>
          </div>
          <h2 className="text-3xl font-display font-extrabold text-white mb-3">Terjadi Kendala</h2>
          <p className="text-gray-400 text-sm max-w-md mb-8">
            {session?.errorMessage || 'Terjadi kendala saat memproses sesi foto. Silakan tekan tombol di bawah untuk mengulang sesi.'}
          </p>
          <button
            onClick={endSession}
            className="px-8 py-4 bg-gradient-to-r from-rose-500 to-pink-600 rounded-2xl text-white font-bold text-lg shadow-xl shadow-pink-500/25 active:scale-95 transition-all cursor-pointer"
          >
            Mulai Ulang Sesi
          </button>
        </div>
      )}

      {/* Hidden Admin Dashboard Modal */}
      {showAdmin && (
        <AdminDashboard
          currentUser={currentUser}
          authToken={authToken}
          onLogout={handleLogout}
          onOpenLanding={() => {
            setShowAdmin(false);
            navigatePortal('landing');
          }}
          onClose={() => setShowAdmin(false)}
          onSetCameraProvider={(prov) => socket?.emit('admin:setCameraProvider', prov)}
          onSetPrinterDryRun={(dry) => socket?.emit('admin:setPrinterDryRun', dry)}
          onTestPrint={() => socket?.emit('admin:testPrint')}
          onTestShot={() => socket?.emit('admin:testShot')}
        />
      )}
    </div>
  );
};

export default App;
