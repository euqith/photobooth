import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState, useEffect } from 'react';
import { X, Camera, Printer, RotateCcw, Check, Shield, CreditCard, Layers, DollarSign, Upload, Trash2, RefreshCw, Download, CheckCircle2, Sparkles, Plus, Play, LayoutDashboard, Cpu, Copy, ExternalLink, Search, Eye, EyeOff, LogOut, Sliders, CheckCircle, Smartphone, Images, Film, Sun, Moon, Tag, KeyRound, Home, } from 'lucide-react';
import { copyToClipboard } from '../utils/clipboard';
import { PhotoEzLogo } from './PhotoEzLogo';
import { SuperAdminSubscriptionTab } from './admin/SuperAdminSubscriptionTab';
import { LicensingPairingTab } from './admin/LicensingPairingTab';
import { StorageRetentionCard } from './admin/StorageRetentionCard';
const DEFAULT_SETTINGS = {
    countdownDuration: 5,
    reviewDuration: 3,
    allowRetake: true,
    maxRetakesPerPose: 1,
    maxPrintCopies: 2,
    autoPrint: false,
    adminPin: '1234',
    printerName: 'Default_Photo_Printer',
    dryRunPrinter: true,
    cameraProvider: 'gphoto2',
    payment: {
        mode: 'paid',
        provider: 'midtrans',
        environment: 'sandbox',
        sessionPrice: 50000,
        extraPrintPrice: 10000,
        qrisTimeoutSeconds: 300,
        verificationMethod: 'polling',
        pollingIntervalMs: 2500,
        midtransServerKey: '',
        midtransClientKey: '',
        midtransMerchantId: '',
        xenditApiKey: '',
        cloudRelayUrl: '',
        webhookSecret: '',
        vouchers: [
            { code: 'VIPGUEST', type: 'percentage', value: 100, label: 'Tamu VIP (Gratis 100%)' },
            { code: 'CASH01', type: 'percentage', value: 100, label: 'Pembayaran Kasir Tunai' },
            { code: 'PROMO20', type: 'percentage', value: 20, label: 'Diskon Promo 20%' },
            { code: 'POTONGAN10K', type: 'fixed', value: 10000, label: 'Potongan Rp 10.000' },
        ],
        activeVouchers: ['VIPGUEST', 'CASH01', 'PROMO20', 'POTONGAN10K'],
    },
};
const getApiUrl = (endpoint) => {
    if (typeof window !== 'undefined' && window.location.port === '5173') {
        return `http://localhost:4000${endpoint}`;
    }
    return endpoint;
};
export const AdminDashboard = ({ onClose, onSetCameraProvider, onSetPrinterDryRun, onTestPrint, isStandalone = false, currentUser = null, authToken = null, onLogout, onOpenLanding, }) => {
    const [pin, setPin] = useState('');
    const [isAuthenticated, setIsAuthenticated] = useState(!!currentUser);
    const [activeTab, setActiveTab] = useState('overview');
    const [networkInfo, setNetworkInfo] = useState(null);
    const [copiedAdminUrl, setCopiedAdminUrl] = useState(false);
    // Day Mode / Dark Mode Theme State (Default: Invenza Light Mode)
    const [theme, setTheme] = useState(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('photobooth_admin_theme');
            if (saved === 'light' || saved === 'dark')
                return saved;
        }
        return 'light';
    });
    const toggleTheme = (newTheme) => {
        const next = newTheme || (theme === 'dark' ? 'light' : 'dark');
        setTheme(next);
        if (typeof window !== 'undefined') {
            localStorage.setItem('photobooth_admin_theme', next);
        }
    };
    // Hardware Status
    const [cameraStatus, setCameraStatus] = useState(null);
    const [printerStatus, setPrinterStatus] = useState(null);
    const [activeProvider, setActiveProvider] = useState('mock');
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [testShotResult, setTestShotResult] = useState(null);
    const [isSwitchingCamera, setIsSwitchingCamera] = useState(false);
    const [cameraSwitchMessage, setCameraSwitchMessage] = useState(null);
    const [isTestingPrint, setIsTestingPrint] = useState(false);
    const [testPrintResult, setTestPrintResult] = useState(null);
    const [isResettingRoll, setIsResettingRoll] = useState(false);
    const [resetRollMessage, setResetRollMessage] = useState(null);
    // Settings State
    const [settings, setSettings] = useState(DEFAULT_SETTINGS);
    const [isSavingSettings, setIsSavingSettings] = useState(false);
    const [settingsSavedMessage, setSettingsSavedMessage] = useState(null);
    const [isTestingMidtrans, setIsTestingMidtrans] = useState(false);
    const [testMidtransResult, setTestMidtransResult] = useState(null);
    const [showServerKey, setShowServerKey] = useState(false);
    // Voucher input temporary state
    const [newVoucherCode, setNewVoucherCode] = useState('');
    const [newVoucherType, setNewVoucherType] = useState('percentage');
    const [newVoucherValue, setNewVoucherValue] = useState(100);
    const [newVoucherLabel, setNewVoucherLabel] = useState('');
    // Template Manager State
    const [templates, setTemplates] = useState([]);
    const [isUploadingTemplate, setIsUploadingTemplate] = useState(false);
    const [templateFile, setTemplateFile] = useState(null);
    const [templateFilePreview, setTemplateFilePreview] = useState(null);
    const [templateTitle, setTemplateTitle] = useState('');
    const [templatePoseCount, setTemplatePoseCount] = useState(3);
    const [templateUploadMessage, setTemplateUploadMessage] = useState(null);
    const [templateFilter, setTemplateFilter] = useState('all');
    // Transactions State
    const [transactions, setTransactions] = useState([]);
    const [txSearch, setTxSearch] = useState('');
    const [txFilterStatus, setTxFilterStatus] = useState('ALL');
    const [transactionStats, setTransactionStats] = useState({
        totalTransactions: 0,
        paidCount: 0,
        totalGrossAmount: 0,
        voucherCount: 0,
    });
    // Photo History Gallery State
    const [photoSessions, setPhotoSessions] = useState([]);
    const [isLoadingPhotos, setIsLoadingPhotos] = useState(false);
    const [photoSearch, setPhotoSearch] = useState('');
    const [photoFilter, setPhotoFilter] = useState('ALL');
    const [selectedSession, setSelectedSession] = useState(null);
    const [selectedMediaMode, setSelectedMediaMode] = useState('print');
    const [isReprinting, setIsReprinting] = useState(false);
    const [reprintMessage, setReprintMessage] = useState(null);
    // Current Clock
    const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString('id-ID'));
    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(new Date().toLocaleTimeString('id-ID'));
        }, 1000);
        return () => clearInterval(timer);
    }, []);
    const correctPin = '1234';
    const fetchStatus = () => {
        setIsRefreshing(true);
        fetch(getApiUrl('/api/health'))
            .then((res) => res.json())
            .then((data) => {
            if (data.camera) {
                setCameraStatus(data.camera);
                if (data.camera.provider) {
                    setActiveProvider(data.camera.provider);
                }
                else if (data.camera.model?.toLowerCase().includes('mock')) {
                    setActiveProvider('mock');
                }
                else if (data.camera.model?.toLowerCase().includes('gphoto2') ||
                    data.camera.model?.toLowerCase().includes('canon')) {
                    setActiveProvider('gphoto2');
                }
            }
            if (data.printer)
                setPrinterStatus(data.printer);
            if (data.settings) {
                setSettings((prev) => ({ ...prev, ...data.settings }));
            }
        })
            .catch((err) => console.error('Failed to fetch health status:', err))
            .finally(() => setIsRefreshing(false));
        fetch(getApiUrl('/api/network-info'))
            .then((res) => res.json())
            .then((data) => setNetworkInfo(data))
            .catch(() => { });
    };
    const fetchSettings = () => {
        fetch(getApiUrl('/api/admin/settings'))
            .then((res) => res.json())
            .then((data) => {
            const s = data.settings || (data.payment ? data : null);
            if (s) {
                setSettings(s);
                if (s.cameraProvider) {
                    setActiveProvider(s.cameraProvider);
                }
            }
        })
            .catch((err) => console.error('Gagal mengambil pengaturan:', err));
    };
    const fetchTemplates = () => {
        fetch(getApiUrl('/api/templates?all=true'))
            .then((res) => res.json())
            .then((data) => {
            if (Array.isArray(data)) {
                setTemplates(data);
            }
            else if (data && data.templates && Array.isArray(data.templates)) {
                setTemplates(data.templates);
            }
        })
            .catch((err) => console.error('Gagal mengambil daftar template:', err));
    };
    const fetchTransactions = () => {
        fetch(getApiUrl('/api/admin/transactions'))
            .then((res) => res.json())
            .then((data) => {
            if (data.success) {
                setTransactions(data.transactions || []);
                if (data.stats) {
                    setTransactionStats({
                        totalTransactions: data.stats.totalTransactions ?? (data.transactions?.length || 0),
                        paidCount: data.stats.paidCount ?? data.stats.count ?? 0,
                        totalGrossAmount: data.stats.totalGrossAmount ?? data.stats.totalAmount ?? 0,
                        voucherCount: data.stats.voucherCount ?? 0,
                    });
                }
            }
        })
            .catch((err) => console.error('Gagal mengambil transaksi:', err));
    };
    const fetchPhotoHistory = () => {
        setIsLoadingPhotos(true);
        fetch(getApiUrl('/api/admin/photo-history'))
            .then((res) => res.json())
            .then((data) => {
            if (data.success && Array.isArray(data.sessions)) {
                setPhotoSessions(data.sessions);
            }
        })
            .catch((err) => console.error('Gagal mengambil histori foto:', err))
            .finally(() => setIsLoadingPhotos(false));
    };
    const handleReprintSession = async (sessionId) => {
        setIsReprinting(true);
        setReprintMessage(null);
        try {
            const res = await fetch(getApiUrl(`/api/admin/reprint/${sessionId}`), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ copies: 1 }),
            });
            const data = await res.json();
            if (data.success) {
                setReprintMessage(`Berhasil mengirim perintah cetak untuk sesi ${sessionId}`);
            }
            else {
                setReprintMessage(`Gagal cetak: ${data.message || 'Error printer'}`);
            }
        }
        catch (err) {
            setReprintMessage(`Error: ${err?.message || 'Gagal koneksi'}`);
        }
        finally {
            setIsReprinting(false);
            setTimeout(() => setReprintMessage(null), 5000);
        }
    };
    useEffect(() => {
        if (isAuthenticated) {
            fetchStatus();
            fetchSettings();
            fetchTemplates();
            fetchTransactions();
            fetchPhotoHistory();
        }
    }, [isAuthenticated]);
    useEffect(() => {
        if (isAuthenticated && activeTab === 'gallery') {
            fetchPhotoHistory();
        }
    }, [activeTab, isAuthenticated]);
    const handlePinSubmit = (e) => {
        e.preventDefault();
        if (pin === correctPin) {
            setIsAuthenticated(true);
        }
        else {
            alert('PIN Salah! Masukkan PIN operator yang benar.');
            setPin('');
        }
    };
    const handleTestPrint = async () => {
        setIsTestingPrint(true);
        setTestPrintResult(null);
        try {
            onTestPrint(); // socket trigger
            const res = await fetch(getApiUrl('/api/admin/test-print'), {
                method: 'POST',
            });
            const data = await res.json();
            setTestPrintResult(data);
        }
        catch (err) {
            setTestPrintResult({ success: false, message: `Error: ${err?.message || 'Gagal koneksi'}` });
        }
        finally {
            setIsTestingPrint(false);
            setTimeout(() => setTestPrintResult(null), 8000);
        }
    };
    const handleResetRoll = async (count = 330) => {
        setIsResettingRoll(true);
        setResetRollMessage(null);
        try {
            const res = await fetch(getApiUrl('/api/admin/printer/reset-roll'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ count }),
            });
            const data = await res.json();
            if (data.success && data.printer) {
                setPrinterStatus(data.printer);
                setResetRollMessage(data.message || `Roll kertas direset ke ${count} lembar.`);
            }
        }
        catch (err) {
            setResetRollMessage(`Gagal reset roll: ${err?.message}`);
        }
        finally {
            setIsResettingRoll(false);
            setTimeout(() => setResetRollMessage(null), 5000);
        }
    };
    const handleSelectPrinter = async (name) => {
        try {
            const res = await fetch(getApiUrl('/api/admin/printer/select'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name }),
            });
            const data = await res.json();
            if (data.success && data.printer) {
                setPrinterStatus(data.printer);
                setSettings((prev) => ({ ...prev, printerName: name }));
            }
        }
        catch (err) {
            console.error('Failed to select printer:', err);
        }
    };
    const handleSaveSettings = async () => {
        if (!settings)
            return;
        setIsSavingSettings(true);
        setSettingsSavedMessage(null);
        try {
            const res = await fetch(getApiUrl('/api/admin/settings'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(settings),
            });
            const data = await res.json();
            if (data.success) {
                setSettingsSavedMessage('Pengaturan berhasil disimpan ke server!');
                setTimeout(() => setSettingsSavedMessage(null), 4000);
            }
        }
        catch {
            alert('Gagal menyimpan pengaturan ke server.');
        }
        finally {
            setIsSavingSettings(false);
        }
    };
    const handleAddVoucher = () => {
        if (!newVoucherCode.trim() || !settings)
            return;
        const cleanCode = newVoucherCode.trim().toUpperCase();
        // Get current vouchers array or fallback from activeVouchers
        const currentVouchers = settings.payment.vouchers && Array.isArray(settings.payment.vouchers)
            ? settings.payment.vouchers
            : (settings.payment.activeVouchers || []).map((c) => ({
                code: c,
                type: 'percentage',
                value: 100,
                label: 'Gratis 100% / Kasir Bypass',
            }));
        if (currentVouchers.some((v) => v.code === cleanCode)) {
            alert(`Kode voucher "${cleanCode}" sudah terdaftar.`);
            return;
        }
        const val = Number(newVoucherValue) || 0;
        if (newVoucherType === 'percentage' && (val <= 0 || val > 100)) {
            alert('Untuk tipe persentase, nilai diskon harus antara 1% sampai 100%.');
            return;
        }
        if (newVoucherType === 'fixed' && val <= 0) {
            alert('Untuk potongan nominal, nilai harus lebih dari 0.');
            return;
        }
        const newVoucher = {
            code: cleanCode,
            type: newVoucherType,
            value: val,
            label: newVoucherLabel.trim() || undefined,
        };
        const updatedVouchers = [...currentVouchers, newVoucher];
        setSettings({
            ...settings,
            payment: {
                ...settings.payment,
                vouchers: updatedVouchers,
                activeVouchers: updatedVouchers.map((v) => v.code),
            },
        });
        setNewVoucherCode('');
        setNewVoucherLabel('');
        if (newVoucherType === 'percentage') {
            setNewVoucherValue(50);
        }
        else {
            setNewVoucherValue(10000);
        }
    };
    const handleRemoveVoucher = (code) => {
        if (!settings)
            return;
        const currentVouchers = settings.payment.vouchers && Array.isArray(settings.payment.vouchers)
            ? settings.payment.vouchers
            : (settings.payment.activeVouchers || []).map((c) => ({
                code: c,
                type: 'percentage',
                value: 100,
                label: 'Gratis 100% / Kasir Bypass',
            }));
        const updatedVouchers = currentVouchers.filter((v) => v.code !== code);
        setSettings({
            ...settings,
            payment: {
                ...settings.payment,
                vouchers: updatedVouchers,
                activeVouchers: updatedVouchers.map((v) => v.code),
            },
        });
    };
    const handleUploadTemplate = async (e) => {
        e.preventDefault();
        if (!templateFile)
            return;
        setIsUploadingTemplate(true);
        setTemplateUploadMessage(null);
        try {
            const reader = new FileReader();
            reader.onload = async () => {
                try {
                    const imageBase64 = reader.result;
                    const res = await fetch(getApiUrl('/api/admin/templates/upload'), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            title: templateTitle || templateFile.name.replace(/\.[^/.]+$/, ''),
                            imageBase64,
                            poseCount: templatePoseCount,
                        }),
                    });
                    const data = await res.json();
                    if (data.success) {
                        setTemplateUploadMessage(`Template "${data.template.title}" berhasil diunggah & diproses!`);
                        setTemplateFile(null);
                        setTemplateFilePreview(null);
                        setTemplateTitle('');
                        fetchTemplates();
                    }
                    else {
                        alert(data.error || 'Gagal memproses template.');
                    }
                }
                catch (err) {
                    alert('Gagal mengunggah template: ' + err.message);
                }
                finally {
                    setIsUploadingTemplate(false);
                }
            };
            reader.readAsDataURL(templateFile);
        }
        catch (err) {
            alert('Gagal membaca file template: ' + err.message);
            setIsUploadingTemplate(false);
        }
    };
    const handleToggleTemplate = async (id, currentActive) => {
        try {
            await fetch(getApiUrl(`/api/admin/templates/${id}/toggle`), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ isActive: !currentActive }),
            });
            fetchTemplates();
        }
        catch (err) {
            console.error('Gagal toggle template:', err);
        }
    };
    const handleDeleteTemplate = async (id, title) => {
        if (!confirm(`Yakin ingin menghapus template "${title || id}"? Template akan dihapus permanen.`))
            return;
        try {
            const res = await fetch(getApiUrl(`/api/admin/templates/${id}`), { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                fetchTemplates();
            }
            else {
                alert(data.error || 'Gagal menghapus template');
            }
        }
        catch (err) {
            console.error('Gagal hapus template:', err);
        }
    };
    const handleTriggerTestShot = () => {
        setTestShotResult('Mengambil foto...');
        fetch(getApiUrl('/api/camera/test-shot'), { method: 'POST' })
            .then((res) => res.json())
            .then((data) => {
            if (data.success) {
                setTestShotResult(`Sukses! File tersimpan: ${data.photoPath}`);
            }
            else {
                setTestShotResult(`Gagal: ${data.error}`);
            }
        })
            .catch((err) => setTestShotResult(`Error: ${err.message}`));
    };
    const handleSwitchCameraProvider = async (provider) => {
        setActiveProvider(provider);
        setIsSwitchingCamera(true);
        setCameraSwitchMessage(`Sedang beralih ke ${provider === 'gphoto2' ? 'Canon gphoto2' : 'Mock Camera'}...`);
        onSetCameraProvider(provider);
        try {
            const res = await fetch(getApiUrl('/api/camera/provider'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ provider }),
            });
            const data = await res.json();
            if (data.health) {
                setCameraStatus(data.health);
                if (data.health.provider) {
                    setActiveProvider(data.health.provider);
                }
                setCameraSwitchMessage(provider === 'gphoto2'
                    ? data.health.connected
                        ? '✅ Kamera Canon EOS 6D berhasil terhubung via gphoto2!'
                        : '⚠️ Provider gphoto2 aktif. Kamera belum terdeteksi di port USB (pastikan kamera ON).'
                    : '✅ Mock Camera aktif (simulasi development).');
            }
        }
        catch (err) {
            setCameraSwitchMessage('⚠️ Gagal mengubah provider kamera: ' + err.message);
        }
        finally {
            setIsSwitchingCamera(false);
            setTimeout(() => setCameraSwitchMessage(null), 5000);
        }
    };
    const handleSimulateWebhook = async () => {
        try {
            const res = await fetch(getApiUrl('/api/admin/test-webhook'), { method: 'POST' });
            const data = await res.json();
            if (data.success) {
                alert('Simulasi Webhook berhasil dikirim ke server!');
                fetchTransactions();
            }
            else {
                alert('Gagal kirim simulasi webhook: ' + data.error);
            }
        }
        catch (err) {
            alert('Error simulasi webhook: ' + err.message);
        }
    };
    const handleTestMidtrans = async () => {
        setIsTestingMidtrans(true);
        setTestMidtransResult(null);
        // Save current settings first so server uses the newest key
        if (settings) {
            await fetch(getApiUrl('/api/admin/settings'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(settings),
            });
        }
        try {
            const res = await fetch(getApiUrl('/api/admin/test-midtrans'), { method: 'POST' });
            const data = await res.json();
            if (data.success) {
                setTestMidtransResult({
                    success: true,
                    message: data.message,
                    orderId: data.orderId,
                    amount: data.amount,
                    qrImageUrl: data.qrImageUrl,
                    qrString: data.qrString,
                    qrCodeUrl: data.qrCodeUrl,
                });
            }
            else {
                setTestMidtransResult({
                    success: false,
                    message: `Gagal: ${data.error}`,
                });
            }
        }
        catch (err) {
            setTestMidtransResult({
                success: false,
                message: `Error koneksi: ${err.message}`,
            });
        }
        finally {
            setIsTestingMidtrans(false);
        }
    };
    const filteredTransactions = transactions.filter((t) => {
        if (txFilterStatus !== 'ALL' && t.status !== txFilterStatus)
            return false;
        if (txSearch) {
            const q = txSearch.toLowerCase();
            return (t.orderId.toLowerCase().includes(q) ||
                t.sessionId.toLowerCase().includes(q) ||
                (t.amount || 0).toString().includes(q));
        }
        return true;
    });
    const webhookUrl = `${window.location.protocol}//${window.location.hostname}:4000/api/payment/webhook`;
    // Login Screen
    if (!isAuthenticated) {
        return (_jsx("div", { className: "fixed inset-0 bg-black/90 backdrop-blur-2xl z-50 flex items-center justify-center p-6 animate-fade-in", children: _jsxs("div", { className: "bg-[#0D121F] border border-gray-800 rounded-3xl p-8 max-w-sm w-full shadow-2xl flex flex-col items-center", children: [_jsx("div", { className: "w-16 h-16 rounded-2xl bg-gradient-to-tr from-pink-600 to-rose-400 p-0.5 mb-4 shadow-lg shadow-pink-500/20", children: _jsx("div", { className: "w-full h-full bg-[#090D16] rounded-2xl flex items-center justify-center text-pink-400", children: _jsx(Shield, { className: "w-8 h-8" }) }) }), _jsx("h2", { className: "text-2xl font-bold text-white mb-1", children: "Photobooth OS" }), _jsx("p", { className: "text-gray-400 text-xs mb-6 text-center", children: "Admin & Kiosk Control Center (Default PIN: 1234)" }), _jsxs("form", { onSubmit: handlePinSubmit, className: "w-full flex flex-col gap-4", children: [_jsx("input", { type: "password", maxLength: 4, value: pin, onChange: (e) => setPin(e.target.value), placeholder: "\u2022\u2022\u2022\u2022", autoFocus: true, className: "w-full text-center text-3xl tracking-widest py-3 bg-[#161F30] border border-gray-700/80 rounded-2xl text-white font-mono focus:outline-none focus:border-pink-500 shadow-inner" }), _jsxs("div", { className: "flex gap-3", children: [_jsx("button", { type: "button", onClick: onClose, className: "flex-1 py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl font-semibold text-sm cursor-pointer transition-all", children: "Batal" }), _jsx("button", { type: "submit", className: "flex-1 py-3 bg-gradient-to-r from-pink-600 to-rose-500 hover:from-pink-500 hover:to-rose-400 text-white rounded-xl font-semibold text-sm shadow-lg shadow-pink-500/25 cursor-pointer transition-all", children: "Buka Panel" })] })] })] }) }));
    }
    return (_jsx("div", { className: `fixed inset-0 z-50 flex items-center justify-center p-0 md:p-4 animate-fade-in font-sans ${theme === 'light'
            ? 'admin-day-mode bg-[#F6F8FA]'
            : 'admin-dark-mode bg-[#0F172A]'}`, children: _jsxs("div", { className: `w-full max-w-[1440px] h-screen md:h-[95vh] md:rounded-2xl flex shadow-2xl overflow-hidden border ${theme === 'light'
                ? 'bg-[#F6F8FA] border-[#E8EDF1]'
                : 'bg-[#0F172A] border-slate-800'}`, children: [_jsxs("div", { className: `w-64 border-r flex flex-col justify-between p-4 shrink-0 ${theme === 'light'
                        ? 'bg-white border-[#E8EDF1]'
                        : 'bg-[#1E293B] border-slate-700/80'}`, children: [_jsxs("div", { className: "overflow-y-auto pr-1", children: [_jsx("div", { className: "px-2 py-2.5 mb-5 flex items-center justify-between", children: _jsx(PhotoEzLogo, { variant: "emerald", size: "md", showTagline: true }) }), _jsxs("nav", { className: "space-y-1", children: [_jsx("div", { className: "px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400", children: "Menu Utama" }), _jsxs("button", { onClick: () => setActiveTab('overview'), className: `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'overview'
                                                ? 'bg-[#22B573] text-white shadow-md shadow-emerald-500/20'
                                                : theme === 'light'
                                                    ? 'text-[#475569] hover:bg-gray-100 hover:text-[#17212B]'
                                                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`, children: [_jsx(LayoutDashboard, { className: "w-4 h-4 shrink-0" }), _jsx("span", { children: "Dashboard Overview" })] }), currentUser?.role === 'SUPER_ADMIN' && (_jsxs("button", { onClick: () => setActiveTab('superadmin'), className: `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'superadmin'
                                                ? 'bg-[#22B573] text-white shadow-md shadow-emerald-500/20'
                                                : theme === 'light'
                                                    ? 'text-[#475569] hover:bg-gray-100 hover:text-[#17212B]'
                                                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`, children: [_jsx(Shield, { className: "w-4 h-4 shrink-0" }), _jsx("span", { children: "Super Admin (Tenants)" })] })), _jsxs("button", { onClick: () => setActiveTab('licensing'), className: `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'licensing'
                                                ? 'bg-[#22B573] text-white shadow-md shadow-emerald-500/20'
                                                : theme === 'light'
                                                    ? 'text-[#475569] hover:bg-gray-100 hover:text-[#17212B]'
                                                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`, children: [_jsx(KeyRound, { className: "w-4 h-4 shrink-0" }), _jsx("span", { children: "Lisensi & Device Key" })] }), _jsx("div", { className: "px-3 pt-4 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400", children: "Operasional Booth" }), _jsxs("button", { onClick: () => setActiveTab('payment'), className: `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'payment'
                                                ? 'bg-[#22B573] text-white shadow-md shadow-emerald-500/20'
                                                : theme === 'light'
                                                    ? 'text-[#475569] hover:bg-gray-100 hover:text-[#17212B]'
                                                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`, children: [_jsx(CreditCard, { className: "w-4 h-4 shrink-0" }), _jsx("span", { children: "Pembayaran & Voucher" })] }), _jsxs("button", { onClick: () => setActiveTab('templates'), className: `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'templates'
                                                ? 'bg-[#22B573] text-white shadow-md shadow-emerald-500/20'
                                                : theme === 'light'
                                                    ? 'text-[#475569] hover:bg-gray-100 hover:text-[#17212B]'
                                                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`, children: [_jsx(Layers, { className: "w-4 h-4 shrink-0" }), _jsx("span", { children: "Strip Templates" })] }), _jsxs("button", { onClick: () => setActiveTab('transactions'), className: `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'transactions'
                                                ? 'bg-[#22B573] text-white shadow-md shadow-emerald-500/20'
                                                : theme === 'light'
                                                    ? 'text-[#475569] hover:bg-gray-100 hover:text-[#17212B]'
                                                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`, children: [_jsx(DollarSign, { className: "w-4 h-4 shrink-0" }), _jsx("span", { children: "Transaksi & Ledger" })] }), _jsxs("button", { onClick: () => setActiveTab('gallery'), className: `w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'gallery'
                                                ? 'bg-[#22B573] text-white shadow-md shadow-emerald-500/20'
                                                : theme === 'light'
                                                    ? 'text-[#475569] hover:bg-gray-100 hover:text-[#17212B]'
                                                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`, children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx(Images, { className: "w-4 h-4 shrink-0" }), _jsx("span", { children: "Galeri Foto" })] }), photoSessions.length > 0 && (_jsx("span", { className: "px-2 py-0.5 text-[10px] bg-emerald-500/15 text-[#22B573] font-mono font-bold rounded-full", children: photoSessions.length }))] }), _jsxs("button", { onClick: () => setActiveTab('hardware'), className: `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${activeTab === 'hardware'
                                                ? 'bg-[#22B573] text-white shadow-md shadow-emerald-500/20'
                                                : theme === 'light'
                                                    ? 'text-[#475569] hover:bg-gray-100 hover:text-[#17212B]'
                                                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`, children: [_jsx(Cpu, { className: "w-4 h-4 shrink-0" }), _jsx("span", { children: "Hardware & Cloud Sync" })] })] })] }), _jsxs("div", { className: "pt-4 border-t border-gray-200 dark:border-slate-700/80 space-y-2.5", children: [_jsxs("div", { className: `px-3 py-2 rounded-xl border flex items-center justify-between text-[11px] ${theme === 'light'
                                        ? 'bg-gray-50 border-[#E8EDF1]'
                                        : 'bg-slate-800/60 border-slate-700'}`, children: [_jsx("span", { className: "text-gray-400", children: "Akun:" }), _jsx("span", { className: "text-[#22B573] font-bold truncate max-w-[130px]", children: currentUser ? currentUser.name : 'Operator Lokal' })] }), onOpenLanding && (_jsxs("button", { onClick: onOpenLanding, className: `w-full py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center justify-center gap-2 ${theme === 'light'
                                        ? 'bg-gray-50 hover:bg-gray-100 text-gray-700 border-[#E8EDF1]'
                                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'}`, children: [_jsx(Home, { className: "w-3.5 h-3.5 text-[#22B573]" }), _jsx("span", { children: "Halaman Landing" })] })), _jsxs("button", { onClick: onClose, className: "w-full py-2 px-3 bg-[#22B573]/10 hover:bg-[#22B573]/20 text-[#22B573] border border-[#22B573]/25 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2", children: [_jsx(Camera, { className: "w-3.5 h-3.5" }), _jsx("span", { children: isStandalone ? 'Buka Layar Kiosk' : 'Kembali ke Kiosk' })] }), onLogout && currentUser && (_jsxs("button", { onClick: onLogout, className: "w-full py-2 px-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/25 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2", children: [_jsx(LogOut, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Logout Akun" })] }))] })] }), _jsxs("div", { className: `flex-1 flex flex-col overflow-hidden ${theme === 'light' ? 'bg-[#F6F8FA]' : 'bg-[#0F172A]'}`, children: [_jsxs("header", { className: `px-6 py-3.5 border-b flex items-center justify-between shrink-0 ${theme === 'light'
                                ? 'bg-white border-[#E8EDF1]'
                                : 'bg-[#1E293B] border-slate-700/80'}`, children: [_jsxs("div", { children: [_jsxs("h2", { className: "text-base font-bold text-white flex items-center gap-2", children: [activeTab === 'overview' && 'Dashboard Overview', activeTab === 'superadmin' && 'Super-Admin Master Subscription', activeTab === 'licensing' && 'Lisensi & Device Key Pairing', activeTab === 'payment' && 'Konfigurasi Pembayaran & Webhook', activeTab === 'templates' && 'Pengelola Template Grid Strip', activeTab === 'transactions' && 'Buku Transaksi & Keuangan', activeTab === 'gallery' && 'Log Histori Foto & Galeri Tamu', activeTab === 'hardware' && 'Perangkat Keras, Cloud Sync & Retensi'] }), _jsxs("p", { className: "text-gray-400 text-[11px]", children: [activeTab === 'overview' && 'Ringkasan operasional PhotoEZ, pendapatan harian, dan status mesin', activeTab === 'superadmin' && 'Kelola daftar penyewa (Tenant), durasi langganan, freeze, dan kill-switch', activeTab === 'licensing' && 'Status pairing PC Kiosk lokal dan daftar License Key akun Anda', activeTab === 'payment' && 'Pengaturan Midtrans QRIS, harga sesi, webhook gateway, dan voucher', activeTab === 'templates' && 'Upload dan kelola frame strip foto (1333x1999) dengan auto-slot', activeTab === 'transactions' && 'Rekapitulasi pembayaran QRIS dan export data sesi photobooth', activeTab === 'gallery' && 'Koleksi foto cetak 4x6, strip foto, pose individual HD, dan video boomerang', activeTab === 'hardware' && 'Manajemen koneksi Canon DSLR, printer, dan retensi cloud 90 hari'] })] }), _jsxs("div", { className: "flex items-center gap-2.5", children: [currentUser && (_jsxs("div", { className: `hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold ${theme === 'light'
                                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                                : 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'}`, children: [_jsx("span", { className: "w-2 h-2 rounded-full bg-[#22B573]" }), _jsx("span", { children: currentUser.role === 'SUPER_ADMIN' ? 'SUPER ADMIN' : 'TENANT' })] })), _jsxs("div", { className: `hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold ${cameraStatus?.connected
                                                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-400'
                                                : 'bg-amber-950/40 border-amber-500/40 text-amber-400'}`, children: [_jsx("div", { className: `w-2 h-2 rounded-full ${cameraStatus?.connected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}` }), _jsx("span", { children: activeProvider === 'gphoto2' ? 'Canon EOS' : 'Mock Cam' })] }), _jsxs("div", { className: "flex items-center bg-[#161F30] p-1 rounded-xl border border-gray-700/60", children: [_jsx("button", { type: "button", onClick: () => toggleTheme('dark'), className: `flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${theme === 'dark'
                                                        ? 'bg-[#22B573] text-white shadow-sm'
                                                        : 'text-gray-400 hover:text-white'}`, title: "Dark Mode", children: _jsx(Moon, { className: "w-3.5 h-3.5" }) }), _jsx("button", { type: "button", onClick: () => toggleTheme('light'), className: `flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${theme === 'light'
                                                        ? 'bg-[#22B573] text-white shadow-sm'
                                                        : 'text-gray-400 hover:text-white'}`, title: "Light Mode", children: _jsx(Sun, { className: "w-3.5 h-3.5" }) })] }), _jsx("button", { onClick: () => {
                                                fetchStatus();
                                                fetchSettings();
                                                fetchTemplates();
                                                fetchTransactions();
                                            }, disabled: isRefreshing, className: "p-2 bg-[#161F30] hover:bg-gray-800 text-gray-300 hover:text-white rounded-xl border border-gray-700/60 transition-all cursor-pointer", title: "Segarkan Data", children: _jsx(RefreshCw, { className: `w-4 h-4 ${isRefreshing ? 'animate-spin text-[#22B573]' : ''}` }) }), onLogout && currentUser ? (_jsxs("button", { onClick: onLogout, className: "px-3 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/25 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5", title: "Logout", children: [_jsx(LogOut, { className: "w-3.5 h-3.5" }), _jsx("span", { className: "hidden sm:inline", children: "Logout" })] })) : (_jsx("button", { onClick: onClose, className: "p-2 bg-[#161F30] hover:bg-rose-900/40 text-gray-400 hover:text-rose-300 rounded-xl border border-gray-700/60 transition-all cursor-pointer", title: "Tutup Panel", children: _jsx(X, { className: "w-4 h-4" }) }))] })] }), _jsxs("main", { className: "flex-1 overflow-y-auto p-6 space-y-6", children: [activeTab === 'superadmin' && currentUser?.role === 'SUPER_ADMIN' && authToken && (_jsx(SuperAdminSubscriptionTab, { authToken: authToken, isLight: theme === 'light' })), activeTab === 'licensing' && (_jsx(LicensingPairingTab, { authToken: authToken || null, isLight: theme === 'light' })), activeTab === 'overview' && (_jsxs("div", { className: "space-y-6 animate-fade-in", children: [_jsxs("div", { className: "invenza-welcome-banner rounded-2xl bg-gradient-to-r from-[#15945A] via-[#22B573] to-[#1D9A6C] p-6 text-white shadow-lg shadow-emerald-500/15 flex flex-col md:flex-row md:items-center justify-between gap-4", children: [_jsxs("div", { className: "flex items-center gap-4", children: [_jsx("div", { className: "w-12 h-12 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center shrink-0", children: _jsx(Sparkles, { className: "w-6 h-6 text-white" }) }), _jsxs("div", { children: [_jsxs("h3", { className: "text-xl font-bold text-white", children: ["Welcome back, ", currentUser?.name || 'Admin PhotoEZ', "!"] }), _jsxs("p", { className: "text-xs text-emerald-50 mt-0.5", children: [currentUser?.businessName || 'PhotoEZ Kiosk', " \u2022", ' ', _jsxs("strong", { children: [photoSessions.length, " sesi foto"] }), " tercatat dan", ' ', _jsxs("strong", { children: [templates.filter((t) => t.isActive !== false).length, " template"] }), " aktif."] })] })] }), _jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx("button", { onClick: () => setActiveTab('licensing'), className: "px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold border border-white/20 transition-all cursor-pointer", children: "Cek Lisensi" }), _jsx("button", { onClick: onClose, className: "px-4 py-2 rounded-xl bg-white text-[#15945A] hover:bg-emerald-50 text-xs font-bold shadow-sm transition-all cursor-pointer", children: "Buka Layar Kiosk" })] })] }), _jsxs("div", { className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4", children: [_jsxs("div", { className: "p-5 bg-[#111827] border border-gray-800/80 rounded-2xl shadow-sm", children: [_jsxs("div", { className: "flex items-center justify-between mb-3", children: [_jsx("div", { className: "w-10 h-10 rounded-xl bg-emerald-500/15 text-[#22B573] flex items-center justify-center", children: _jsx(DollarSign, { className: "w-5 h-5" }) }), _jsx("span", { className: "px-2 py-0.5 rounded-full bg-emerald-500/10 text-[#22B573] text-[11px] font-bold", children: "\u2191 Aktif" })] }), _jsxs("div", { className: "text-2xl font-black text-white font-mono", children: ["Rp ", (transactionStats?.totalGrossAmount ?? 0).toLocaleString('id-ID')] }), _jsx("div", { className: "text-xs text-gray-400 mt-0.5", children: "Total Omzet Hari Ini" }), _jsx("div", { className: "w-full h-1.5 bg-gray-800 rounded-full mt-3 overflow-hidden", children: _jsx("div", { className: "h-full bg-[#22B573] rounded-full", style: { width: '78%' } }) })] }), _jsxs("div", { className: "p-5 bg-[#111827] border border-gray-800/80 rounded-2xl shadow-sm", children: [_jsxs("div", { className: "flex items-center justify-between mb-3", children: [_jsx("div", { className: "w-10 h-10 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center", children: _jsx(CheckCircle2, { className: "w-5 h-5" }) }), _jsx("span", { className: "px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500 text-[11px] font-bold", children: "Verified" })] }), _jsxs("div", { className: "text-2xl font-black text-white font-mono", children: [(transactionStats?.paidCount ?? 0), " Sesi"] }), _jsx("div", { className: "text-xs text-gray-400 mt-0.5", children: "Transaksi Sukses" }), _jsx("div", { className: "w-full h-1.5 bg-gray-800 rounded-full mt-3 overflow-hidden", children: _jsx("div", { className: "h-full bg-blue-500 rounded-full", style: { width: '65%' } }) })] }), _jsxs("div", { className: "p-5 bg-[#111827] border border-gray-800/80 rounded-2xl shadow-sm", children: [_jsxs("div", { className: "flex items-center justify-between mb-3", children: [_jsx("div", { className: "w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center", children: _jsx(Tag, { className: "w-5 h-5" }) }), _jsx("span", { className: "px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 text-[11px] font-bold", children: "Promo" })] }), _jsxs("div", { className: "text-2xl font-black text-white font-mono", children: [(transactionStats?.voucherCount ?? 0), " Sesi"] }), _jsx("div", { className: "text-xs text-gray-400 mt-0.5", children: "Voucher / Kasir Bypass" }), _jsx("div", { className: "w-full h-1.5 bg-gray-800 rounded-full mt-3 overflow-hidden", children: _jsx("div", { className: "h-full bg-amber-500 rounded-full", style: { width: '45%' } }) })] }), _jsxs("div", { className: "p-5 bg-[#111827] border border-gray-800/80 rounded-2xl shadow-sm", children: [_jsxs("div", { className: "flex items-center justify-between mb-3", children: [_jsx("div", { className: "w-10 h-10 rounded-xl bg-purple-500/15 text-purple-500 flex items-center justify-center", children: _jsx(CreditCard, { className: "w-5 h-5" }) }), _jsx("span", { className: "px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-500 text-[11px] font-bold", children: "Gateway" })] }), _jsx("div", { className: "text-xl font-black text-white capitalize", children: settings?.payment?.mode === 'free' ? 'Mode Gratis' : `${settings?.payment?.provider || 'midtrans'} QRIS` }), _jsxs("div", { className: "text-xs text-gray-400 mt-0.5 font-mono", children: ["Rp ", (settings?.payment?.sessionPrice ?? 50000).toLocaleString('id-ID'), " / sesi"] }), _jsx("div", { className: "w-full h-1.5 bg-gray-800 rounded-full mt-3 overflow-hidden", children: _jsx("div", { className: "h-full bg-purple-500 rounded-full", style: { width: '88%' } }) })] })] }), _jsxs("div", { className: "p-5 bg-gradient-to-r from-pink-950/40 via-[#111827] to-[#161F30] border border-pink-500/30 rounded-3xl flex flex-col md:flex-row items-center justify-between gap-4 shadow-xl", children: [_jsxs("div", { className: "flex items-center gap-4", children: [_jsx("div", { className: "w-12 h-12 rounded-2xl bg-pink-500/20 border border-pink-500/40 flex items-center justify-center text-pink-400 shrink-0", children: _jsx(Smartphone, { className: "w-6 h-6" }) }), _jsxs("div", { children: [_jsxs("h4", { className: "text-sm font-bold text-white flex items-center gap-2", children: [_jsx("span", { children: "Akses Admin Jarak Jauh (HP / Laptop Lain)" }), _jsx("span", { className: "px-2 py-0.5 bg-emerald-500/20 text-emerald-400 rounded-md text-[10px] font-mono font-bold", children: "LAN Terhubung" })] }), _jsx("p", { className: "text-xs text-gray-400 mt-0.5", children: "Buka link di bawah pada browser HP atau laptop di jaringan Wi-Fi yang sama untuk mengontrol photobooth:" }), _jsxs("div", { className: "mt-2 flex flex-wrap items-center gap-2", children: [_jsx("code", { className: "px-3 py-1 bg-black/60 border border-gray-800 rounded-xl text-xs font-mono text-pink-300 select-all font-bold", children: networkInfo?.adminUrl || `http://${window.location.hostname}:4000/admin` }), _jsxs("button", { type: "button", onClick: async () => {
                                                                                const url = networkInfo?.adminUrl || `http://${window.location.hostname}:4000/admin`;
                                                                                await copyToClipboard(url);
                                                                                setCopiedAdminUrl(true);
                                                                                setTimeout(() => setCopiedAdminUrl(false), 2000);
                                                                            }, className: "px-3 py-1 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer", children: [copiedAdminUrl ? _jsx(Check, { className: "w-3.5 h-3.5 text-emerald-400" }) : _jsx(Copy, { className: "w-3.5 h-3.5" }), _jsx("span", { children: copiedAdminUrl ? 'Disalin!' : 'Salin URL' })] })] })] })] }), _jsxs("a", { href: networkInfo?.adminUrl || `http://${window.location.hostname}:4000/admin`, target: "_blank", rel: "noreferrer", className: "px-4 py-2.5 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 shadow-md shadow-pink-600/30", children: [_jsx("span", { children: "Buka di Tab Baru" }), _jsx(ExternalLink, { className: "w-3.5 h-3.5" })] })] }), _jsxs("div", { className: "grid grid-cols-1 lg:grid-cols-2 gap-6", children: [_jsxs("div", { className: "p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-4", children: [_jsxs("div", { className: "flex items-center gap-2 mb-2", children: [_jsx(Sliders, { className: "w-5 h-5 text-pink-400" }), _jsx("h3", { className: "text-base font-bold text-white", children: "Kontrol Cepat Kiosk" })] }), _jsxs("div", { className: "p-4 bg-[#161F30]/70 border border-gray-800 rounded-2xl flex items-center justify-between", children: [_jsxs("div", { children: [_jsx("span", { className: "text-sm font-bold text-white block", children: "Mode Operasional" }), _jsx("span", { className: "text-xs text-gray-400", children: settings.payment.mode === 'paid'
                                                                                ? 'Pelanggan wajib scan QRIS sebelum foto'
                                                                                : 'Pelanggan langsung foto tanpa pembayaran' })] }), _jsx("button", { onClick: () => {
                                                                        const newMode = settings.payment.mode === 'paid' ? 'free' : 'paid';
                                                                        const updated = {
                                                                            ...settings,
                                                                            payment: { ...settings.payment, mode: newMode },
                                                                        };
                                                                        setSettings(updated);
                                                                        fetch(getApiUrl('/api/admin/settings'), {
                                                                            method: 'POST',
                                                                            headers: { 'Content-Type': 'application/json' },
                                                                            body: JSON.stringify(updated),
                                                                        });
                                                                    }, className: `px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${settings.payment.mode === 'paid'
                                                                        ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                                                                        : 'bg-gray-800 text-gray-400'}`, children: settings.payment.mode === 'paid' ? 'Mode Berbayar (QRIS)' : 'Mode Gratis (Event)' })] }), _jsxs("div", { className: "p-4 bg-[#161F30]/70 border border-gray-800 rounded-2xl flex items-center justify-between", children: [_jsxs("div", { children: [_jsx("span", { className: "text-sm font-bold text-white block", children: "Mode Dry-Run Printer" }), _jsx("span", { className: "text-xs text-gray-400", children: settings.dryRunPrinter
                                                                                ? 'Simulasi cetak (tidak membuang kertas foto asli)'
                                                                                : 'Mencetak ke printer fisik secara nyata' })] }), _jsx("button", { onClick: () => {
                                                                        const newDry = !settings.dryRunPrinter;
                                                                        const updated = { ...settings, dryRunPrinter: newDry };
                                                                        setSettings(updated);
                                                                        onSetPrinterDryRun(newDry);
                                                                        fetch(getApiUrl('/api/admin/settings'), {
                                                                            method: 'POST',
                                                                            headers: { 'Content-Type': 'application/json' },
                                                                            body: JSON.stringify(updated),
                                                                        });
                                                                    }, className: `px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${settings.dryRunPrinter
                                                                        ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/20'
                                                                        : 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'}`, children: settings.dryRunPrinter ? 'Dry-Run AKTIF' : 'Cetak Fisik REAL' })] }), _jsxs("div", { className: "p-4 bg-[#161F30]/70 border border-gray-800 rounded-2xl flex items-center justify-between", children: [_jsxs("div", { children: [_jsx("span", { className: "text-sm font-bold text-white block", children: "Provider Kamera" }), _jsx("span", { className: "text-xs text-gray-400", children: activeProvider === 'gphoto2' ? 'Canon EOS 6D via USB gphoto2' : 'Mock Camera Simulator' })] }), _jsxs("div", { className: "flex gap-2", children: [_jsx("button", { onClick: () => handleSwitchCameraProvider('mock'), className: `px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${activeProvider === 'mock'
                                                                                ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                                                                                : 'bg-gray-800 text-gray-400 hover:text-white'}`, children: "Mock" }), _jsx("button", { onClick: () => handleSwitchCameraProvider('gphoto2'), className: `px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${activeProvider === 'gphoto2'
                                                                                ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                                                                                : 'bg-gray-800 text-gray-400 hover:text-white'}`, children: "Canon gphoto2" })] })] }), _jsxs("div", { className: "p-4 bg-[#161F30]/70 border border-gray-800 rounded-2xl flex items-center justify-between", children: [_jsxs("div", { children: [_jsx("span", { className: "text-sm font-bold text-white block", children: "Tema Tampilan Admin" }), _jsx("span", { className: "text-xs text-gray-400", children: theme === 'dark'
                                                                                ? 'Mode Gelap (Cyberpunk Dark Mode) aktif'
                                                                                : 'Mode Terang (Daylight Clean Mode) aktif' })] }), _jsxs("div", { className: "flex items-center gap-1.5 bg-[#0D121F] p-1 rounded-xl border border-gray-700/60", children: [_jsxs("button", { type: "button", onClick: () => toggleTheme('dark'), className: `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${theme === 'dark'
                                                                                ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                                                                                : 'text-gray-400 hover:text-white'}`, title: "Gunakan Tema Gelap", children: [_jsx(Moon, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Dark Mode" })] }), _jsxs("button", { type: "button", onClick: () => toggleTheme('light'), className: `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${theme === 'light'
                                                                                ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                                                                                : 'text-gray-400 hover:text-white'}`, title: "Gunakan Tema Terang", children: [_jsx(Sun, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Day Mode" })] })] })] })] }), _jsxs("div", { className: "p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-4 flex flex-col justify-between", children: [_jsxs("div", { children: [_jsxs("div", { className: "flex items-center justify-between mb-4", children: [_jsxs("div", { className: "flex items-center gap-2", children: [_jsx(Layers, { className: "w-5 h-5 text-pink-400" }), _jsxs("h3", { className: "text-base font-bold text-white", children: ["Template Aktif (", templates.filter((t) => t.isActive !== false).length, ")"] })] }), _jsx("button", { onClick: () => setActiveTab('templates'), className: "text-xs text-pink-400 hover:text-pink-300 font-bold", children: "Kelola Semua \u2192" })] }), _jsx("div", { className: "grid grid-cols-3 gap-3", children: templates.slice(0, 3).map((tpl) => (_jsxs("div", { className: "p-3 bg-[#161F30] border border-gray-800 rounded-2xl flex flex-col items-center text-center", children: [_jsx("img", { src: getApiUrl(`/api/templates/${tpl.id}/preview`), alt: tpl.title, className: "h-28 object-contain rounded-lg mb-2 bg-black/40 p-1" }), _jsx("span", { className: "text-xs font-bold text-white truncate w-full", children: tpl.title }), _jsxs("span", { className: "text-[10px] text-pink-400 font-mono mt-0.5", children: [tpl.poseCount, " Pose (", tpl.allSlots?.length || 0, " Kotak)"] })] }, tpl.id))) })] }), _jsxs("div", { className: "p-3 bg-[#161F30]/60 border border-gray-800 rounded-2xl flex items-center justify-between text-xs", children: [_jsx("span", { className: "text-gray-400", children: "Ingin menambahkan template baru?" }), _jsx("button", { onClick: () => setActiveTab('templates'), className: "px-3 py-1.5 bg-pink-600/90 hover:bg-pink-500 text-white font-bold rounded-xl transition-all", children: "Upload PNG" })] })] })] })] })), activeTab === 'payment' && (_jsxs("div", { className: "space-y-6 animate-fade-in", children: [settingsSavedMessage && (_jsxs("div", { className: "p-4 bg-emerald-950/60 border border-emerald-500/50 rounded-2xl text-emerald-300 text-xs font-semibold animate-fade-in flex items-center gap-2", children: [_jsx(CheckCircle2, { className: "w-5 h-5 text-emerald-400 shrink-0" }), _jsx("span", { children: settingsSavedMessage })] })), _jsxs("div", { className: "p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-6", children: [_jsxs("div", { className: "flex items-center justify-between border-b border-gray-800 pb-4", children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx("div", { className: "p-2.5 rounded-xl bg-pink-500/10 text-pink-400 border border-pink-500/20", children: _jsx(CreditCard, { className: "w-5 h-5" }) }), _jsxs("div", { children: [_jsx("h3", { className: "text-base font-bold text-white", children: "Konfigurasi Gateway & Tarif" }), _jsx("p", { className: "text-xs text-gray-400", children: "Atur provider pembayaran, tarif sesi, dan API keys" })] })] }), _jsxs("button", { onClick: handleSaveSettings, disabled: isSavingSettings, className: "px-5 py-2.5 bg-gradient-to-r from-pink-600 to-rose-500 hover:from-pink-500 hover:to-rose-400 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-pink-600/30 flex items-center gap-2 cursor-pointer", children: [isSavingSettings ? (_jsx("div", { className: "w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" })) : (_jsx(Check, { className: "w-4 h-4" })), _jsx("span", { children: "Simpan Perubahan" })] })] }), _jsxs("div", { className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5", children: [_jsxs("div", { children: [_jsx("label", { className: "text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2", children: "Mode Operasi Kiosk" }), _jsxs("select", { value: settings.payment.mode, onChange: (e) => setSettings({
                                                                        ...settings,
                                                                        payment: { ...settings.payment, mode: e.target.value },
                                                                    }), className: "w-full px-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-sm font-semibold focus:outline-none focus:border-pink-500", children: [_jsx("option", { value: "paid", children: "Berbayar (Wajib QRIS Sebelum Foto)" }), _jsx("option", { value: "free", children: "Gratis (Free Photo Event)" })] })] }), _jsxs("div", { children: [_jsx("label", { className: "text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2", children: "Payment Gateway Provider" }), _jsxs("select", { value: settings.payment.provider, onChange: (e) => setSettings({
                                                                        ...settings,
                                                                        payment: { ...settings.payment, provider: e.target.value },
                                                                    }), className: "w-full px-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-sm font-semibold focus:outline-none focus:border-pink-500", children: [_jsx("option", { value: "midtrans", children: "Midtrans QRIS (GoPay, BCA, ShopeePay, dll)" }), _jsx("option", { value: "xendit", children: "Xendit QRIS" }), _jsx("option", { value: "sandbox", children: "Sandbox Mock Simulator (Internal Test)" })] })] }), _jsxs("div", { children: [_jsx("label", { className: "text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2", children: "Environment" }), _jsxs("select", { value: settings.payment.environment, onChange: (e) => setSettings({
                                                                        ...settings,
                                                                        payment: { ...settings.payment, environment: e.target.value },
                                                                    }), className: "w-full px-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-sm font-semibold focus:outline-none focus:border-pink-500", children: [_jsx("option", { value: "sandbox", children: "Sandbox (Testing / Simulator)" }), _jsx("option", { value: "production", children: "Production (Real Commercial Settlement)" })] })] }), _jsxs("div", { children: [_jsx("label", { className: "text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2", children: "Tarif per Sesi Foto (IDR)" }), _jsxs("div", { className: "relative", children: [_jsx("span", { className: "absolute left-4 top-3 text-sm text-gray-400 font-bold", children: "Rp" }), _jsx("input", { type: "number", step: 1000, value: settings.payment.sessionPrice, onChange: (e) => setSettings({
                                                                                ...settings,
                                                                                payment: { ...settings.payment, sessionPrice: parseInt(e.target.value) || 0 },
                                                                            }), className: "w-full pl-12 pr-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-sm font-mono font-bold focus:outline-none focus:border-pink-500" })] })] }), _jsxs("div", { children: [_jsx("label", { className: "text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2", children: "Tarif Tambah Cetakan (IDR)" }), _jsxs("div", { className: "relative", children: [_jsx("span", { className: "absolute left-4 top-3 text-sm text-gray-400 font-bold", children: "Rp" }), _jsx("input", { type: "number", step: 1000, value: settings.payment.extraPrintPrice, onChange: (e) => setSettings({
                                                                                ...settings,
                                                                                payment: { ...settings.payment, extraPrintPrice: parseInt(e.target.value) || 0 },
                                                                            }), className: "w-full pl-12 pr-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-sm font-mono font-bold focus:outline-none focus:border-pink-500" })] })] }), _jsxs("div", { children: [_jsx("label", { className: "text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2", children: "Batas Waktu QRIS (Detik)" }), _jsx("input", { type: "number", value: settings.payment.qrisTimeoutSeconds, onChange: (e) => setSettings({
                                                                        ...settings,
                                                                        payment: { ...settings.payment, qrisTimeoutSeconds: parseInt(e.target.value) || 300 },
                                                                    }), className: "w-full px-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-pink-500" })] })] }), _jsxs("div", { className: "pt-4 border-t border-gray-800 space-y-4", children: [_jsx("h4", { className: "text-xs font-bold uppercase tracking-wider text-pink-400", children: "Kredensial API Midtrans" }), _jsxs("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-4", children: [_jsxs("div", { children: [_jsxs("div", { className: "flex items-center justify-between mb-1.5", children: [_jsx("label", { className: "text-xs text-gray-400 font-semibold", children: "Midtrans Server Key" }), _jsxs("button", { type: "button", onClick: () => setShowServerKey(!showServerKey), className: "text-[11px] text-pink-400 hover:text-pink-300 flex items-center gap-1", children: [showServerKey ? _jsx(EyeOff, { className: "w-3.5 h-3.5" }) : _jsx(Eye, { className: "w-3.5 h-3.5" }), _jsx("span", { children: showServerKey ? 'Sembunyikan' : 'Lihat' })] })] }), _jsx("input", { type: showServerKey ? 'text' : 'password', value: settings.payment.midtransServerKey, onChange: (e) => setSettings({
                                                                                ...settings,
                                                                                payment: { ...settings.payment, midtransServerKey: e.target.value },
                                                                            }), placeholder: "SB-Mid-server-...", className: "w-full px-4 py-2.5 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-pink-500" })] }), _jsxs("div", { children: [_jsx("label", { className: "text-xs text-gray-400 font-semibold block mb-1.5", children: "Midtrans Client Key" }), _jsx("input", { type: "text", value: settings.payment.midtransClientKey, onChange: (e) => setSettings({
                                                                                ...settings,
                                                                                payment: { ...settings.payment, midtransClientKey: e.target.value },
                                                                            }), placeholder: "SB-Mid-client-...", className: "w-full px-4 py-2.5 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-pink-500" })] }), _jsxs("div", { children: [_jsx("label", { className: "text-xs text-gray-400 font-semibold block mb-1.5", children: "Midtrans Merchant ID" }), _jsx("input", { type: "text", value: settings.payment.midtransMerchantId, onChange: (e) => setSettings({
                                                                                ...settings,
                                                                                payment: { ...settings.payment, midtransMerchantId: e.target.value },
                                                                            }), placeholder: "M03945...", className: "w-full px-4 py-2.5 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-pink-500" })] })] })] })] }), _jsxs("div", { className: "p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-4", children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx("div", { className: "p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20", children: _jsx(Play, { className: "w-5 h-5" }) }), _jsxs("div", { children: [_jsx("h3", { className: "text-base font-bold text-white", children: "Uji Koneksi Midtrans & Simulator QRIS" }), _jsx("p", { className: "text-xs text-gray-400", children: "Tes keaslian Server Key langsung ke API Midtrans dan dapatkan URL simulator" })] })] }), _jsxs("button", { type: "button", onClick: handleTestMidtrans, disabled: isTestingMidtrans, className: "px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-600/30 flex items-center gap-2 cursor-pointer", children: [isTestingMidtrans ? (_jsx("div", { className: "w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" })) : (_jsx(CheckCircle, { className: "w-4 h-4" })), _jsx("span", { children: "Test Koneksi Midtrans Sekarang" })] })] }), testMidtransResult && (_jsxs("div", { className: `p-4 rounded-2xl border ${testMidtransResult.success
                                                        ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                                                        : 'bg-rose-950/40 border-rose-500/40 text-rose-300'}`, children: [_jsx("p", { className: "text-xs font-bold mb-3", children: testMidtransResult.message }), testMidtransResult.success && (_jsxs("div", { className: "flex flex-col sm:flex-row items-center gap-6 p-4 bg-[#090D16] border border-gray-800 rounded-2xl", children: [testMidtransResult.qrImageUrl && (_jsx("img", { src: testMidtransResult.qrImageUrl, alt: "Diagnostic QRIS", className: "w-40 h-40 bg-white p-2 rounded-xl object-contain shadow-lg" })), _jsxs("div", { className: "space-y-3 flex-1 w-full text-xs", children: [_jsxs("div", { children: [_jsx("span", { className: "text-gray-400 block font-semibold", children: "Order ID Uji Coba:" }), _jsx("span", { className: "font-mono text-white font-bold", children: testMidtransResult.orderId })] }), _jsxs("div", { children: [_jsx("span", { className: "text-gray-400 block font-semibold", children: "Nominal Sesi:" }), _jsxs("span", { className: "font-mono text-emerald-400 font-bold", children: ["Rp ", (testMidtransResult?.amount ?? settings?.payment?.sessionPrice ?? 50000).toLocaleString('id-ID')] })] }), _jsxs("div", { className: "pt-2 flex flex-wrap gap-2", children: [_jsxs("button", { type: "button", onClick: async () => {
                                                                                        try {
                                                                                            const qrUrl = testMidtransResult.qrCodeUrl || testMidtransResult.qrString;
                                                                                            const res = await fetch(getApiUrl('/api/payment/simulate-midtrans-pay'), {
                                                                                                method: 'POST',
                                                                                                headers: { 'Content-Type': 'application/json' },
                                                                                                body: JSON.stringify({ qrCodeUrl: qrUrl }),
                                                                                            });
                                                                                            const data = await res.json();
                                                                                            if (data.success) {
                                                                                                alert('✅ ' + data.message);
                                                                                                fetchTransactions();
                                                                                            }
                                                                                            else {
                                                                                                alert('Gagal: ' + (data.error || 'Terjadi kesalahan'));
                                                                                            }
                                                                                        }
                                                                                        catch (err) {
                                                                                            alert('Error: ' + err.message);
                                                                                        }
                                                                                    }, className: "px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-md shadow-emerald-600/30", children: [_jsx(CheckCircle2, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "\u26A1 Simulasi Bayar Sukses (1-Klik)" })] }), _jsxs("button", { type: "button", onClick: async () => {
                                                                                        const urlToCopy = testMidtransResult.qrCodeUrl || testMidtransResult.qrString || '';
                                                                                        await copyToClipboard(urlToCopy);
                                                                                        alert('✅ URL QRIS Berhasil Disalin!\n\n' +
                                                                                            'Langkah test manual di simulator:\n' +
                                                                                            '1. Buka simulator (https://simulator.sandbox.midtrans.com/v2/qris/index)\n' +
                                                                                            '2. Paste ke kolom "QR Code Image Url"\n' +
                                                                                            '3. Klik "Scan QR" lalu klik "Pay".');
                                                                                    }, className: "px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 rounded-xl font-bold flex items-center gap-1.5 transition-all cursor-pointer", children: [_jsx(Copy, { className: "w-3.5 h-3.5 text-pink-400" }), _jsx("span", { children: "Salin URL QRIS" })] }), _jsxs("a", { href: "https://simulator.sandbox.midtrans.com/v2/qris/index", target: "_blank", rel: "noreferrer", className: "px-4 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700 rounded-xl font-bold flex items-center gap-1.5 transition-all", children: [_jsx("span", { children: "Buka Simulator Midtrans v2" }), _jsx(ExternalLink, { className: "w-3.5 h-3.5" })] })] }), _jsxs("p", { className: "text-[11px] text-gray-400", children: ["\uD83D\uDCA1 ", _jsx("em", { children: "Catatan:" }), " Midtrans Simulator resmi menggunakan ", _jsx("code", { children: "/v2/qris/index" }), " untuk QRIS dinamis modern. Atau gunakan tombol ", _jsx("strong", { children: "\u26A1 Simulasi Bayar Sukses" }), " untuk instan test tanpa perlu membuka tab baru."] })] })] }))] }))] }), _jsxs("div", { className: "p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-4", children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsxs("div", { children: [_jsx("h3", { className: "text-base font-bold text-white", children: "Webhook Notification URL" }), _jsx("p", { className: "text-xs text-gray-400", children: "URL ini didaftarkan di Dashboard Midtrans (MAP) agar transaksi settled secara real-time" })] }), _jsxs("button", { type: "button", onClick: handleSimulateWebhook, className: "px-3.5 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-300 hover:text-white rounded-xl text-xs font-bold border border-gray-700/60 transition-all cursor-pointer flex items-center gap-1.5", children: [_jsx(RefreshCw, { className: "w-3.5 h-3.5 text-pink-400" }), _jsx("span", { children: "Kirim Simulasi Webhook Ping" })] })] }), _jsxs("div", { className: "p-4 bg-[#090D16] border border-gray-800 rounded-2xl flex items-center justify-between gap-4", children: [_jsx("code", { className: "text-xs text-pink-300 font-mono select-all truncate", children: webhookUrl }), _jsxs("button", { type: "button", onClick: async () => {
                                                                await copyToClipboard(webhookUrl);
                                                                alert('URL Webhook berhasil disalin ke clipboard!');
                                                            }, className: "px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1 cursor-pointer", children: [_jsx(Copy, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Salin URL" })] })] }), _jsxs("div", { className: "p-4 bg-blue-950/30 border border-blue-500/30 rounded-2xl text-xs text-blue-300 leading-relaxed space-y-1", children: [_jsx("p", { className: "font-bold", children: "Panduan Pengaturan di Midtrans MAP:" }), _jsxs("ol", { className: "list-decimal list-inside space-y-0.5 text-blue-200", children: [_jsxs("li", { children: ["Buka ", _jsx("strong", { children: "dashboard.midtrans.com" }), " > Settings > Configuration."] }), _jsxs("li", { children: ["Di bagian ", _jsx("strong", { children: "Payment Notification URL" }), ", tempelkan URL webhook di atas."] }), _jsx("li", { children: "Jika menggunakan server lokal tanpa IP publik, gunakan tunnel relay (Cloudflare / ngrok)." })] })] })] }), _jsxs("div", { className: "p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-6", children: [_jsx("div", { className: "flex items-center justify-between border-b border-gray-800 pb-4", children: _jsxs("div", { className: "flex items-center gap-3", children: [_jsx("div", { className: "p-2.5 rounded-xl bg-pink-500/10 text-pink-400 border border-pink-500/20", children: _jsx(Tag, { className: "w-5 h-5" }) }), _jsxs("div", { children: [_jsx("h3", { className: "text-base font-bold text-white", children: "Manajemen Voucher & Potongan Diskon" }), _jsx("p", { className: "text-xs text-gray-400", children: "Atur kode kupon untuk diskon persentase (%), potongan nominal (Rp), atau bypass kasir (gratis 100%)" })] })] }) }), _jsxs("div", { className: "bg-[#161F30]/70 border border-gray-800/90 rounded-2xl p-4 space-y-3", children: [_jsx("span", { className: "text-xs font-bold text-pink-400 uppercase tracking-wider block", children: "Tambah Voucher Baru" }), _jsxs("div", { className: "grid grid-cols-1 md:grid-cols-12 gap-3 items-end", children: [_jsxs("div", { className: "md:col-span-4 space-y-1", children: [_jsx("label", { className: "text-[11px] text-gray-400 font-semibold block", children: "Kode Voucher" }), _jsx("input", { type: "text", placeholder: "Misal: DISKON20, VIPFREE", value: newVoucherCode, onChange: (e) => setNewVoucherCode(e.target.value), className: "w-full px-3.5 py-2 bg-[#111827] border border-gray-700 rounded-xl text-white text-xs font-mono uppercase focus:outline-none focus:border-pink-500" })] }), _jsxs("div", { className: "md:col-span-3 space-y-1", children: [_jsx("label", { className: "text-[11px] text-gray-400 font-semibold block", children: "Tipe Potongan" }), _jsxs("div", { className: "grid grid-cols-2 bg-[#111827] p-1 border border-gray-700 rounded-xl", children: [_jsx("button", { type: "button", onClick: () => {
                                                                                        setNewVoucherType('percentage');
                                                                                        if (newVoucherValue > 100)
                                                                                            setNewVoucherValue(50);
                                                                                    }, className: `py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${newVoucherType === 'percentage'
                                                                                        ? 'bg-pink-600 text-white shadow'
                                                                                        : 'text-gray-400 hover:text-white'}`, children: "% Persen" }), _jsx("button", { type: "button", onClick: () => {
                                                                                        setNewVoucherType('fixed');
                                                                                        if (newVoucherValue <= 100)
                                                                                            setNewVoucherValue(15000);
                                                                                    }, className: `py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${newVoucherType === 'fixed'
                                                                                        ? 'bg-pink-600 text-white shadow'
                                                                                        : 'text-gray-400 hover:text-white'}`, children: "Rp Nominal" })] })] }), _jsxs("div", { className: "md:col-span-3 space-y-1", children: [_jsx("label", { className: "text-[11px] text-gray-400 font-semibold block", children: newVoucherType === 'percentage' ? 'Besar Diskon (%)' : 'Potongan Harga (Rp)' }), _jsxs("div", { className: "relative", children: [_jsx("input", { type: "number", min: "1", max: newVoucherType === 'percentage' ? 100 : undefined, step: newVoucherType === 'percentage' ? 5 : 1000, placeholder: newVoucherType === 'percentage' ? 'Contoh: 20' : 'Contoh: 15000', value: newVoucherValue, onChange: (e) => setNewVoucherValue(Number(e.target.value)), className: "w-full px-3.5 py-2 bg-[#111827] border border-gray-700 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-pink-500 pr-10" }), _jsx("span", { className: "absolute right-3 top-2 text-xs font-mono font-bold text-gray-400", children: newVoucherType === 'percentage' ? '%' : 'Rp' })] })] }), _jsx("div", { className: "md:col-span-2", children: _jsxs("button", { type: "button", onClick: handleAddVoucher, className: "w-full py-2 bg-pink-600 hover:bg-pink-500 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-pink-600/30 active:scale-95", children: [_jsx(Plus, { className: "w-4 h-4" }), _jsx("span", { children: "Tambah" })] }) })] }), _jsxs("div", { className: "space-y-1 pt-1", children: [_jsx("label", { className: "text-[11px] text-gray-400 font-semibold block", children: "Keterangan / Catatan Voucher (Opsional)" }), _jsx("input", { type: "text", placeholder: "Contoh: Diskon Grand Opening / Kupon Tamu VIP Undangan", value: newVoucherLabel, onChange: (e) => setNewVoucherLabel(e.target.value), className: "w-full px-3.5 py-1.5 bg-[#111827] border border-gray-700 rounded-xl text-white text-xs focus:outline-none focus:border-pink-500" })] })] }), _jsxs("div", { className: "space-y-2", children: [_jsxs("span", { className: "text-xs font-bold text-gray-400 uppercase tracking-wider block", children: ["Daftar Voucher Aktif (", ((settings?.payment?.vouchers?.length) || (settings?.payment?.activeVouchers?.length) || 0), ")"] }), _jsx("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-3", children: (settings?.payment?.vouchers && settings.payment.vouchers.length > 0
                                                                ? settings.payment.vouchers
                                                                : (settings?.payment?.activeVouchers || []).map((code) => ({
                                                                    code,
                                                                    type: 'percentage',
                                                                    value: 100,
                                                                    label: 'Gratis 100% / Kasir Bypass',
                                                                }))).map((v) => {
                                                                const sessionPrice = settings?.payment?.sessionPrice || 50000;
                                                                const simulatedDiscount = v.type === 'percentage'
                                                                    ? Math.round((sessionPrice * Math.min(100, v.value)) / 100)
                                                                    : Math.min(sessionPrice, v.value);
                                                                const finalPrice = Math.max(0, sessionPrice - simulatedDiscount);
                                                                return (_jsxs("div", { className: "p-3.5 bg-[#161F30] border border-gray-800 rounded-2xl flex items-center justify-between gap-3 group hover:border-pink-500/40 transition-all", children: [_jsxs("div", { className: "space-y-1 min-w-0", children: [_jsxs("div", { className: "flex items-center gap-2", children: [_jsx("span", { className: "font-mono text-sm font-black text-pink-400 tracking-wider", children: v.code }), _jsx("span", { className: `px-2 py-0.5 rounded-md text-[10px] font-bold font-mono ${v.type === 'percentage' && v.value === 100
                                                                                                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                                                                                : v.type === 'percentage'
                                                                                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                                                                                    : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'}`, children: v.type === 'percentage'
                                                                                                ? v.value === 100
                                                                                                    ? 'GRATIS 100%'
                                                                                                    : `DISKON ${v.value}%`
                                                                                                : `POTONGAN Rp ${(v.value || 0).toLocaleString('id-ID')}` })] }), _jsx("p", { className: "text-[11px] text-gray-400 truncate", children: v.label || (v.type === 'percentage' && v.value === 100 ? 'Bypass pembayaran kasir' : 'Kupon promosi') }), _jsxs("p", { className: "text-[10px] text-gray-400 font-mono", children: ["Efek harga: -Rp ", simulatedDiscount.toLocaleString('id-ID'), " \u2192 Bayar Rp ", finalPrice.toLocaleString('id-ID')] })] }), _jsx("button", { type: "button", onClick: () => handleRemoveVoucher(v.code), className: "p-2 bg-gray-800/80 hover:bg-rose-950/80 text-gray-400 hover:text-rose-300 rounded-xl transition-all cursor-pointer shrink-0 border border-gray-700/60", title: `Hapus voucher ${v.code}`, children: _jsx(Trash2, { className: "w-4 h-4" }) })] }, v.code));
                                                            }) })] })] })] })), activeTab === 'templates' && (_jsxs("div", { className: "space-y-6 animate-fade-in", children: [_jsxs("div", { className: "grid grid-cols-1 md:grid-cols-3 gap-4", children: [_jsxs("div", { className: "p-5 bg-[#111827] border border-gray-800/80 rounded-2xl flex items-center justify-between", children: [_jsxs("div", { children: [_jsx("p", { className: "text-xs text-gray-400 font-bold uppercase tracking-wider", children: "Total Template" }), _jsx("h4", { className: "text-2xl font-black text-white mt-1", children: templates.length })] }), _jsx("div", { className: "p-3 bg-pink-500/10 text-pink-400 rounded-xl border border-pink-500/20", children: _jsx(Layers, { className: "w-6 h-6" }) })] }), _jsxs("div", { className: "p-5 bg-[#111827] border border-gray-800/80 rounded-2xl flex items-center justify-between", children: [_jsxs("div", { children: [_jsx("p", { className: "text-xs text-gray-400 font-bold uppercase tracking-wider", children: "Aktif di Kiosk" }), _jsx("h4", { className: "text-2xl font-black text-emerald-400 mt-1", children: templates.filter((t) => t.isActive !== false).length })] }), _jsx("div", { className: "p-3 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20", children: _jsx(CheckCircle2, { className: "w-6 h-6" }) })] }), _jsxs("div", { className: "p-5 bg-[#111827] border border-gray-800/80 rounded-2xl flex items-center justify-between", children: [_jsxs("div", { children: [_jsx("p", { className: "text-xs text-gray-400 font-bold uppercase tracking-wider", children: "Nonaktif (Disembunyikan)" }), _jsx("h4", { className: "text-2xl font-black text-gray-400 mt-1", children: templates.filter((t) => t.isActive === false).length })] }), _jsx("div", { className: "p-3 bg-gray-800 text-gray-400 rounded-xl border border-gray-700", children: _jsx(X, { className: "w-6 h-6" }) })] })] }), _jsxs("div", { className: "p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-4", children: [_jsxs("div", { className: "flex items-center gap-3 border-b border-gray-800 pb-4", children: [_jsx("div", { className: "p-2.5 rounded-xl bg-pink-500/10 text-pink-400 border border-pink-500/20", children: _jsx(Upload, { className: "w-5 h-5" }) }), _jsxs("div", { children: [_jsx("h3", { className: "text-base font-bold text-white", children: "Upload Template Strip Foto Baru (New Template)" }), _jsx("p", { className: "text-xs text-gray-400", children: "Format PNG transparan atau green screen Chroma-Key (#00FF00) ukuran 1333x1999 piksel" })] })] }), templateUploadMessage && (_jsxs("div", { className: "p-4 bg-emerald-950/60 border border-emerald-500/50 rounded-2xl text-emerald-300 text-xs font-semibold animate-fade-in flex items-center gap-2", children: [_jsx(CheckCircle2, { className: "w-5 h-5 text-emerald-400 shrink-0" }), _jsx("span", { children: templateUploadMessage })] })), _jsxs("form", { onSubmit: handleUploadTemplate, className: "space-y-4", children: [_jsxs("div", { className: "grid grid-cols-1 md:grid-cols-2 gap-4", children: [_jsxs("div", { children: [_jsx("label", { className: "text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2", children: "Nama / Judul Template" }), _jsx("input", { type: "text", placeholder: "Contoh: Elegant Vintage Floral Strip", value: templateTitle, onChange: (e) => setTemplateTitle(e.target.value), className: "w-full px-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-xs focus:outline-none focus:border-pink-500" })] }), _jsxs("div", { children: [_jsx("label", { className: "text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2", children: "Jumlah Pose Pengambilan" }), _jsxs("select", { value: templatePoseCount, onChange: (e) => setTemplatePoseCount(parseInt(e.target.value) || 3), className: "w-full px-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-xs font-semibold focus:outline-none focus:border-pink-500 cursor-pointer", children: [_jsx("option", { value: 3, children: "3 Pose (Standar 3 Kotak per strip)" }), _jsx("option", { value: 4, children: "4 Pose (4 Kotak per strip)" })] })] })] }), _jsxs("div", { children: [_jsx("label", { className: "text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2", children: "Pilih File PNG Transparan (1333x1999 px)" }), _jsx("input", { type: "file", accept: "image/png", onChange: (e) => {
                                                                        if (e.target.files && e.target.files[0]) {
                                                                            const file = e.target.files[0];
                                                                            setTemplateFile(file);
                                                                            const url = URL.createObjectURL(file);
                                                                            setTemplateFilePreview(url);
                                                                        }
                                                                        else {
                                                                            setTemplateFile(null);
                                                                            setTemplateFilePreview(null);
                                                                        }
                                                                    }, className: "w-full px-4 py-3 bg-[#161F30] border border-dashed border-gray-700 rounded-xl text-gray-300 text-xs file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-pink-600 file:text-white hover:file:bg-pink-500 cursor-pointer" })] }), templateFilePreview && (_jsxs("div", { className: "p-3 bg-[#161F30] border border-gray-800 rounded-2xl flex items-center gap-4 animate-fade-in", children: [_jsx("img", { src: templateFilePreview, alt: "Preview Upload", className: "w-16 h-24 object-contain rounded-lg bg-black/60 p-1 border border-gray-700 shrink-0" }), _jsxs("div", { className: "text-xs", children: [_jsx("p", { className: "font-bold text-white", children: templateFile?.name }), _jsxs("p", { className: "text-gray-400 mt-0.5", children: ["Ukuran: ", templateFile ? (templateFile.size / 1024 / 1024).toFixed(2) : 0, " MB"] }), _jsx("p", { className: "text-pink-400 text-[11px] mt-1", children: "Slot foto akan dideteksi secara otomatis oleh AI Smart Inspector saat tombol ditekan." })] })] })), _jsxs("button", { type: "submit", disabled: isUploadingTemplate || !templateFile, className: "px-6 py-3 bg-gradient-to-r from-pink-600 to-rose-500 hover:from-pink-500 hover:to-rose-400 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-pink-600/30 flex items-center gap-2 cursor-pointer", children: [isUploadingTemplate ? (_jsx("div", { className: "w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" })) : (_jsx(Upload, { className: "w-4 h-4" })), _jsx("span", { children: "Proses & Simpan Template" })] })] })] }), _jsxs("div", { className: "space-y-4", children: [_jsxs("div", { className: "flex flex-col sm:flex-row sm:items-center justify-between gap-3", children: [_jsxs("h3", { className: "text-sm font-bold uppercase tracking-wider text-gray-300", children: ["Daftar Template Tersedia (", templates.length, ")"] }), _jsxs("div", { className: "flex bg-[#161F30] p-1 rounded-xl border border-gray-800 text-xs font-bold gap-1", children: [_jsxs("button", { type: "button", onClick: () => setTemplateFilter('all'), className: `px-3 py-1.5 rounded-lg transition-all cursor-pointer ${templateFilter === 'all'
                                                                        ? 'bg-pink-600 text-white shadow-md'
                                                                        : 'text-gray-400 hover:text-white'}`, children: ["Semua (", templates.length, ")"] }), _jsxs("button", { type: "button", onClick: () => setTemplateFilter('active'), className: `px-3 py-1.5 rounded-lg transition-all cursor-pointer ${templateFilter === 'active'
                                                                        ? 'bg-emerald-600 text-white shadow-md'
                                                                        : 'text-gray-400 hover:text-white'}`, children: ["\uD83D\uDFE2 Aktif (", templates.filter((t) => t.isActive !== false).length, ")"] }), _jsxs("button", { type: "button", onClick: () => setTemplateFilter('inactive'), className: `px-3 py-1.5 rounded-lg transition-all cursor-pointer ${templateFilter === 'inactive'
                                                                        ? 'bg-gray-700 text-white shadow-md'
                                                                        : 'text-gray-400 hover:text-white'}`, children: ["\u26AA Nonaktif (", templates.filter((t) => t.isActive === false).length, ")"] })] })] }), templates.filter((tpl) => {
                                                    if (templateFilter === 'active')
                                                        return tpl.isActive !== false;
                                                    if (templateFilter === 'inactive')
                                                        return tpl.isActive === false;
                                                    return true;
                                                }).length === 0 ? (_jsx("div", { className: "p-12 text-center bg-[#111827] border border-gray-800 rounded-3xl text-gray-400 text-xs", children: "Tidak ada template pada filter ini." })) : (_jsx("div", { className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5", children: templates
                                                        .filter((tpl) => {
                                                        if (templateFilter === 'active')
                                                            return tpl.isActive !== false;
                                                        if (templateFilter === 'inactive')
                                                            return tpl.isActive === false;
                                                        return true;
                                                    })
                                                        .map((tpl) => {
                                                        const isActive = tpl.isActive !== false;
                                                        return (_jsxs("div", { className: `p-4 bg-[#111827] border rounded-3xl flex flex-col justify-between space-y-4 shadow-xl transition-all ${isActive
                                                                ? 'border-gray-800/80 hover:border-pink-500/50'
                                                                : 'border-dashed border-gray-800/60 opacity-60 hover:opacity-100'}`, children: [_jsxs("div", { className: "flex gap-4 items-start", children: [_jsxs("div", { className: "relative shrink-0", children: [_jsx("img", { src: getApiUrl(`/api/templates/${tpl.id}/preview`), alt: tpl.title, className: "w-24 h-36 object-contain rounded-xl bg-black/60 p-1 border border-gray-800 shadow", onError: (e) => {
                                                                                        // Fallback placeholder if image load fails
                                                                                        e.target.style.opacity = '0.5';
                                                                                    } }), _jsx("span", { className: `absolute top-1.5 left-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded shadow ${isActive
                                                                                        ? 'bg-emerald-500/90 text-white'
                                                                                        : 'bg-gray-700/90 text-gray-300'}`, children: isActive ? 'Aktif' : 'Off' })] }), _jsxs("div", { className: "flex-1 overflow-hidden", children: [_jsx("div", { className: "flex items-center justify-between gap-1", children: _jsx("h4", { className: "text-sm font-bold text-white truncate", title: tpl.title, children: tpl.title }) }), _jsx("div", { className: "mt-1.5 flex flex-wrap gap-1", children: _jsxs("span", { className: "text-[10px] bg-pink-500/10 text-pink-400 border border-pink-500/20 px-2 py-0.5 rounded-md font-mono font-bold", children: [tpl.poseCount, " Pose (", tpl.allSlots?.length || 0, " Slots)"] }) }), _jsxs("p", { className: "text-[10px] text-gray-400 font-mono mt-2", children: [tpl.canvasWidth, "x", tpl.canvasHeight, " px"] }), _jsx("p", { className: "text-[10px] text-gray-500 truncate mt-0.5", title: tpl.filename, children: tpl.filename }), _jsx("div", { className: "mt-2.5", children: _jsxs("span", { className: `inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg border ${isActive
                                                                                            ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/30'
                                                                                            : 'bg-gray-800 text-gray-400 border-gray-700'}`, children: [_jsx("span", { className: `w-2 h-2 rounded-full ${isActive ? 'bg-emerald-400 animate-pulse' : 'bg-gray-500'}` }), _jsx("span", { children: isActive ? 'Aktif di Kiosk' : 'Nonaktif / Sembunyi' })] }) })] })] }), _jsxs("div", { className: "flex items-center justify-between pt-3 border-t border-gray-800/80", children: [_jsx("button", { type: "button", onClick: () => handleToggleTemplate(tpl.id, isActive), className: `px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${isActive
                                                                                ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                                                                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20'}`, children: isActive ? (_jsxs(_Fragment, { children: [_jsx(X, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Nonaktifkan" })] })) : (_jsxs(_Fragment, { children: [_jsx(CheckCircle2, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Aktifkan" })] })) }), _jsxs("button", { type: "button", onClick: () => handleDeleteTemplate(tpl.id, tpl.title), className: "p-2 text-gray-400 hover:text-rose-400 hover:bg-rose-950/40 rounded-xl transition-all cursor-pointer border border-transparent hover:border-rose-500/20 flex items-center gap-1 text-xs font-semibold", title: "Hapus Template", children: [_jsx(Trash2, { className: "w-4 h-4" }), _jsx("span", { className: "hidden sm:inline", children: "Hapus" })] })] })] }, tpl.id));
                                                    }) }))] })] })), activeTab === 'transactions' && (_jsxs("div", { className: "space-y-6 animate-fade-in", children: [_jsxs("div", { className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4", children: [_jsxs("div", { className: "p-5 bg-[#111827] border border-gray-800/80 rounded-2xl", children: [_jsx("span", { className: "text-[11px] text-gray-400 font-bold uppercase tracking-wider block mb-1", children: "Total Omzet (Settle)" }), _jsxs("div", { className: "text-2xl font-display font-black text-emerald-400 font-mono", children: ["Rp ", (transactionStats?.totalGrossAmount ?? 0).toLocaleString('id-ID')] })] }), _jsxs("div", { className: "p-5 bg-[#111827] border border-gray-800/80 rounded-2xl", children: [_jsx("span", { className: "text-[11px] text-gray-400 font-bold uppercase tracking-wider block mb-1", children: "Transaksi Selesai" }), _jsxs("div", { className: "text-2xl font-display font-black text-white font-mono", children: [(transactionStats?.paidCount ?? 0), " Sesi"] })] }), _jsxs("div", { className: "p-5 bg-[#111827] border border-gray-800/80 rounded-2xl", children: [_jsx("span", { className: "text-[11px] text-gray-400 font-bold uppercase tracking-wider block mb-1", children: "Voucher / Kasir Bypass" }), _jsxs("div", { className: "text-2xl font-display font-black text-pink-400 font-mono", children: [(transactionStats?.voucherCount ?? 0), " Sesi"] })] }), _jsxs("div", { className: "p-5 bg-[#111827] border border-gray-800/80 rounded-2xl", children: [_jsx("span", { className: "text-[11px] text-gray-400 font-bold uppercase tracking-wider block mb-1", children: "Total Upaya Transaksi" }), _jsx("div", { className: "text-2xl font-display font-black text-gray-300 font-mono", children: (transactionStats?.totalTransactions ?? transactions.length) })] })] }), _jsxs("div", { className: "p-4 bg-[#111827] border border-gray-800/80 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4", children: [_jsxs("div", { className: "flex items-center gap-2 w-full md:w-auto", children: [_jsxs("div", { className: "relative flex-1 md:w-64", children: [_jsx(Search, { className: "w-4 h-4 text-gray-400 absolute left-3 top-3" }), _jsx("input", { type: "text", placeholder: "Cari Order / Sesi ID...", value: txSearch, onChange: (e) => setTxSearch(e.target.value), className: "w-full pl-9 pr-4 py-2 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-xs focus:outline-none focus:border-pink-500" })] }), _jsxs("select", { value: txFilterStatus, onChange: (e) => setTxFilterStatus(e.target.value), className: "px-3 py-2 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-xs font-semibold focus:outline-none focus:border-pink-500", children: [_jsx("option", { value: "ALL", children: "Semua Status" }), _jsx("option", { value: "PAID", children: "PAID (Sukses)" }), _jsx("option", { value: "PENDING", children: "PENDING" }), _jsx("option", { value: "VOUCHER", children: "VOUCHER" }), _jsx("option", { value: "CANCELLED", children: "CANCELLED" })] })] }), _jsxs("a", { href: getApiUrl('/api/admin/transactions?export=csv'), target: "_blank", rel: "noreferrer", className: "px-4 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700/80 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer", children: [_jsx(Download, { className: "w-4 h-4 text-pink-400" }), _jsx("span", { children: "Download Laporan CSV" })] })] }), _jsx("div", { className: "bg-[#111827] border border-gray-800/80 rounded-3xl overflow-hidden shadow-lg", children: _jsx("div", { className: "overflow-x-auto", children: _jsxs("table", { className: "w-full text-left text-xs", children: [_jsx("thead", { className: "bg-[#161F30] text-gray-400 uppercase font-mono tracking-wider border-b border-gray-800", children: _jsxs("tr", { children: [_jsx("th", { className: "py-3 px-4", children: "Waktu" }), _jsx("th", { className: "py-3 px-4", children: "Order ID" }), _jsx("th", { className: "py-3 px-4", children: "Session ID" }), _jsx("th", { className: "py-3 px-4", children: "Provider" }), _jsx("th", { className: "py-3 px-4", children: "Nominal" }), _jsx("th", { className: "py-3 px-4", children: "Status" })] }) }), _jsx("tbody", { className: "divide-y divide-gray-800/60 font-mono", children: filteredTransactions.length === 0 ? (_jsx("tr", { children: _jsx("td", { colSpan: 6, className: "py-8 text-center text-gray-500 italic", children: "Tidak ada riwayat transaksi yang cocok." }) })) : (filteredTransactions.map((tx) => (_jsxs("tr", { className: "hover:bg-[#161F30]/40 transition-colors", children: [_jsx("td", { className: "py-3 px-4 text-gray-400", children: new Date(tx.paidAt || tx.expiresAt).toLocaleTimeString('id-ID') }), _jsx("td", { className: "py-3 px-4 font-bold text-white", children: tx.orderId }), _jsx("td", { className: "py-3 px-4 text-gray-400 truncate max-w-[120px]", children: tx.sessionId }), _jsx("td", { className: "py-3 px-4 uppercase text-gray-400", children: tx.provider }), _jsxs("td", { className: "py-3 px-4 text-emerald-400 font-bold", children: ["Rp ", (tx.amount ?? 0).toLocaleString('id-ID')] }), _jsx("td", { className: "py-3 px-4", children: _jsx("span", { className: `px-2.5 py-1 rounded-lg text-[10px] font-bold ${tx.status === 'PAID'
                                                                                ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/40'
                                                                                : tx.status === 'VOUCHER'
                                                                                    ? 'bg-purple-950/60 text-purple-400 border border-purple-500/40'
                                                                                    : tx.status === 'PENDING'
                                                                                        ? 'bg-amber-950/60 text-amber-400 border border-amber-500/40'
                                                                                        : 'bg-rose-950/60 text-rose-400 border border-rose-500/40'}`, children: tx.status }) })] }, tx.orderId)))) })] }) }) })] })), activeTab === 'gallery' && (_jsxs("div", { className: "space-y-6 animate-fade-in", children: [_jsxs("div", { className: "grid grid-cols-2 md:grid-cols-4 gap-4", children: [_jsxs("div", { className: "p-4 bg-[#111827] border border-gray-800/80 rounded-2xl flex items-center gap-3", children: [_jsx("div", { className: "p-3 rounded-xl bg-pink-500/10 text-pink-400 border border-pink-500/20", children: _jsx(Images, { className: "w-5 h-5" }) }), _jsxs("div", { children: [_jsx("p", { className: "text-[11px] text-gray-400 font-medium", children: "Total Sesi Foto" }), _jsx("p", { className: "text-xl font-bold font-mono text-white", children: photoSessions.length })] })] }), _jsxs("div", { className: "p-4 bg-[#111827] border border-gray-800/80 rounded-2xl flex items-center gap-3", children: [_jsx("div", { className: "p-3 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20", children: _jsx(Layers, { className: "w-5 h-5" }) }), _jsxs("div", { children: [_jsx("p", { className: "text-[11px] text-gray-400 font-medium", children: "Dengan Strip 4x6" }), _jsx("p", { className: "text-xl font-bold font-mono text-cyan-400", children: photoSessions.filter((s) => s.hasPrint || s.hasStrip).length })] })] }), _jsxs("div", { className: "p-4 bg-[#111827] border border-gray-800/80 rounded-2xl flex items-center gap-3", children: [_jsx("div", { className: "p-3 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20", children: _jsx(Film, { className: "w-5 h-5" }) }), _jsxs("div", { children: [_jsx("p", { className: "text-[11px] text-gray-400 font-medium", children: "Video Boomerang" }), _jsx("p", { className: "text-xl font-bold font-mono text-amber-400", children: photoSessions.filter((s) => s.hasBoomerang).length })] })] }), _jsxs("div", { className: "p-4 bg-[#111827] border border-gray-800/80 rounded-2xl flex items-center gap-3", children: [_jsx("div", { className: "p-3 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20", children: _jsx(Camera, { className: "w-5 h-5" }) }), _jsxs("div", { children: [_jsx("p", { className: "text-[11px] text-gray-400 font-medium", children: "Total Pose Tersimpan" }), _jsx("p", { className: "text-xl font-bold font-mono text-emerald-400", children: photoSessions.reduce((acc, s) => acc + s.poseCount, 0) })] })] })] }), reprintMessage && (_jsxs("div", { className: "p-4 bg-pink-950/40 border border-pink-500/40 rounded-2xl flex items-center justify-between text-xs text-pink-300 animate-fade-in shadow-lg", children: [_jsxs("div", { className: "flex items-center gap-2", children: [_jsx(Printer, { className: "w-4 h-4 text-pink-400 shrink-0" }), _jsx("span", { children: reprintMessage })] }), _jsx("button", { onClick: () => setReprintMessage(null), className: "text-pink-400 hover:text-white cursor-pointer", children: _jsx(X, { className: "w-4 h-4" }) })] })), _jsxs("div", { className: "flex flex-col md:flex-row items-center justify-between gap-3 bg-[#111827] p-4 rounded-2xl border border-gray-800/80", children: [_jsxs("div", { className: "flex-1 w-full flex items-center gap-2 bg-[#161F30] px-3.5 py-2 rounded-xl border border-gray-800", children: [_jsx(Search, { className: "w-4 h-4 text-gray-400 shrink-0" }), _jsx("input", { type: "text", placeholder: "Cari ID Sesi (contoh: mwvudlac) atau tanggal...", value: photoSearch, onChange: (e) => setPhotoSearch(e.target.value), className: "w-full bg-transparent text-xs text-gray-200 focus:outline-none placeholder-gray-500 font-mono" }), photoSearch && (_jsx("button", { onClick: () => setPhotoSearch(''), className: "text-gray-400 hover:text-white cursor-pointer", children: _jsx(X, { className: "w-3.5 h-3.5" }) }))] }), _jsxs("div", { className: "flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0", children: [_jsxs("button", { onClick: () => setPhotoFilter('ALL'), className: `px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${photoFilter === 'ALL'
                                                                ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                                                                : 'bg-[#161F30] text-gray-400 hover:text-white border border-gray-800'}`, children: ["Semua (", photoSessions.length, ")"] }), _jsxs("button", { onClick: () => setPhotoFilter('PRINT'), className: `px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${photoFilter === 'PRINT'
                                                                ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                                                                : 'bg-[#161F30] text-gray-400 hover:text-white border border-gray-800'}`, children: ["Strip Foto (", photoSessions.filter((s) => s.hasPrint || s.hasStrip).length, ")"] }), _jsxs("button", { onClick: () => setPhotoFilter('BOOMERANG'), className: `px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${photoFilter === 'BOOMERANG'
                                                                ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                                                                : 'bg-[#161F30] text-gray-400 hover:text-white border border-gray-800'}`, children: ["Boomerang (", photoSessions.filter((s) => s.hasBoomerang).length, ")"] }), _jsx("button", { onClick: fetchPhotoHistory, disabled: isLoadingPhotos, className: "p-2 bg-[#161F30] hover:bg-gray-800 text-gray-300 border border-gray-800 rounded-xl transition-all cursor-pointer shrink-0", title: "Refresh Log Foto", children: _jsx(RefreshCw, { className: `w-4 h-4 ${isLoadingPhotos ? 'animate-spin text-pink-400' : ''}` }) })] })] }), photoSessions.length === 0 ? (_jsxs("div", { className: "p-12 text-center bg-[#111827] border border-gray-800/80 rounded-3xl space-y-3", children: [_jsx(Images, { className: "w-12 h-12 text-gray-600 mx-auto" }), _jsx("p", { className: "text-gray-300 text-sm font-bold", children: "Belum ada histori sesi foto" }), _jsx("p", { className: "text-gray-500 text-xs", children: "Foto dan video yang diambil oleh pengunjung kiosk akan otomatis tersimpan dan terarsip di sini." })] })) : (_jsx("div", { className: "grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4", children: photoSessions
                                                .filter((s) => {
                                                const matchSearch = photoSearch === '' ||
                                                    s.sessionId.toLowerCase().includes(photoSearch.toLowerCase()) ||
                                                    new Date(s.createdAt).toLocaleDateString('id-ID').includes(photoSearch);
                                                if (!matchSearch)
                                                    return false;
                                                if (photoFilter === 'PRINT')
                                                    return s.hasPrint || s.hasStrip;
                                                if (photoFilter === 'BOOMERANG')
                                                    return s.hasBoomerang;
                                                return true;
                                            })
                                                .map((session) => (_jsxs("div", { className: "bg-[#111827] border border-gray-800/80 rounded-2xl overflow-hidden hover:border-pink-500/50 transition-all flex flex-col group shadow-lg", children: [_jsxs("div", { onClick: () => {
                                                            setSelectedSession(session);
                                                            setSelectedMediaMode(session.hasPrint ? 'print' : (session.hasStrip ? 'strip' : 'poses'));
                                                        }, className: "aspect-[2/3] bg-black/60 relative overflow-hidden cursor-pointer flex items-center justify-center", children: [session.thumbUrl ? (_jsx("img", { src: getApiUrl(session.thumbUrl), alt: `Sesi ${session.sessionId}`, loading: "lazy", className: "w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" })) : (_jsxs("div", { className: "flex flex-col items-center gap-2 text-gray-600", children: [_jsx(Images, { className: "w-8 h-8" }), _jsx("span", { className: "text-[10px]", children: "No Thumbnail" })] })), _jsx("div", { className: "absolute top-2 left-2 flex flex-col gap-1", children: _jsx("span", { className: "px-2 py-0.5 bg-black/75 backdrop-blur-md rounded-md text-[10px] font-mono font-bold text-gray-200 border border-white/10 shadow", children: new Date(session.createdAt).toLocaleDateString('id-ID', {
                                                                        day: '2-digit',
                                                                        month: 'short',
                                                                    }) }) }), _jsxs("div", { className: "absolute top-2 right-2 flex flex-col gap-1 items-end", children: [session.hasPrint && (_jsx("span", { className: "px-2 py-0.5 bg-pink-600/90 text-white rounded-md text-[9px] font-bold shadow", children: "4x6 Strip" })), session.hasBoomerang && (_jsxs("span", { className: "px-2 py-0.5 bg-amber-500/90 text-black rounded-md text-[9px] font-bold shadow flex items-center gap-0.5", children: [_jsx(Film, { className: "w-2.5 h-2.5" }), " MP4"] })), session.poseCount > 0 && (_jsxs("span", { className: "px-2 py-0.5 bg-cyan-600/90 text-white rounded-md text-[9px] font-bold shadow", children: [session.poseCount, " Pose"] }))] }), _jsx("div", { className: "absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center", children: _jsxs("span", { className: "px-3 py-1.5 bg-pink-600/90 text-white text-xs font-bold rounded-xl shadow-lg flex items-center gap-1.5 transform translate-y-2 group-hover:translate-y-0 transition-transform", children: [_jsx(Eye, { className: "w-3.5 h-3.5" }), " Buka Detail"] }) })] }), _jsxs("div", { className: "p-3 bg-[#0E1424] border-t border-gray-800/80 flex flex-col gap-2", children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsx("span", { className: "font-mono text-xs font-bold text-pink-400 truncate max-w-[140px]", children: session.sessionId }), _jsx("span", { className: "text-[10px] text-gray-400 font-mono", children: new Date(session.createdAt).toLocaleTimeString('id-ID', {
                                                                            hour: '2-digit',
                                                                            minute: '2-digit',
                                                                        }) })] }), _jsxs("div", { className: "grid grid-cols-2 gap-1.5 pt-1", children: [session.hasPrint ? (_jsxs("button", { onClick: () => handleReprintSession(session.sessionId), disabled: isReprinting, className: "py-1.5 px-2 bg-[#161F30] hover:bg-pink-950/60 hover:text-pink-300 text-gray-300 border border-gray-700/60 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer", title: "Cetak Ulang Strip Foto ke Printer Kiosk", children: [_jsx(Printer, { className: "w-3 h-3 text-pink-400" }), _jsx("span", { children: "Cetak Ulang" })] })) : (_jsx("div", { className: "py-1.5 px-2 text-[10px] text-gray-500 text-center font-mono", children: "Non-cetak" })), _jsxs("a", { href: getApiUrl(`/share/${session.sessionId}`), target: "_blank", rel: "noreferrer", className: "py-1.5 px-2 bg-[#161F30] hover:bg-gray-800 text-gray-300 border border-gray-700/60 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer text-center", title: "Buka Halaman Mobile QR Tamu", children: [_jsx(ExternalLink, { className: "w-3 h-3 text-cyan-400" }), _jsx("span", { children: "QR Tamu" })] })] })] })] }, session.sessionId))) })), selectedSession && (_jsx("div", { className: "fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 md:p-6 animate-fade-in", children: _jsxs("div", { className: "bg-[#0D121F] border border-gray-800 rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl", children: [_jsxs("div", { className: "px-6 py-4 bg-[#111827] border-b border-gray-800 flex items-center justify-between shrink-0", children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx("div", { className: "p-2 bg-pink-500/10 rounded-xl text-pink-400 border border-pink-500/20", children: _jsx(Images, { className: "w-5 h-5" }) }), _jsxs("div", { children: [_jsxs("div", { className: "flex items-center gap-2", children: [_jsxs("h3", { className: "text-sm font-bold text-white", children: ["Sesi ", selectedSession.sessionId] }), _jsx("button", { onClick: () => copyToClipboard(selectedSession.sessionId), className: "p-1 hover:text-pink-400 text-gray-400 transition-colors cursor-pointer", title: "Salin Session ID", children: _jsx(Copy, { className: "w-3.5 h-3.5" }) })] }), _jsxs("p", { className: "text-[11px] text-gray-400 font-mono", children: ["Waktu Pengambilan:", ' ', selectedSession?.createdAt
                                                                                        ? new Date(selectedSession.createdAt).toLocaleString('id-ID', {
                                                                                            dateStyle: 'full',
                                                                                            timeStyle: 'short',
                                                                                        })
                                                                                        : '-'] })] })] }), _jsx("button", { onClick: () => setSelectedSession(null), className: "p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-xl transition-all cursor-pointer", children: _jsx(X, { className: "w-5 h-5" }) })] }), _jsxs("div", { className: "px-6 py-2.5 bg-[#0A0E18] border-b border-gray-800/80 flex items-center gap-2 overflow-x-auto shrink-0", children: [selectedSession.hasPrint && (_jsx("button", { onClick: () => setSelectedMediaMode('print'), className: `px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${selectedMediaMode === 'print'
                                                                    ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                                                                    : 'text-gray-400 hover:text-white bg-gray-800/40'}`, children: "Cetak 4x6 2-Up" })), selectedSession.hasStrip && (_jsx("button", { onClick: () => setSelectedMediaMode('strip'), className: `px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${selectedMediaMode === 'strip'
                                                                    ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                                                                    : 'text-gray-400 hover:text-white bg-gray-800/40'}`, children: "Strip Tunggal" })), selectedSession.poses.length > 0 && (_jsxs("button", { onClick: () => setSelectedMediaMode('poses'), className: `px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${selectedMediaMode === 'poses'
                                                                    ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                                                                    : 'text-gray-400 hover:text-white bg-gray-800/40'}`, children: ["Pose Individual HD (", selectedSession.poses.length, ")"] })), selectedSession.hasBoomerang && (_jsx("button", { onClick: () => setSelectedMediaMode('boomerang'), className: `px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${selectedMediaMode === 'boomerang'
                                                                    ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                                                                    : 'text-gray-400 hover:text-white bg-gray-800/40'}`, children: "Video Boomerang" }))] }), _jsxs("div", { className: "flex-1 p-6 overflow-y-auto flex items-center justify-center bg-[#070B14]", children: [selectedMediaMode === 'print' && selectedSession.printUrl && (_jsxs("div", { className: "flex flex-col items-center gap-4 max-h-full", children: [_jsx("img", { src: getApiUrl(selectedSession.printUrl), alt: "Print 4x6 2-Up", className: "max-h-[55vh] object-contain rounded-xl border border-gray-800 shadow-2xl" }), _jsx("div", { className: "flex items-center gap-3", children: _jsxs("a", { href: getApiUrl(selectedSession.printUrl), download: `print_4x6_${selectedSession.sessionId}.jpg`, className: "px-4 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700 rounded-xl text-xs font-bold transition-all flex items-center gap-2", children: [_jsx(Download, { className: "w-3.5 h-3.5 text-pink-400" }), " Unduh File Cetak 4x6"] }) })] })), selectedMediaMode === 'strip' && selectedSession.stripUrl && (_jsxs("div", { className: "flex flex-col items-center gap-4 max-h-full", children: [_jsx("img", { src: getApiUrl(selectedSession.stripUrl), alt: "Photo Strip", className: "max-h-[55vh] object-contain rounded-xl border border-gray-800 shadow-2xl" }), _jsx("div", { className: "flex items-center gap-3", children: _jsxs("a", { href: getApiUrl(selectedSession.stripUrl), download: `strip_${selectedSession.sessionId}.jpg`, className: "px-4 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700 rounded-xl text-xs font-bold transition-all flex items-center gap-2", children: [_jsx(Download, { className: "w-3.5 h-3.5 text-pink-400" }), " Unduh Strip Foto"] }) })] })), selectedMediaMode === 'poses' && (_jsx("div", { className: "w-full", children: _jsx("div", { className: "grid grid-cols-2 md:grid-cols-3 gap-4", children: selectedSession.poses.map((poseUrl, idx) => (_jsxs("div", { className: "bg-[#111827] p-2.5 rounded-2xl border border-gray-800 flex flex-col gap-2", children: [_jsxs("div", { className: "aspect-[3/2] bg-black rounded-xl overflow-hidden relative flex items-center justify-center", children: [_jsx("img", { src: getApiUrl(poseUrl), alt: `Pose ${idx + 1}`, className: "w-full h-full object-cover" }), _jsxs("span", { className: "absolute top-1.5 left-1.5 px-2 py-0.5 bg-black/75 rounded text-[10px] font-bold text-white shadow", children: ["Pose ", idx + 1] })] }), _jsxs("a", { href: getApiUrl(poseUrl), download: `pose_${idx + 1}_${selectedSession.sessionId}.jpg`, className: "w-full py-1.5 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700 rounded-lg text-xs font-bold text-center flex items-center justify-center gap-1.5 transition-all", children: [_jsx(Download, { className: "w-3 h-3 text-cyan-400" }), " Unduh Pose ", idx + 1] })] }, idx))) }) })), selectedMediaMode === 'boomerang' && selectedSession.boomerangMp4Url && (_jsxs("div", { className: "flex flex-col items-center gap-4 max-h-full", children: [_jsx("div", { className: "aspect-[2/3] max-h-[50vh] bg-black rounded-2xl overflow-hidden border border-gray-800 shadow-2xl", children: _jsx("video", { src: getApiUrl(selectedSession.boomerangMp4Url), autoPlay: true, loop: true, muted: true, playsInline: true, controls: true, className: "w-full h-full object-cover" }) }), _jsxs("div", { className: "flex items-center gap-3", children: [_jsxs("a", { href: getApiUrl(selectedSession.boomerangMp4Url), download: `boomerang_${selectedSession.sessionId}.mp4`, className: "px-4 py-2 bg-gradient-to-r from-yellow-500 to-amber-600 text-white rounded-xl text-xs font-bold shadow-lg flex items-center gap-2", children: [_jsx(Download, { className: "w-3.5 h-3.5" }), " Unduh MP4"] }), selectedSession.boomerangGifUrl && (_jsxs("a", { href: getApiUrl(selectedSession.boomerangGifUrl), download: `boomerang_${selectedSession.sessionId}.gif`, className: "px-4 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700 rounded-xl text-xs font-bold flex items-center gap-2", children: [_jsx(Download, { className: "w-3.5 h-3.5" }), " Unduh GIF"] }))] })] }))] }), _jsxs("div", { className: "px-6 py-4 bg-[#111827] border-t border-gray-800 flex items-center justify-between shrink-0", children: [_jsx("div", { className: "flex items-center gap-2", children: _jsxs("a", { href: getApiUrl(`/share/${selectedSession.sessionId}`), target: "_blank", rel: "noreferrer", className: "px-4 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700 rounded-xl text-xs font-bold flex items-center gap-2 transition-all", children: [_jsx(ExternalLink, { className: "w-3.5 h-3.5 text-cyan-400" }), " Buka Halaman Mobile Tamu"] }) }), _jsxs("div", { className: "flex items-center gap-3", children: [selectedSession.hasPrint && (_jsxs("button", { onClick: () => handleReprintSession(selectedSession.sessionId), disabled: isReprinting, className: "px-5 py-2.5 bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-pink-600/30 flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50", children: [_jsx(Printer, { className: "w-4 h-4" }), _jsx("span", { children: isReprinting ? 'Mengirim ke Printer...' : 'Cetak Ulang Sesi Ini' })] })), _jsx("button", { onClick: () => setSelectedSession(null), className: "px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl text-xs font-bold cursor-pointer transition-all", children: "Tutup" })] })] })] }) }))] })), activeTab === 'hardware' && (_jsxs("div", { className: "space-y-6 animate-fade-in", children: [_jsxs("div", { className: "p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-4", children: [_jsxs("div", { className: "flex items-center justify-between border-b border-gray-800 pb-4", children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx("div", { className: "p-2.5 rounded-xl bg-pink-500/10 text-pink-400 border border-pink-500/20", children: _jsx(Camera, { className: "w-5 h-5" }) }), _jsxs("div", { children: [_jsx("h3", { className: "text-base font-bold text-white", children: "Kamera DSLR Canon" }), _jsx("p", { className: "text-xs text-gray-400 font-mono", children: cameraStatus?.model || 'Simulated Canon EOS 6D' })] })] }), _jsxs("span", { className: `px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 ${cameraStatus?.connected
                                                                ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-400'
                                                                : 'bg-amber-950/60 border border-amber-500/40 text-amber-400'}`, children: [_jsx("div", { className: `w-2 h-2 rounded-full ${cameraStatus?.connected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}` }), _jsx("span", { children: cameraStatus?.connected ? 'TERHUBUNG' : 'DISCONNECTED' })] })] }), cameraSwitchMessage && (_jsxs("div", { className: "p-4 bg-pink-500/10 border border-pink-500/30 rounded-2xl text-pink-300 text-xs font-semibold animate-fade-in flex items-center gap-2", children: [_jsx(CheckCircle2, { className: "w-4 h-4 shrink-0 text-pink-400" }), _jsx("span", { children: cameraSwitchMessage })] })), _jsxs("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2", children: [_jsxs("button", { type: "button", onClick: () => handleSwitchCameraProvider('mock'), disabled: isSwitchingCamera, className: `py-3 px-4 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${activeProvider === 'mock'
                                                                ? 'bg-gradient-to-r from-pink-600 to-rose-500 text-white shadow-lg shadow-pink-600/30'
                                                                : 'bg-[#161F30] text-gray-400 hover:text-white border border-gray-700/60'}`, children: [isSwitchingCamera && activeProvider === 'mock' && (_jsx("div", { className: "w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" })), _jsx("span", { children: "Gunakan Mock Camera" })] }), _jsxs("button", { type: "button", onClick: () => handleSwitchCameraProvider('gphoto2'), disabled: isSwitchingCamera, className: `py-3 px-4 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${activeProvider === 'gphoto2'
                                                                ? 'bg-gradient-to-r from-pink-600 to-rose-500 text-white shadow-lg shadow-pink-600/30'
                                                                : 'bg-[#161F30] text-gray-400 hover:text-white border border-gray-700/60'}`, children: [isSwitchingCamera && activeProvider === 'gphoto2' && (_jsx("div", { className: "w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" })), _jsx("span", { children: "Gunakan Canon gphoto2" })] })] }), _jsxs("div", { className: "pt-2 flex items-center gap-3", children: [_jsxs("button", { type: "button", onClick: handleTriggerTestShot, className: "px-4 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700/80 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer", children: [_jsx(Camera, { className: "w-3.5 h-3.5 text-pink-400" }), _jsx("span", { children: "Ambil Test Shot" })] }), testShotResult && (_jsx("span", { className: "text-xs text-gray-300 font-mono truncate", children: testShotResult }))] })] }), _jsxs("div", { className: "p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-4", children: [_jsxs("div", { className: "flex items-center justify-between border-b border-gray-800 pb-4", children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx("div", { className: "p-2.5 rounded-xl bg-pink-500/10 text-pink-400 border border-pink-500/20", children: _jsx(Printer, { className: "w-5 h-5" }) }), _jsxs("div", { children: [_jsx("h3", { className: "text-base font-bold text-white", children: "Printer Photo Kiosk" }), settings.dryRunPrinter ? (_jsx("p", { className: "text-xs text-amber-400 font-medium mt-0.5", children: "Virtual Printer Spooler Simulator (Dry-Run Mode)" })) : (printerStatus?.hardwareConnected ?? false) ? (_jsx("p", { className: "text-xs text-emerald-400 font-mono mt-0.5", children: printerStatus?.name || 'Default_Photo_Printer' })) : (_jsx("p", { className: "text-xs text-rose-400 font-medium mt-0.5", children: "Tidak ada printer fisik terdeteksi di sistem OS (macOS/Windows)" }))] })] }), settings.dryRunPrinter ? (_jsxs("span", { className: "px-3 py-1 rounded-xl text-xs font-bold bg-amber-950/60 border border-amber-500/40 text-amber-400 flex items-center gap-1.5", children: [_jsx("div", { className: "w-2 h-2 rounded-full bg-amber-400" }), _jsx("span", { children: "SIMULASI (DRY-RUN)" })] })) : (printerStatus?.hardwareConnected ?? false) ? (_jsxs("span", { className: "px-3 py-1 rounded-xl text-xs font-bold bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 flex items-center gap-1.5", children: [_jsx("div", { className: "w-2 h-2 rounded-full bg-emerald-400 animate-pulse" }), _jsx("span", { children: "TERHUBUNG (ONLINE)" })] })) : (_jsxs("span", { className: "px-3 py-1 rounded-xl text-xs font-bold bg-rose-950/60 border border-rose-500/40 text-rose-400 flex items-center gap-1.5", children: [_jsx("div", { className: "w-2 h-2 rounded-full bg-rose-400" }), _jsx("span", { children: "TERPUTUS (OFFLINE)" })] }))] }), printerStatus?.isHiTiP510S ? (_jsxs("div", { className: "p-3.5 bg-gradient-to-r from-pink-500/10 via-purple-500/10 to-pink-500/10 border border-pink-500/30 rounded-2xl flex items-center justify-between text-xs animate-fade-in shadow-inner", children: [_jsxs("div", { className: "flex items-center gap-2.5", children: [_jsx("div", { className: "p-1.5 bg-pink-500/20 rounded-lg text-pink-400", children: _jsx(Sparkles, { className: "w-4 h-4" }) }), _jsxs("div", { children: [_jsx("p", { className: "font-bold text-pink-300", children: "Profil Khusus HiTi P510S Aktif" }), _jsx("p", { className: "text-[11px] text-gray-400", children: "Plug & Play Siap \u2014 Ukuran 4x6 borderless & 2x6 strip photo cutter siap pakai tanpa setting." })] })] }), _jsx("span", { className: "px-2.5 py-1 bg-pink-500/20 text-pink-300 border border-pink-500/40 rounded-lg font-mono text-[10px] font-bold", children: "Plug & Play Ready" })] })) : null, _jsxs("div", { className: "p-4 bg-[#161F30]/70 border border-gray-800 rounded-2xl flex flex-col gap-2.5", children: [_jsxs("div", { className: "flex items-center justify-between", children: [_jsxs("div", { className: "flex items-center gap-2", children: [_jsx("span", { className: "text-sm font-bold text-white", children: "Sisa Kertas Roll Printer" }), _jsxs("span", { className: "text-xs text-pink-400 font-mono font-bold", children: [printerStatus?.paperRemaining ?? 330, " / ", printerStatus?.rollCapacity ?? 330, " Lembar"] })] }), _jsxs("button", { type: "button", onClick: () => handleResetRoll(330), disabled: isResettingRoll, className: "px-3 py-1 bg-[#161F30] hover:bg-pink-600 hover:text-white text-pink-400 border border-gray-700/60 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50", title: "Reset counter roll kertas baru HiTi P510S ke 330 lembar", children: [_jsx(RotateCcw, { className: `w-3.5 h-3.5 ${isResettingRoll ? 'animate-spin' : ''}` }), _jsx("span", { children: "Reset Roll Baru (330 Lembar)" })] })] }), _jsx("div", { className: "w-full h-2.5 bg-gray-900 rounded-full overflow-hidden border border-gray-800", children: _jsx("div", { className: `h-full transition-all duration-500 ${((printerStatus?.paperRemaining ?? 330) / (printerStatus?.rollCapacity ?? 330)) > 0.3
                                                                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                                                                    : ((printerStatus?.paperRemaining ?? 330) / (printerStatus?.rollCapacity ?? 330)) > 0.1
                                                                        ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                                                                        : 'bg-gradient-to-r from-rose-500 to-red-400'}`, style: {
                                                                    width: `${Math.min(100, Math.max(0, ((printerStatus?.paperRemaining ?? 330) / (printerStatus?.rollCapacity ?? 330)) * 100))}%`,
                                                                } }) }), resetRollMessage && (_jsx("p", { className: "text-xs text-emerald-400 font-medium animate-fade-in", children: resetRollMessage }))] }), printerStatus?.detectedPrinters && printerStatus.detectedPrinters.length > 0 && (_jsxs("div", { className: "p-4 bg-[#161F30]/70 border border-gray-800 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs", children: [_jsxs("div", { children: [_jsx("span", { className: "text-sm font-bold text-white block", children: "Pilihan Perangkat Printer" }), _jsx("span", { className: "text-xs text-gray-400", children: "Sistem otomatis memprioritaskan HiTi P510S saat dicolokkan ke USB" })] }), _jsx("select", { value: printerStatus?.name || settings.printerName, onChange: (e) => handleSelectPrinter(e.target.value), className: "px-3 py-2 bg-[#111827] border border-gray-700 rounded-xl text-xs font-mono text-gray-200 focus:outline-none focus:border-pink-500 font-bold", children: printerStatus.detectedPrinters.map((p) => (_jsxs("option", { value: p, children: [p, " ", /hiti.*p510|p510s/i.test(p) ? '★ (HiTi P510S Auto-Match)' : ''] }, p))) })] })), _jsxs("div", { className: "p-4 bg-[#161F30]/40 border border-gray-800/80 rounded-2xl flex items-start gap-3 text-xs text-gray-400", children: [_jsx("div", { className: "p-2 bg-pink-500/10 rounded-xl text-pink-400 border border-pink-500/20 shrink-0 mt-0.5", children: _jsx(Sparkles, { className: "w-4 h-4" }) }), _jsxs("div", { className: "space-y-1", children: [_jsx("p", { className: "font-bold text-gray-200", children: "Panduan Plug & Play HiTi P510S (Zero Config):" }), _jsxs("p", { className: "leading-relaxed", children: ["Photobooth telah dioptimalkan khusus untuk printer dye-sublimation ", _jsx("strong", { children: "HiTi P510S" }), " dengan ukuran kertas standar ", _jsx("strong", { children: "4x6 inci (10x15 cm) borderless" }), " dan mode komposit 2-Up. Cukup colokkan kabel USB ke komputer kiosk, sistem akan langsung mengenali dan mencetak tanpa perlu konfigurasi manual tambahan."] })] })] }), _jsxs("div", { className: "p-4 bg-[#161F30]/70 border border-gray-800 rounded-2xl flex items-center justify-between", children: [_jsxs("div", { children: [_jsx("span", { className: "text-sm font-bold text-white block", children: "Mode Dry-Run (Simulasi)" }), _jsx("span", { className: "text-xs text-gray-400", children: "Mencegah pemborosan kertas foto asli saat proses testing & development" })] }), _jsx("button", { type: "button", onClick: () => {
                                                                const newDry = !settings.dryRunPrinter;
                                                                const updated = { ...settings, dryRunPrinter: newDry };
                                                                setSettings(updated);
                                                                onSetPrinterDryRun(newDry);
                                                                fetch(getApiUrl('/api/admin/settings'), {
                                                                    method: 'POST',
                                                                    headers: { 'Content-Type': 'application/json' },
                                                                    body: JSON.stringify(updated),
                                                                });
                                                            }, className: `px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${settings.dryRunPrinter
                                                                ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/20'
                                                                : 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'}`, children: settings.dryRunPrinter ? 'DRY RUN AKTIF' : 'CETAK FISIK REAL' })] }), _jsxs("div", { className: "pt-2 flex flex-col gap-2", children: [_jsx("div", { className: "flex items-center gap-3", children: _jsxs("button", { type: "button", onClick: handleTestPrint, disabled: isTestingPrint, className: "px-4 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700/80 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50", children: [_jsx(Printer, { className: "w-3.5 h-3.5 text-pink-400" }), _jsx("span", { children: isTestingPrint ? 'Mengirim Test Print...' : 'Kirim Test Print Page' })] }) }), testPrintResult && (_jsx("div", { className: `p-3 rounded-xl border text-xs font-medium flex items-center gap-2 animate-fade-in ${testPrintResult.success
                                                                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                                                                : 'bg-rose-950/40 border-rose-500/40 text-rose-300'}`, children: _jsx("span", { children: testPrintResult.message }) }))] })] }), _jsx(StorageRetentionCard, { isLight: theme === 'light' })] }))] })] })] }) }));
};
