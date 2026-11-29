import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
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
export const App = () => {
    const [socket, setSocket] = useState(null);
    const [state, setState] = useState('IDLE');
    const [session, setSession] = useState(null);
    const [countdown, setCountdown] = useState(0);
    const [templates, setTemplates] = useState([]);
    const [isFlashing, setIsFlashing] = useState(false);
    const [showAdmin, setShowAdmin] = useState(false);
    const [adminTapCount, setAdminTapCount] = useState(0);
    const [isStartingSession, setIsStartingSession] = useState(false);
    const [voucherFeedback, setVoucherFeedback] = useState(null);
    const [loadingInfo, setLoadingInfo] = useState({
        active: false,
    });
    // Phase 3 & 4: SaaS Auth, Landing & License Guard state
    const [authToken, setAuthToken] = useState(() => typeof window !== 'undefined' ? localStorage.getItem('photoez_token') : null);
    const [currentUser, setCurrentUser] = useState(null);
    const [authMode, setAuthMode] = useState('login');
    const [licenseStatus, setLicenseStatus] = useState({ allowed: true, machineFingerprint: '' });
    const isCloudBuild = import.meta.env.VITE_APP_MODE === 'cloud';
    const initialView = () => {
        if (typeof window === 'undefined')
            return isCloudBuild ? 'landing' : 'kiosk';
        const p = window.location.pathname;
        const s = window.location.search;
        if (p.startsWith('/admin') || s.includes('admin=true') || window.location.hash.includes('admin')) {
            return localStorage.getItem('photoez_token') ? 'admin' : 'auth';
        }
        if (p.startsWith('/landing') || s.includes('landing=true'))
            return 'landing';
        if (p.startsWith('/login') || p.startsWith('/register')) {
            return 'auth';
        }
        if (p.startsWith('/kiosk') || s.includes('kiosk=true'))
            return 'kiosk';
        return isCloudBuild ? 'landing' : 'kiosk';
    };
    const [portalView, setPortalView] = useState(initialView);
    const serverBase = typeof window !== 'undefined' && window.location.port === '5173' ? 'http://localhost:4000' : '';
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
        }
        catch {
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
                }
                else {
                    localStorage.removeItem('photoez_token');
                    setAuthToken(null);
                    setCurrentUser(null);
                }
            })
                .catch(() => { });
        }
    }, [authToken]);
    const handleLogout = async () => {
        try {
            await fetch(`${serverBase}/api/v1/auth/logout`, { method: 'POST' });
        }
        catch {
            // ignore
        }
        localStorage.removeItem('photoez_token');
        setAuthToken(null);
        setCurrentUser(null);
        setShowAdmin(false);
        setPortalView('landing');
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
        s.on('session:state', (data) => {
            setSession(data.session);
            setState(data.state);
            setCountdown(data.countdown || 0);
            setIsStartingSession(false);
            setLoadingInfo({ active: false });
        });
        s.on('payment:voucherResult', (res) => {
            setVoucherFeedback(res);
            setTimeout(() => setVoucherFeedback(null), 5000);
        });
        s.on('session:loading', (info) => {
            setLoadingInfo(info);
            if (!info.active) {
                setIsStartingSession(false);
            }
        });
        s.on('session:countdown_tick', (data) => {
            setCountdown(data.count);
        });
        s.on('session:flash', () => {
            setIsFlashing(true);
            setTimeout(() => setIsFlashing(false), 500);
        });
        s.on('camera:frame', async (frameBuffer) => {
            window.dispatchEvent(new CustomEvent('camera:frame_received'));
            const canvas = document.getElementById('liveview-canvas');
            if (!canvas)
                return;
            const ctx = canvas.getContext('2d');
            if (!ctx)
                return;
            try {
                const blob = new Blob([frameBuffer], { type: 'image/jpeg' });
                const bitmap = await createImageBitmap(blob);
                if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) {
                    canvas.width = bitmap.width;
                    canvas.height = bitmap.height;
                }
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';
                ctx.drawImage(bitmap, 0, 0);
                bitmap.close();
            }
            catch (err) {
                // frame render error
            }
        });
        s.on('templates:updated', (updated) => {
            console.log('[Kiosk] Received updated templates list:', updated.length);
            setTemplates(updated);
        });
        s.on('license:updated', (status) => {
            setLicenseStatus({
                allowed: status.allowed,
                reason: status.reason,
                machineFingerprint: status.machineFingerprint || '',
            });
        });
        // Fetch templates catalog
        fetch(`${serverUrl}/api/templates`)
            .then((res) => res.json())
            .then((data) => {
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
        if (isStartingSession || state !== 'IDLE')
            return;
        setIsStartingSession(true);
        socket?.emit('session:start');
    };
    const selectTemplate = (id) => {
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
    const applyFilter = (filter) => {
        socket?.emit('session:applyFilter', filter);
    };
    const printCollage = (copies) => {
        socket?.emit('session:print', { copies });
    };
    const endSession = () => {
        socket?.emit('session:done');
    };
    const simulatePaid = () => {
        socket?.emit('payment:simulateSuccess');
    };
    const applyVoucher = (code) => {
        socket?.emit('payment:applyVoucher', code);
    };
    if (portalView === 'landing') {
        return (_jsx(LandingPage, { currentUser: currentUser, onOpenAuth: (mode) => {
                setAuthMode(mode);
                setPortalView('auth');
            }, onOpenAdmin: () => setPortalView(currentUser ? 'admin' : 'auth'), onOpenKiosk: () => setPortalView('kiosk'), onLogout: handleLogout }));
    }
    if (portalView === 'auth') {
        return (_jsx(AuthScreen, { initialMode: authMode, onBack: () => setPortalView('landing'), onSuccess: ({ token, user }) => {
                setAuthToken(token);
                setCurrentUser(user);
                setPortalView('admin');
            } }));
    }
    if (portalView === 'admin') {
        return (_jsx("div", { className: "relative w-screen h-screen overflow-hidden bg-black font-sans select-none", children: _jsx(AdminDashboard, { isStandalone: true, currentUser: currentUser, authToken: authToken, onLogout: handleLogout, onOpenLanding: () => setPortalView('landing'), onClose: () => setPortalView('kiosk'), onSetCameraProvider: (prov) => socket?.emit('admin:setCameraProvider', prov), onSetPrinterDryRun: (dry) => socket?.emit('admin:setPrinterDryRun', dry), onTestPrint: () => socket?.emit('admin:testPrint'), onTestShot: () => socket?.emit('admin:testShot') }) }));
    }
    return (_jsxs("div", { className: "relative w-screen h-screen overflow-hidden bg-black font-sans select-none", children: [!licenseStatus.allowed && !showAdmin && (_jsx(LicenseGuardOverlay, { reason: licenseStatus.reason, machineFingerprint: licenseStatus.machineFingerprint, onActivated: fetchLicenseGuard, onOpenPortal: () => setPortalView(currentUser ? 'admin' : 'auth') })), (isStartingSession || loadingInfo.active) && (_jsx(LoadingScreen, { message: loadingInfo.message || 'Menyiapkan Sesi Photobooth...', subMessage: loadingInfo.subMessage || 'Sedang menghubungkan ke gateway dan membuat kode QRIS resmi...' })), state === 'IDLE' && (_jsx(AttractScreen, { onStart: startSession, onAdminTap: handleAdminTap })), state === 'SELECT_TEMPLATE' && (_jsx(TemplateSelectorScreen, { templates: templates, selectedId: session?.templateId || '1', onSelect: selectTemplate, onReady: readyLiveView, onCancel: endSession })), state === 'AWAITING_PAYMENT' && (_jsx(PaymentQrisScreen, { transaction: session?.payment, onCancel: endSession, onSimulatePaid: simulatePaid, onApplyVoucher: applyVoucher, voucherFeedback: voucherFeedback })), state === 'PAYMENT_SUCCESS' && (_jsx("div", { className: "relative w-full h-full bg-gray-950 flex flex-col items-center justify-center", children: _jsxs("div", { className: "p-8 bg-gray-900 border-2 border-green-500 rounded-3xl flex flex-col items-center shadow-2xl animate-bounce", children: [_jsx("div", { className: "w-16 h-16 bg-green-500/20 text-green-400 rounded-full flex items-center justify-center mb-3", children: _jsx("span", { className: "text-4xl", children: "\u2713" }) }), _jsx("h2", { className: "text-3xl font-display font-black text-white", children: "Pembayaran Berhasil!" }), _jsx("p", { className: "text-gray-300 text-sm mt-1", children: "Silakan pilih desain kolase foto favoritmu..." })] }) })), (state === 'LIVEVIEW_PREP' || state === 'COUNTDOWN' || state === 'CAPTURING') && (_jsx(LiveViewScreen, { currentPose: session?.currentPose || 0, totalPoses: session?.poseCount || 3, countdown: countdown, isFlashing: isFlashing, state: state, activeSlot: session?.activeSlot, onStartCountdown: triggerCountdown })), state === 'REVIEW_SHOT' && (_jsx(ShotReviewModal, { photoPath: session?.capturedPhotos[session?.currentPose] || '', currentPose: session?.currentPose || 0, totalPoses: session?.poseCount || 3, retakeCount: session?.retakeCountForCurrentPose || 0, activeSlot: session?.activeSlot, onRetake: retakePose, onAccept: acceptPose })), state === 'PROCESSING' && _jsx(ProcessingScreen, {}), state === 'RESULT_SHARE' && session && (_jsx(ResultShareScreen, { sessionId: session.id, templateId: session.templateId, activeFilter: session.filter, onApplyFilter: applyFilter, onPrint: printCollage, onDone: endSession })), state === 'ERROR' && (_jsxs("div", { className: "relative w-screen h-screen bg-gray-950 flex flex-col items-center justify-center p-8 text-center", children: [_jsx("div", { className: "w-20 h-20 rounded-full bg-rose-500/20 border-2 border-rose-500 flex items-center justify-center mb-6", children: _jsx("span", { className: "text-4xl", children: "\u26A0\uFE0F" }) }), _jsx("h2", { className: "text-3xl font-display font-extrabold text-white mb-3", children: "Terjadi Kendala" }), _jsx("p", { className: "text-gray-400 text-sm max-w-md mb-8", children: session?.errorMessage || 'Kamera DSLR memerlukan jeda transisi atau port USB sedang sibuk. Silakan tekan tombol di bawah untuk mengulang sesi.' }), _jsx("button", { onClick: endSession, className: "px-8 py-4 bg-gradient-to-r from-rose-500 to-pink-600 rounded-2xl text-white font-bold text-lg shadow-xl shadow-pink-500/25 active:scale-95 transition-all cursor-pointer", children: "Mulai Ulang Sesi" })] })), showAdmin && (_jsx(AdminDashboard, { currentUser: currentUser, authToken: authToken, onLogout: handleLogout, onOpenLanding: () => {
                    setShowAdmin(false);
                    setPortalView('landing');
                }, onClose: () => setShowAdmin(false), onSetCameraProvider: (prov) => socket?.emit('admin:setCameraProvider', prov), onSetPrinterDryRun: (dry) => socket?.emit('admin:setPrinterDryRun', dry), onTestPrint: () => socket?.emit('admin:testPrint'), onTestShot: () => socket?.emit('admin:testShot') }))] }));
};
export default App;
