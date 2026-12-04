import React, { useState, useEffect } from 'react';
import {
  X,
  Camera,
  Printer,
  RotateCcw,
  Check,
  Shield,
  CreditCard,
  Layers,
  DollarSign,
  Settings,
  Upload,
  Trash2,
  RefreshCw,
  Download,
  CheckCircle2,
  Clock,
  Sparkles,
  Plus,
  Play,
  AlertTriangle,
  LayoutDashboard,
  Cpu,
  Copy,
  ExternalLink,
  Search,
  Eye,
  EyeOff,
  LogOut,
  Sliders,
  CheckCircle,
  Smartphone,
  Images,
  Film,
  Sun,
  Moon,
  Tag,
  Percent,
  KeyRound,
  Home,
} from 'lucide-react';
import {
  CameraStatus,
  PrinterStatus,
  ServerSettings,
  QrisTransaction,
  TemplateMetadata,
  PhotoHistorySession,
  VoucherConfig,
  UserAccount,
} from '../../shared/types';
import { copyToClipboard } from '../utils/clipboard';
import { PhotoEzLogo } from './PhotoEzLogo';
import { SuperAdminSubscriptionTab } from './admin/SuperAdminSubscriptionTab';
import { LicensingPairingTab } from './admin/LicensingPairingTab';
import { StorageRetentionCard } from './admin/StorageRetentionCard';
import { AppUpdateCard } from './admin/AppUpdateCard';

interface AdminDashboardProps {
  onClose: () => void;
  onSetCameraProvider: (provider: 'mock' | 'gphoto2' | 'edsdk') => void;
  onSetPrinterDryRun: (dryRun: boolean) => void;
  onTestPrint: () => void;
  onTestShot?: () => void;
  isStandalone?: boolean;
  currentUser?: Omit<UserAccount, 'passwordHash'> | null;
  authToken?: string | null;
  onLogout?: () => void;
  onOpenLanding?: () => void;
}

type AdminTab =
  | 'overview'
  | 'superadmin'
  | 'licensing'
  | 'payment'
  | 'templates'
  | 'transactions'
  | 'gallery'
  | 'hardware';

const DEFAULT_SETTINGS: ServerSettings = {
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

const getApiUrl = (endpoint: string) => {
  if (typeof window !== 'undefined' && window.location.port === '5173') {
    return `http://localhost:4000${endpoint}`;
  }
  return endpoint;
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onClose,
  onSetCameraProvider,
  onSetPrinterDryRun,
  onTestPrint,
  isStandalone = false,
  currentUser = null,
  authToken = null,
  onLogout,
  onOpenLanding,
}) => {
  const [pin, setPin] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(!!currentUser);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [networkInfo, setNetworkInfo] = useState<{ localIp: string; adminUrl: string; kioskUrl: string } | null>(null);
  const [copiedAdminUrl, setCopiedAdminUrl] = useState(false);
  const [appVersion, setAppVersion] = useState<string>('1.0.0');

  // Day Mode / Dark Mode Theme State (Default: Invenza Light Mode)
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('photobooth_admin_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    }
    return 'light';
  });

  const toggleTheme = (newTheme?: 'dark' | 'light') => {
    const next = newTheme || (theme === 'dark' ? 'light' : 'dark');
    setTheme(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('photobooth_admin_theme', next);
    }
  };

  // Hardware Status
  const [cameraStatus, setCameraStatus] = useState<CameraStatus | null>(null);
  const [printerStatus, setPrinterStatus] = useState<PrinterStatus | null>(null);
  const [activeProvider, setActiveProvider] = useState<'mock' | 'gphoto2'>('mock');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [testShotResult, setTestShotResult] = useState<string | null>(null);
  const [isSwitchingCamera, setIsSwitchingCamera] = useState(false);
  const [cameraSwitchMessage, setCameraSwitchMessage] = useState<string | null>(null);
  const [isTestingPrint, setIsTestingPrint] = useState(false);
  const [testPrintResult, setTestPrintResult] = useState<{ success: boolean; message: string } | null>(null);
  const [isResettingRoll, setIsResettingRoll] = useState(false);
  const [resetRollMessage, setResetRollMessage] = useState<string | null>(null);

  // Settings State
  const [settings, setSettings] = useState<ServerSettings>(DEFAULT_SETTINGS);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [settingsSavedMessage, setSettingsSavedMessage] = useState<string | null>(null);
  const [isTestingMidtrans, setIsTestingMidtrans] = useState(false);
  const [testMidtransResult, setTestMidtransResult] = useState<{
    success: boolean;
    message: string;
    orderId?: string;
    amount?: number;
    qrImageUrl?: string;
    qrString?: string;
    qrCodeUrl?: string;
  } | null>(null);
  const [showServerKey, setShowServerKey] = useState(false);

  // Voucher input temporary state
  const [newVoucherCode, setNewVoucherCode] = useState('');
  const [newVoucherType, setNewVoucherType] = useState<'percentage' | 'fixed'>('percentage');
  const [newVoucherValue, setNewVoucherValue] = useState<number>(100);
  const [newVoucherLabel, setNewVoucherLabel] = useState('');

  // Template Manager State
  const [templates, setTemplates] = useState<TemplateMetadata[]>([]);
  const [isUploadingTemplate, setIsUploadingTemplate] = useState(false);
  const [templateFile, setTemplateFile] = useState<File | null>(null);
  const [templateFilePreview, setTemplateFilePreview] = useState<string | null>(null);
  const [templateTitle, setTemplateTitle] = useState('');
  const [templatePoseCount, setTemplatePoseCount] = useState<number>(0); // 0 = Auto-detect
  const [templateStripCount, setTemplateStripCount] = useState<0 | 1 | 2>(0); // 0 = Auto-detect, 1 = 1 Strip 4x6, 2 = 2 Strip 2x6
  const [templateUploadMessage, setTemplateUploadMessage] = useState<string | null>(null);
  const [templateFilter, setTemplateFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [editTemplatePoseCount, setEditTemplatePoseCount] = useState<number>(3);
  const [editTemplateStripCount, setEditTemplateStripCount] = useState<1 | 2>(2);
  const [isSavingTemplateConfig, setIsSavingTemplateConfig] = useState(false);

  // Transactions State
  const [transactions, setTransactions] = useState<QrisTransaction[]>([]);
  const [txSearch, setTxSearch] = useState('');
  const [txFilterStatus, setTxFilterStatus] = useState<'ALL' | 'PAID' | 'PENDING' | 'VOUCHER' | 'CANCELLED'>('ALL');
  const [transactionStats, setTransactionStats] = useState({
    totalTransactions: 0,
    paidCount: 0,
    totalGrossAmount: 0,
    voucherCount: 0,
  });
  const [superAdminSummary, setSuperAdminSummary] = useState({
    totalTenants: 0,
    activeTenants: 0,
    totalLicenses: 0,
    boundDevices: 0,
  });

  // Photo History Gallery State
  const [photoSessions, setPhotoSessions] = useState<PhotoHistorySession[]>([]);
  const [isLoadingPhotos, setIsLoadingPhotos] = useState(false);
  const [photoSearch, setPhotoSearch] = useState('');
  const [photoFilter, setPhotoFilter] = useState<'ALL' | 'PRINT' | 'BOOMERANG'>('ALL');
  const [selectedSession, setSelectedSession] = useState<PhotoHistorySession | null>(null);
  const [selectedMediaMode, setSelectedMediaMode] = useState<'print' | 'strip' | 'poses' | 'boomerang'>('print');
  const [isReprinting, setIsReprinting] = useState(false);
  const [reprintMessage, setReprintMessage] = useState<string | null>(null);

  // Current Clock
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString('id-ID'));

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString('id-ID'));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const correctPin = settings?.adminPin || '1234';

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchStatus = () => {
    setIsRefreshing(true);
    fetch(getApiUrl('/api/health'))
      .then((res) => res.json())
      .then((data) => {
        if (data.camera) {
          setCameraStatus(data.camera);
          if (data.camera.provider) {
            setActiveProvider(data.camera.provider === 'mock' ? 'mock' : 'gphoto2');
          } else if (data.camera.model?.toLowerCase().includes('mock')) {
            setActiveProvider('mock');
          } else if (
            data.camera.model?.toLowerCase().includes('gphoto2') ||
            data.camera.model?.toLowerCase().includes('canon')
          ) {
            setActiveProvider('gphoto2');
          }
        }
        if (data.printer) setPrinterStatus(data.printer);
        if (data.settings) {
          setSettings((prev) => ({ ...prev, ...data.settings }));
        }
      })
      .catch((err) => console.error('Failed to fetch health status:', err))
      .finally(() => setIsRefreshing(false));

    fetch(getApiUrl('/api/network-info'))
      .then((res) => res.json())
      .then((data) => setNetworkInfo(data))
      .catch(() => {});
  };

  const getAuthHeaders = (): Record<string, string> => {
    const token = authToken || (typeof window !== 'undefined' ? localStorage.getItem('photoez_token') : null);
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const fetchSettings = () => {
    fetch(getApiUrl('/api/admin/settings'), { headers: getAuthHeaders() })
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
    fetch(getApiUrl('/api/templates?all=true'), { headers: getAuthHeaders() })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setTemplates(data);
        } else if (data && data.templates && Array.isArray(data.templates)) {
          setTemplates(data.templates);
        }
      })
      .catch((err) => console.error('Gagal mengambil daftar template:', err));
  };

  const fetchTransactions = () => {
    fetch(getApiUrl('/api/admin/transactions'), { headers: getAuthHeaders() })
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
    fetch(getApiUrl('/api/admin/photo-history'), { headers: getAuthHeaders() })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.sessions)) {
          setPhotoSessions(data.sessions);
        }
      })
      .catch((err) => console.error('Gagal mengambil histori foto:', err))
      .finally(() => setIsLoadingPhotos(false));
  };

  const handleReprintSession = async (sessionId: string) => {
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
      } else {
        setReprintMessage(`Gagal cetak: ${data.message || 'Error printer'}`);
      }
    } catch (err: any) {
      setReprintMessage(`Error: ${err?.message || 'Gagal koneksi'}`);
    } finally {
      setIsReprinting(false);
      setTimeout(() => setReprintMessage(null), 5000);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchStatus();
      fetchPhotoHistory();
      if (currentUser?.role === 'SUPER_ADMIN') {
        fetch(getApiUrl('/api/v1/superadmin/tenants'), { headers: getAuthHeaders() })
          .then((r) => r.json())
          .then((d) => {
            if (d.success && Array.isArray(d.tenants)) {
              const tenantsOnly = d.tenants.filter((t: any) => t.user?.role !== 'SUPER_ADMIN');
              const activeCount = tenantsOnly.filter(
                (t: any) => t.subscription?.status === 'ACTIVE' || t.subscription?.status === 'TRIAL'
              ).length;
              const allLics = tenantsOnly.flatMap((t: any) => t.licenses || []);
              const boundCount = allLics.filter((l: any) => !!l.machineFingerprint).length;
              setSuperAdminSummary({
                totalTenants: tenantsOnly.length,
                activeTenants: activeCount,
                totalLicenses: allLics.length,
                boundDevices: boundCount,
              });
            }
          })
          .catch(() => {});
      } else {
        fetchSettings();
        fetchTemplates();
        fetchTransactions();
      }
    }
  }, [isAuthenticated, authToken, currentUser?.id]);

  useEffect(() => {
    if (isAuthenticated && activeTab === 'gallery') {
      fetchPhotoHistory();
    }
  }, [activeTab, isAuthenticated]);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin === correctPin) {
      setIsAuthenticated(true);
    } else {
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
    } catch (err: any) {
      setTestPrintResult({ success: false, message: `Error: ${err?.message || 'Gagal koneksi'}` });
    } finally {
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
    } catch (err: any) {
      setResetRollMessage(`Gagal reset roll: ${err?.message}`);
    } finally {
      setIsResettingRoll(false);
      setTimeout(() => setResetRollMessage(null), 5000);
    }
  };

  const handleSelectPrinter = async (name: string) => {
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
    } catch (err) {
      console.error('Failed to select printer:', err);
    }
  };

  const handleSaveSettings = async () => {
    if (!settings) return;
    setIsSavingSettings(true);
    setSettingsSavedMessage(null);
    try {
      const res = await fetch(getApiUrl('/api/admin/settings'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (data.success) {
        setSettingsSavedMessage('Pengaturan berhasil disimpan ke server!');
        setTimeout(() => setSettingsSavedMessage(null), 4000);
      }
    } catch {
      alert('Gagal menyimpan pengaturan ke server.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleAddVoucher = () => {
    if (!newVoucherCode.trim() || !settings) return;
    const cleanCode = newVoucherCode.trim().toUpperCase();

    // Get current vouchers array or fallback from activeVouchers
    const currentVouchers: VoucherConfig[] =
      settings.payment.vouchers && Array.isArray(settings.payment.vouchers)
        ? settings.payment.vouchers
        : (settings.payment.activeVouchers || []).map((c) => ({
            code: c,
            type: 'percentage' as const,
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

    const newVoucher: VoucherConfig = {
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
    } else {
      setNewVoucherValue(10000);
    }
  };

  const handleRemoveVoucher = (code: string) => {
    if (!settings) return;
    const currentVouchers: VoucherConfig[] =
      settings.payment.vouchers && Array.isArray(settings.payment.vouchers)
        ? settings.payment.vouchers
        : (settings.payment.activeVouchers || []).map((c) => ({
            code: c,
            type: 'percentage' as const,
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

  const handleUploadTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateFile) return;
    setIsUploadingTemplate(true);
    setTemplateUploadMessage(null);

    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const imageBase64 = reader.result as string;
          const res = await fetch(getApiUrl('/api/admin/templates/upload'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
            body: JSON.stringify({
              title: templateTitle || templateFile.name.replace(/\.[^/.]+$/, ''),
              imageBase64,
              poseCount: templatePoseCount > 0 ? templatePoseCount : undefined,
              stripCount: templateStripCount === 1 || templateStripCount === 2 ? templateStripCount : undefined,
            }),
          });
          const data = await res.json();
          if (data.success) {
            const stripLabel = data.template?.stripCount === 1 ? '1 Strip 4x6' : '2 Strip 2x6';
            setTemplateUploadMessage(
              `Template "${data.template.title}" berhasil diunggah (${stripLabel} • ${data.template?.poseCount || 3} Pose)!`
            );
            setTemplateFile(null);
            setTemplateFilePreview(null);
            setTemplateTitle('');
            fetchTemplates();
          } else {
            alert(data.error || 'Gagal memproses template.');
          }
        } catch (err: any) {
          alert('Gagal mengunggah template: ' + err.message);
        } finally {
          setIsUploadingTemplate(false);
        }
      };
      reader.readAsDataURL(templateFile);
    } catch (err: any) {
      alert('Gagal membaca file template: ' + err.message);
      setIsUploadingTemplate(false);
    }
  };

  const handleToggleTemplate = async (id: string, currentActive: boolean) => {
    try {
      await fetch(getApiUrl(`/api/admin/templates/${id}/toggle`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ isActive: !currentActive }),
      });
      fetchTemplates();
    } catch (err) {
      console.error('Gagal toggle template:', err);
    }
  };

  const handleDeleteTemplate = async (id: string, title?: string) => {
    if (!confirm(`Yakin ingin menghapus template "${title || id}"? Template akan dihapus permanen.`)) return;
    try {
      const res = await fetch(getApiUrl(`/api/admin/templates/${id}`), {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      const data = await res.json();
      if (data.success) {
        fetchTemplates();
      } else {
        alert(data.error || 'Gagal menghapus template');
      }
    } catch (err) {
      console.error('Gagal hapus template:', err);
    }
  };

  const handleSaveTemplateConfig = async (id: string) => {
    setIsSavingTemplateConfig(true);
    try {
      const res = await fetch(getApiUrl(`/api/admin/templates/${id}/config`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          poseCount: editTemplatePoseCount,
          stripCount: editTemplateStripCount,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setEditingTemplateId(null);
        fetchTemplates();
      } else {
        alert(data.error || 'Gagal menyimpan pengaturan strip/pose template');
      }
    } catch (err: any) {
      alert('Gagal menyimpan pengaturan template: ' + err.message);
    } finally {
      setIsSavingTemplateConfig(false);
    }
  };

  const handleTriggerTestShot = () => {
    setTestShotResult('Mengambil foto...');
    fetch(getApiUrl('/api/camera/test-shot'), { method: 'POST' })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setTestShotResult(`Sukses! File tersimpan: ${data.photoPath}`);
        } else {
          setTestShotResult(`Gagal: ${data.error}`);
        }
      })
      .catch((err) => setTestShotResult(`Error: ${err.message}`));
  };

  const handleSwitchCameraProvider = async (provider: 'mock' | 'gphoto2') => {
    setActiveProvider(provider);
    setIsSwitchingCamera(true);
    setCameraSwitchMessage(
      `Sedang beralih ke ${provider === 'gphoto2' ? 'Canon gphoto2' : 'Mock Camera'}...`
    );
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
          setActiveProvider(data.health.provider === 'mock' ? 'mock' : 'gphoto2');
        }
        setCameraSwitchMessage(
          provider === 'gphoto2'
            ? data.health.connected
              ? `✅ Kamera ${data.health.model || 'Canon DSLR'} berhasil terhubung!`
              : '⚠️ Provider Canon DSLR aktif. Kamera belum terdeteksi di port USB (pastikan kamera ON).'
            : '✅ Mock Camera aktif (simulasi development).'
        );
      }
    } catch (err: any) {
      setCameraSwitchMessage('⚠️ Gagal mengubah provider kamera: ' + err.message);
    } finally {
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
      } else {
        alert('Gagal kirim simulasi webhook: ' + data.error);
      }
    } catch (err: any) {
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
      } else {
        setTestMidtransResult({
          success: false,
          message: `Gagal: ${data.error}`,
        });
      }
    } catch (err: any) {
      setTestMidtransResult({
        success: false,
        message: `Error koneksi: ${err.message}`,
      });
    } finally {
      setIsTestingMidtrans(false);
    }
  };

  const filteredTransactions = transactions.filter((t) => {
    if (txFilterStatus !== 'ALL' && t.status !== txFilterStatus) return false;
    if (txSearch) {
      const q = txSearch.toLowerCase();
      return (
        t.orderId.toLowerCase().includes(q) ||
        t.sessionId.toLowerCase().includes(q) ||
        (t.amount || 0).toString().includes(q)
      );
    }
    return true;
  });

  const webhookUrl = `${window.location.protocol}//${window.location.hostname}:4000/api/payment/webhook`;

  // Login Screen
  if (!isAuthenticated) {
    return (
      <div className="fixed inset-0 bg-black/90 backdrop-blur-2xl z-50 flex items-center justify-center p-6 animate-fade-in">
        <div className="bg-[#0D121F] border border-gray-800 rounded-3xl p-8 max-w-sm w-full shadow-2xl flex flex-col items-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-pink-600 to-rose-400 p-0.5 mb-4 shadow-lg shadow-pink-500/20">
            <div className="w-full h-full bg-[#090D16] rounded-2xl flex items-center justify-center text-pink-400">
              <Shield className="w-8 h-8" />
            </div>
          </div>
          <h2 className="text-2xl font-bold text-white mb-1">Photobooth OS</h2>
          <p className="text-gray-400 text-xs mb-6 text-center">
            Admin & Kiosk Control Center (Default PIN: 1234)
          </p>

          <form onSubmit={handlePinSubmit} className="w-full flex flex-col gap-4">
            <input
              type="password"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••"
              autoFocus
              className="w-full text-center text-3xl tracking-widest py-3 bg-[#161F30] border border-gray-700/80 rounded-2xl text-white font-mono focus:outline-none focus:border-pink-500 shadow-inner"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl font-semibold text-sm cursor-pointer transition-all"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 py-3 bg-gradient-to-r from-pink-600 to-rose-500 hover:from-pink-500 hover:to-rose-400 text-white rounded-xl font-semibold text-sm shadow-lg shadow-pink-500/25 cursor-pointer transition-all"
              >
                Buka Panel
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-0 md:p-4 animate-fade-in font-sans ${
        theme === 'light'
          ? 'admin-day-mode bg-[#F6F8FA]'
          : 'admin-dark-mode bg-[#0F172A]'
      }`}
    >
      <div
        className={`w-full max-w-[1440px] h-screen md:h-[95vh] md:rounded-2xl flex shadow-2xl overflow-hidden border ${
          theme === 'light'
            ? 'bg-[#F6F8FA] border-[#E8EDF1]'
            : 'bg-[#0F172A] border-slate-800'
        }`}
      >
        {/* ================= LEFT SIDEBAR (Invenza Style) ================= */}
        <div
          className={`w-64 border-r flex flex-col justify-between p-4 shrink-0 ${
            theme === 'light'
              ? 'bg-white border-[#E8EDF1]'
              : 'bg-[#1E293B] border-slate-700/80'
          }`}
        >
          <div className="overflow-y-auto pr-1">
            {/* PhotoEZ Branding Header */}
            <div className="px-2 py-2.5 mb-5 flex items-center justify-between">
              <PhotoEzLogo variant={theme === 'light' ? 'dark' : 'light'} size="md" showTagline />
            </div>

            {/* Navigation Menu */}
            <nav className="space-y-1">
              <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Menu Utama
              </div>

              <button
                onClick={() => setActiveTab('overview')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'overview'
                    ? 'bg-[#22B573] text-white shadow-md shadow-emerald-500/20'
                    : theme === 'light'
                    ? 'text-[#475569] hover:bg-gray-100 hover:text-[#17212B]'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <LayoutDashboard className="w-4 h-4 shrink-0" />
                <span>Dashboard Overview</span>
              </button>

              {currentUser?.role === 'SUPER_ADMIN' && (
                <button
                  onClick={() => setActiveTab('superadmin')}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'superadmin'
                      ? 'bg-[#22B573] text-white shadow-md shadow-emerald-500/20'
                      : theme === 'light'
                      ? 'text-[#475569] hover:bg-gray-100 hover:text-[#17212B]'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Shield className="w-4 h-4 shrink-0" />
                  <span>Super Admin (Tenants)</span>
                </button>
              )}

              {currentUser?.role !== 'SUPER_ADMIN' && (
                <button
                  onClick={() => setActiveTab('licensing')}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'licensing'
                      ? 'bg-[#22B573] text-white shadow-md shadow-emerald-500/20'
                      : theme === 'light'
                      ? 'text-[#475569] hover:bg-gray-100 hover:text-[#17212B]'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <KeyRound className="w-4 h-4 shrink-0" />
                  <span>Lisensi &amp; Device Key</span>
                </button>
              )}

              <div className="px-3 pt-4 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400">
                {currentUser?.role === 'SUPER_ADMIN' ? 'Media & Galeri' : 'Operasional Booth'}
              </div>

              {currentUser?.role !== 'SUPER_ADMIN' && (
                <>
                  <button
                    onClick={() => setActiveTab('payment')}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      activeTab === 'payment'
                        ? 'bg-[#22B573] text-white shadow-md shadow-emerald-500/20'
                        : theme === 'light'
                        ? 'text-[#475569] hover:bg-gray-100 hover:text-[#17212B]'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 shrink-0" />
                    <span>Pembayaran &amp; Voucher</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('templates')}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      activeTab === 'templates'
                        ? 'bg-[#22B573] text-white shadow-md shadow-emerald-500/20'
                        : theme === 'light'
                        ? 'text-[#475569] hover:bg-gray-100 hover:text-[#17212B]'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <Layers className="w-4 h-4 shrink-0" />
                    <span>Strip Templates</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('transactions')}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      activeTab === 'transactions'
                        ? 'bg-[#22B573] text-white shadow-md shadow-emerald-500/20'
                        : theme === 'light'
                        ? 'text-[#475569] hover:bg-gray-100 hover:text-[#17212B]'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <DollarSign className="w-4 h-4 shrink-0" />
                    <span>Transaksi &amp; Ledger</span>
                  </button>
                </>
              )}

              <button
                onClick={() => setActiveTab('gallery')}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === 'gallery'
                    ? 'bg-[#22B573] text-white shadow-md shadow-emerald-500/20'
                    : theme === 'light'
                    ? 'text-[#475569] hover:bg-gray-100 hover:text-[#17212B]'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Images className="w-4 h-4 shrink-0" />
                  <span>Galeri Foto</span>
                </div>
                {photoSessions.length > 0 && (
                  <span className="px-2 py-0.5 text-[10px] bg-emerald-500/15 text-[#22B573] font-mono font-bold rounded-full">
                    {photoSessions.length}
                  </span>
                )}
              </button>

              {currentUser?.role !== 'SUPER_ADMIN' && (
                <button
                  onClick={() => setActiveTab('hardware')}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    activeTab === 'hardware'
                      ? 'bg-[#22B573] text-white shadow-md shadow-emerald-500/20'
                      : theme === 'light'
                      ? 'text-[#475569] hover:bg-gray-100 hover:text-[#17212B]'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Cpu className="w-4 h-4 shrink-0" />
                  <span>Hardware &amp; Cloud Sync</span>
                </button>
              )}
            </nav>
          </div>

          {/* Sidebar Footer */}
          <div className="pt-4 border-t border-gray-200 dark:border-slate-700/80 space-y-2.5">
            {!isStandalone && (
              <div
                className={`px-3 py-1.5 rounded-xl border flex items-center justify-between text-[11px] ${
                  theme === 'light'
                    ? 'bg-gray-50 border-[#E8EDF1]'
                    : 'bg-slate-800/60 border-slate-700'
                }`}
              >
                <span className="text-gray-400">Versi App:</span>
                <span className="font-mono font-bold text-[#22B573]">v{appVersion}</span>
              </div>
            )}
            <div
              className={`px-3 py-2 rounded-xl border flex items-center justify-between text-[11px] ${
                theme === 'light'
                  ? 'bg-gray-50 border-[#E8EDF1]'
                  : 'bg-slate-800/60 border-slate-700'
              }`}
            >
              <span className="text-gray-400">Akun:</span>
              <span className="text-[#22B573] font-bold truncate max-w-[130px]">
                {currentUser ? currentUser.name : 'Operator Lokal'}
              </span>
            </div>

            {onOpenLanding && (
              <button
                onClick={onOpenLanding}
                className={`w-full py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  theme === 'light'
                    ? 'bg-gray-50 hover:bg-gray-100 text-gray-700 border-[#E8EDF1]'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                }`}
              >
                <Home className="w-3.5 h-3.5 text-[#22B573]" />
                <span>Halaman Landing</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="w-full py-2 px-3 bg-[#22B573]/10 hover:bg-[#22B573]/20 text-[#22B573] border border-[#22B573]/25 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{isStandalone ? 'Buka Layar Kiosk' : 'Kembali ke Kiosk'}</span>
            </button>

            {onLogout && currentUser && (
              <button
                onClick={onLogout}
                className="w-full py-2 px-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/25 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout Akun</span>
              </button>
            )}
          </div>
        </div>

        {/* ================= RIGHT MAIN CONTENT AREA ================= */}
        <div
          className={`flex-1 flex flex-col overflow-hidden ${
            theme === 'light' ? 'bg-[#F6F8FA]' : 'bg-[#0F172A]'
          }`}
        >
          {/* Top Bar (Invenza Style) */}
          <header
            className={`px-6 py-3.5 border-b flex items-center justify-between shrink-0 ${
              theme === 'light'
                ? 'bg-white border-[#E8EDF1]'
                : 'bg-[#1E293B] border-slate-700/80'
            }`}
          >
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                {activeTab === 'overview' && 'Dashboard Overview'}
                {activeTab === 'superadmin' && 'Super-Admin Master Subscription'}
                {activeTab === 'licensing' && 'Lisensi & Device Key Pairing'}
                {activeTab === 'payment' && 'Konfigurasi Pembayaran & Webhook'}
                {activeTab === 'templates' && 'Pengelola Template Grid Strip'}
                {activeTab === 'transactions' && 'Buku Transaksi & Keuangan'}
                {activeTab === 'gallery' && 'Log Histori Foto & Galeri Tamu'}
                {activeTab === 'hardware' && 'Perangkat Keras, Cloud Sync & Retensi'}
              </h2>
              <p className="text-gray-400 text-[11px]">
                {activeTab === 'overview' && 'Ringkasan operasional PhotoEZ, pendapatan harian, dan status mesin'}
                {activeTab === 'superadmin' && 'Kelola daftar penyewa (Tenant), durasi langganan, freeze, dan kill-switch'}
                {activeTab === 'licensing' && 'Status pairing PC Kiosk lokal dan daftar License Key akun Anda'}
                {activeTab === 'payment' && 'Pengaturan Midtrans QRIS, harga sesi, webhook gateway, dan voucher'}
                {activeTab === 'templates' && 'Upload dan kelola frame strip foto (1333x1999) dengan auto-slot'}
                {activeTab === 'transactions' && 'Rekapitulasi pembayaran QRIS dan export data sesi photobooth'}
                {activeTab === 'gallery' && 'Koleksi foto cetak 4x6, strip foto, pose individual HD, dan video boomerang'}
                {activeTab === 'hardware' && 'Manajemen koneksi Canon DSLR, printer, dan retensi cloud 90 hari'}
              </p>
            </div>

            {/* Quick Status Badges & Controls */}
            <div className="flex items-center gap-2.5">
              {currentUser && (
                <div
                  className={`hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                    theme === 'light'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-[#22B573]" />
                  <span>{currentUser.role === 'SUPER_ADMIN' ? 'SUPER ADMIN' : 'TENANT'}</span>
                </div>
              )}

              {/* Camera Pill (Tenant / Local Kiosk Only) */}
              {currentUser?.role !== 'SUPER_ADMIN' && (
                <div
                  className={`hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                    cameraStatus?.connected
                      ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-400'
                      : 'bg-amber-950/40 border-amber-500/40 text-amber-400'
                  }`}
                >
                  <div
                    className={`w-2 h-2 rounded-full ${
                      cameraStatus?.connected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                    }`}
                  />
                  <span>{activeProvider === 'gphoto2' ? 'Canon EOS' : 'Mock Cam'}</span>
                </div>
              )}

              {/* Theme Switcher Toggle (Dark / Day Mode) */}
              <div className="flex items-center bg-[#161F30] p-1 rounded-xl border border-gray-700/60">
                <button
                  type="button"
                  onClick={() => toggleTheme('dark')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    theme === 'dark'
                      ? 'bg-[#22B573] text-white shadow-sm'
                      : 'text-gray-400 hover:text-white'
                  }`}
                  title="Dark Mode"
                >
                  <Moon className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleTheme('light')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    theme === 'light'
                      ? 'bg-[#22B573] text-white shadow-sm'
                      : 'text-gray-400 hover:text-white'
                  }`}
                  title="Light Mode"
                >
                  <Sun className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Refresh Button */}
              <button
                onClick={() => {
                  fetchStatus();
                  fetchSettings();
                  fetchTemplates();
                  fetchTransactions();
                }}
                disabled={isRefreshing}
                className="p-2 bg-[#161F30] hover:bg-gray-800 text-gray-300 hover:text-white rounded-xl border border-gray-700/60 transition-all cursor-pointer"
                title="Segarkan Data"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#22B573]' : ''}`} />
              </button>

              {onLogout && currentUser ? (
                <button
                  onClick={onLogout}
                  className="px-3 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/25 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                  title="Logout"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              ) : (
                <button
                  onClick={onClose}
                  className="p-2 bg-[#161F30] hover:bg-rose-900/40 text-gray-400 hover:text-rose-300 rounded-xl border border-gray-700/60 transition-all cursor-pointer"
                  title="Tutup Panel"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </header>

          {/* Main Content Scrollable Area */}
          <main className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* ================= TAB: SUPER ADMIN ================= */}
            {activeTab === 'superadmin' && currentUser?.role === 'SUPER_ADMIN' && authToken && (
              <SuperAdminSubscriptionTab authToken={authToken} isLight={theme === 'light'} />
            )}

            {/* ================= TAB: LICENSING & PAIRING ================= */}
            {activeTab === 'licensing' && (
              <LicensingPairingTab
                authToken={authToken || null}
                isLight={theme === 'light'}
                currentPin={settings?.adminPin || '1234'}
                onUpdatePin={async (newPin) => {
                  const updated = { ...settings, adminPin: newPin };
                  setSettings(updated);
                  const res = await fetch(getApiUrl('/api/admin/settings'), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
                    body: JSON.stringify(updated),
                  });
                  const data = await res.json();
                  if (!data.success) throw new Error(data.error || 'Gagal menyimpan PIN');
                }}
              />
            )}

            {/* ================= TAB 1: OVERVIEW (Invenza Style) ================= */}
            {activeTab === 'overview' && (
              <div className="space-y-6 animate-fade-in">
                {/* Invenza Welcome Banner */}
                <div className="invenza-welcome-banner rounded-2xl bg-gradient-to-r from-[#15945A] via-[#22B573] to-[#1D9A6C] p-6 text-white shadow-lg shadow-emerald-500/15 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center shrink-0">
                      <Sparkles className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-white">
                        Welcome back, {currentUser?.name || 'Admin PhotoEZ'}!
                      </h3>
                      <p className="text-xs text-emerald-50 mt-0.5">
                        {currentUser?.role === 'SUPER_ADMIN' ? (
                          <>
                            {currentUser.businessName || 'PhotoEZ HQ'} &bull;{' '}
                            <strong>{superAdminSummary.totalTenants} tenant</strong> terdaftar &amp;{' '}
                            <strong>{photoSessions.length} sesi foto</strong> di galeri.
                          </>
                        ) : (
                          <>
                            {currentUser?.businessName || 'PhotoEZ Kiosk'} &bull;{' '}
                            <strong>{photoSessions.length} sesi foto</strong> tercatat dan{' '}
                            <strong>{templates.filter((t) => t.isActive !== false).length} template</strong> aktif.
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {currentUser?.role === 'SUPER_ADMIN' ? (
                      <>
                        <button
                          onClick={() => setActiveTab('superadmin')}
                          className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold border border-white/20 transition-all cursor-pointer"
                        >
                          Kelola Tenants
                        </button>
                        <button
                          onClick={() => setActiveTab('gallery')}
                          className="px-4 py-2 rounded-xl bg-white text-[#15945A] hover:bg-emerald-50 text-xs font-bold shadow-sm transition-all cursor-pointer"
                        >
                          Buka Galeri Foto
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => setActiveTab('licensing')}
                          className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold border border-white/20 transition-all cursor-pointer"
                        >
                          Cek Lisensi
                        </button>
                        <button
                          onClick={onClose}
                          className="px-4 py-2 rounded-xl bg-white text-[#15945A] hover:bg-emerald-50 text-xs font-bold shadow-sm transition-all cursor-pointer"
                        >
                          Buka Layar Kiosk
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* OTA App Update Card (Local Desktop Kiosk) */}
                {!isStandalone && (
                  <AppUpdateCard
                    getApiUrl={getApiUrl}
                    isLight={theme === 'light'}
                    onVersionLoaded={setAppVersion}
                  />
                )}

                {/* 4 Invenza KPI Stat Cards */}
                {currentUser?.role === 'SUPER_ADMIN' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-5 bg-[#111827] border border-gray-800/80 rounded-2xl shadow-sm">
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-[#22B573] flex items-center justify-center">
                          <Shield className="w-5 h-5" />
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-[#22B573] text-[11px] font-bold">
                          SaaS
                        </span>
                      </div>
                      <div className="text-2xl font-black text-white font-mono">
                        {superAdminSummary.totalTenants} Tenant
                      </div>
                      <div className="text-xs text-gray-400 mt-0.5">Total Tenant Terdaftar</div>
                      <div className="w-full h-1.5 bg-gray-800 rounded-full mt-3 overflow-hidden">
                        <div className="h-full bg-[#22B573] rounded-full" style={{ width: '80%' }} />
                      </div>
                    </div>

                    <div className="p-5 bg-[#111827] border border-gray-800/80 rounded-2xl shadow-sm">
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center">
                          <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500 text-[11px] font-bold">
                          Aktif
                        </span>
                      </div>
                      <div className="text-2xl font-black text-white font-mono">
                        {superAdminSummary.activeTenants} Tenant
                      </div>
                      <div className="text-xs text-gray-400 mt-0.5">Langganan Aktif / Trial</div>
                      <div className="w-full h-1.5 bg-gray-800 rounded-full mt-3 overflow-hidden">
                        <div className="h-full bg-blue-500 rounded-full" style={{ width: '70%' }} />
                      </div>
                    </div>

                    <div className="p-5 bg-[#111827] border border-gray-800/80 rounded-2xl shadow-sm">
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                          <KeyRound className="w-5 h-5" />
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 text-[11px] font-bold">
                          Lisensi
                        </span>
                      </div>
                      <div className="text-2xl font-black text-white font-mono">
                        {superAdminSummary.boundDevices} / {superAdminSummary.totalLicenses}
                      </div>
                      <div className="text-xs text-gray-400 mt-0.5">Mesin Terpasang / Total Key</div>
                      <div className="w-full h-1.5 bg-gray-800 rounded-full mt-3 overflow-hidden">
                        <div className="h-full bg-amber-500 rounded-full" style={{ width: '60%' }} />
                      </div>
                    </div>

                    <div className="p-5 bg-[#111827] border border-gray-800/80 rounded-2xl shadow-sm">
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-500 flex items-center justify-center">
                          <Images className="w-5 h-5" />
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-500 text-[11px] font-bold">
                          Galeri
                        </span>
                      </div>
                      <div className="text-2xl font-black text-white font-mono">
                        {photoSessions.length} Sesi
                      </div>
                      <div className="text-xs text-gray-400 mt-0.5">Total Foto di Galeri</div>
                      <div className="w-full h-1.5 bg-gray-800 rounded-full mt-3 overflow-hidden">
                        <div className="h-full bg-purple-500 rounded-full" style={{ width: '75%' }} />
                      </div>
                    </div>
                  </div>
                ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-5 bg-[#111827] border border-gray-800/80 rounded-2xl shadow-sm">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-[#22B573] flex items-center justify-center">
                        <DollarSign className="w-5 h-5" />
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-[#22B573] text-[11px] font-bold">
                        ↑ Aktif
                      </span>
                    </div>
                    <div className="text-2xl font-black text-white font-mono">
                      Rp {(transactionStats?.totalGrossAmount ?? 0).toLocaleString('id-ID')}
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5">Total Omzet Hari Ini</div>
                    <div className="w-full h-1.5 bg-gray-800 rounded-full mt-3 overflow-hidden">
                      <div className="h-full bg-[#22B573] rounded-full" style={{ width: '78%' }} />
                    </div>
                  </div>

                  <div className="p-5 bg-[#111827] border border-gray-800/80 rounded-2xl shadow-sm">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-500 flex items-center justify-center">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500 text-[11px] font-bold">
                        Verified
                      </span>
                    </div>
                    <div className="text-2xl font-black text-white font-mono">
                      {(transactionStats?.paidCount ?? 0)} Sesi
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5">Transaksi Sukses</div>
                    <div className="w-full h-1.5 bg-gray-800 rounded-full mt-3 overflow-hidden">
                      <div className="h-full bg-blue-500 rounded-full" style={{ width: '65%' }} />
                    </div>
                  </div>

                  <div className="p-5 bg-[#111827] border border-gray-800/80 rounded-2xl shadow-sm">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
                        <Tag className="w-5 h-5" />
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 text-[11px] font-bold">
                        Promo
                      </span>
                    </div>
                    <div className="text-2xl font-black text-white font-mono">
                      {(transactionStats?.voucherCount ?? 0)} Sesi
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5">Voucher / Kasir Bypass</div>
                    <div className="w-full h-1.5 bg-gray-800 rounded-full mt-3 overflow-hidden">
                      <div className="h-full bg-amber-500 rounded-full" style={{ width: '45%' }} />
                    </div>
                  </div>

                  <div className="p-5 bg-[#111827] border border-gray-800/80 rounded-2xl shadow-sm">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-500 flex items-center justify-center">
                        <CreditCard className="w-5 h-5" />
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-500 text-[11px] font-bold">
                        Gateway
                      </span>
                    </div>
                    <div className="text-xl font-black text-white capitalize">
                      {settings?.payment?.mode === 'free' ? 'Mode Gratis' : `${settings?.payment?.provider || 'midtrans'} QRIS`}
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5 font-mono">
                      Rp {(settings?.payment?.sessionPrice ?? 50000).toLocaleString('id-ID')} / sesi
                    </div>
                    <div className="w-full h-1.5 bg-gray-800 rounded-full mt-3 overflow-hidden">
                      <div className="h-full bg-purple-500 rounded-full" style={{ width: '88%' }} />
                    </div>
                  </div>
                </div>
                )}

                {/* Quick Controls Section (Tenant / Local Operator Only) */}
                {currentUser?.role !== 'SUPER_ADMIN' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Left: Quick Toggles */}
                  <div className="p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Sliders className="w-5 h-5 text-pink-400" />
                      <h3 className="text-base font-bold text-white">Kontrol Cepat Kiosk</h3>
                    </div>

                    {/* Mode Gratis vs Berbayar */}
                    <div className="p-4 bg-[#161F30]/70 border border-gray-800 rounded-2xl flex items-center justify-between">
                      <div>
                        <span className="text-sm font-bold text-white block">Mode Operasional</span>
                        <span className="text-xs text-gray-400">
                          {settings.payment.mode === 'paid'
                            ? 'Pelanggan wajib scan QRIS sebelum foto'
                            : 'Pelanggan langsung foto tanpa pembayaran'}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          const newMode = settings.payment.mode === 'paid' ? 'free' : 'paid';
                          const updated = {
                            ...settings,
                            payment: { ...settings.payment, mode: newMode as any },
                          };
                          setSettings(updated);
                          fetch(getApiUrl('/api/admin/settings'), {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(updated),
                          });
                        }}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          settings.payment.mode === 'paid'
                            ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                            : 'bg-gray-800 text-gray-400'
                        }`}
                      >
                        {settings.payment.mode === 'paid' ? 'Mode Berbayar (QRIS)' : 'Mode Gratis (Event)'}
                      </button>
                    </div>

                    {/* Printer Dry Run Toggle */}
                    <div className="p-4 bg-[#161F30]/70 border border-gray-800 rounded-2xl flex items-center justify-between">
                      <div>
                        <span className="text-sm font-bold text-white block">Mode Dry-Run Printer</span>
                        <span className="text-xs text-gray-400">
                          {settings.dryRunPrinter
                            ? 'Simulasi cetak (tidak membuang kertas foto asli)'
                            : 'Mencetak ke printer fisik secara nyata'}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          const newDry = !settings.dryRunPrinter;
                          const updated = { ...settings, dryRunPrinter: newDry };
                          setSettings(updated);
                          onSetPrinterDryRun(newDry);
                          fetch(getApiUrl('/api/admin/settings'), {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(updated),
                          });
                        }}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          settings.dryRunPrinter
                            ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/20'
                            : 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                        }`}
                      >
                        {settings.dryRunPrinter ? 'Dry-Run AKTIF' : 'Cetak Fisik REAL'}
                      </button>
                    </div>

                    {/* Camera Provider Toggle */}
                    <div className="p-4 bg-[#161F30]/70 border border-gray-800 rounded-2xl flex items-center justify-between">
                      <div>
                        <span className="text-sm font-bold text-white block">Provider Kamera</span>
                        <span className="text-xs text-gray-400">
                          {activeProvider === 'gphoto2' ? 'Canon EOS 6D via USB gphoto2' : 'Mock Camera Simulator'}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleSwitchCameraProvider('mock')}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            activeProvider === 'mock'
                              ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                              : 'bg-gray-800 text-gray-400 hover:text-white'
                          }`}
                        >
                          Mock
                        </button>
                        <button
                          onClick={() => handleSwitchCameraProvider('gphoto2')}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            activeProvider === 'gphoto2'
                              ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                              : 'bg-gray-800 text-gray-400 hover:text-white'
                          }`}
                        >
                          <span>Canon DSLR (USB)</span>
                        </button>
                      </div>
                    </div>

                    {/* Theme Mode Toggle (Dark vs Day Mode) */}
                    <div className="p-4 bg-[#161F30]/70 border border-gray-800 rounded-2xl flex items-center justify-between">
                      <div>
                        <span className="text-sm font-bold text-white block">Tema Tampilan Admin</span>
                        <span className="text-xs text-gray-400">
                          {theme === 'dark'
                            ? 'Mode Gelap (Cyberpunk Dark Mode) aktif'
                            : 'Mode Terang (Daylight Clean Mode) aktif'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-[#0D121F] p-1 rounded-xl border border-gray-700/60">
                        <button
                          type="button"
                          onClick={() => toggleTheme('dark')}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            theme === 'dark'
                              ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                              : 'text-gray-400 hover:text-white'
                          }`}
                          title="Gunakan Tema Gelap"
                        >
                          <Moon className="w-3.5 h-3.5" />
                          <span>Dark Mode</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleTheme('light')}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            theme === 'light'
                              ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                              : 'text-gray-400 hover:text-white'
                          }`}
                          title="Gunakan Tema Terang"
                        >
                          <Sun className="w-3.5 h-3.5" />
                          <span>Day Mode</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Right: Active Template Peek */}
                  <div className="p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <Layers className="w-5 h-5 text-pink-400" />
                          <h3 className="text-base font-bold text-white">
                            Template Aktif ({templates.filter((t) => t.isActive !== false).length})
                          </h3>
                        </div>
                        <button
                          onClick={() => setActiveTab('templates')}
                          className="text-xs text-pink-400 hover:text-pink-300 font-bold"
                        >
                          Kelola Semua →
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        {templates.slice(0, 3).map((tpl) => (
                          <div
                            key={tpl.id}
                            className="p-3 bg-[#161F30] border border-gray-800 rounded-2xl flex flex-col items-center text-center"
                          >
                            <img
                              src={getApiUrl(`/api/templates/${tpl.id}/preview`)}
                              alt={tpl.title}
                              className="h-28 object-contain rounded-lg mb-2 bg-black/40 p-1"
                            />
                            <span className="text-xs font-bold text-white truncate w-full">{tpl.title}</span>
                            <span className="text-[10px] text-pink-400 font-mono mt-0.5">
                              {tpl.poseCount} Pose ({tpl.allSlots?.length || 0} Kotak)
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="p-3 bg-[#161F30]/60 border border-gray-800 rounded-2xl flex items-center justify-between text-xs">
                      <span className="text-gray-400">Ingin menambahkan template baru?</span>
                      <button
                        onClick={() => setActiveTab('templates')}
                        className="px-3 py-1.5 bg-pink-600/90 hover:bg-pink-500 text-white font-bold rounded-xl transition-all"
                      >
                        Upload PNG
                      </button>
                    </div>
                  </div>
                </div>
                )}
              </div>
            )}

            {/* ================= TAB 2: PEMBAYARAN & WEBHOOK ================= */}
            {activeTab === 'payment' && (
              <div className="space-y-6 animate-fade-in">
                {/* Sticky Freeze Save Bar */}
                <div
                  className={`sticky -top-6 z-20 -mx-6 -mt-6 px-6 py-3.5 border-b shadow-sm flex flex-wrap items-center justify-between gap-3 backdrop-blur-md ${
                    theme === 'light'
                      ? 'bg-white/95 border-[#E8EDF1]'
                      : 'bg-[#111827]/95 border-gray-800'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-[#22B573]/15 text-[#22B573]">
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Pengaturan Harga, Voucher &amp; Payment Gateway
                      </h3>
                      <p className="text-[11px] text-gray-400">
                        Tombol simpan selalu aktif di atas saat Anda menggulir halaman
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleSaveSettings}
                    disabled={isSavingSettings}
                    className="px-5 py-2.5 bg-[#22B573] hover:bg-[#15945A] text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-500/20 flex items-center gap-2 cursor-pointer"
                  >
                    {isSavingSettings ? (
                      <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )}
                    <span>Simpan Perubahan</span>
                  </button>
                </div>

                {/* Save Notification Banner */}
                {settingsSavedMessage && (
                  <div className="p-4 bg-emerald-950/60 border border-emerald-500/50 rounded-2xl text-emerald-300 text-xs font-semibold animate-fade-in flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <span>{settingsSavedMessage}</span>
                  </div>
                )}

                {/* CARD 1: PENGATURAN HARGA & VOUCHER (JADI 1) */}
                <div className="p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-6">
                  <div className="flex items-center gap-3 border-b border-gray-800 pb-4">
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 text-[#22B573] border border-emerald-500/20">
                      <Tag className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white">Pengaturan Harga &amp; Voucher</h3>
                      <p className="text-xs text-gray-400">
                        Atur tarif per sesi foto, tarif tambah cetakan, serta kode voucher diskon &amp; kasir
                      </p>
                    </div>
                  </div>

                  {/* Harga Sesi & Tambah Cetakan */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                      <label className="text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2">
                        Tarif per Sesi Foto (IDR)
                      </label>
                      <div className="relative">
                        <span className="absolute left-4 top-3 text-sm text-gray-400 font-bold">Rp</span>
                        <input
                          type="number"
                          step={1000}
                          value={settings.payment.sessionPrice}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              payment: { ...settings.payment, sessionPrice: parseInt(e.target.value) || 0 },
                            })
                          }
                          className="w-full pl-12 pr-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-sm font-mono font-bold focus:outline-none focus:border-[#22B573]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2">
                        Tarif Tambah Cetakan (IDR)
                      </label>
                      <div className="relative">
                        <span className="absolute left-4 top-3 text-sm text-gray-400 font-bold">Rp</span>
                        <input
                          type="number"
                          step={1000}
                          value={settings.payment.extraPrintPrice}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              payment: { ...settings.payment, extraPrintPrice: parseInt(e.target.value) || 0 },
                            })
                          }
                          className="w-full pl-12 pr-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-sm font-mono font-bold focus:outline-none focus:border-[#22B573]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Add Voucher Form */}
                  <div className="bg-[#161F30]/70 border border-gray-800/90 rounded-2xl p-4 space-y-3">
                    <span className="text-xs font-bold text-[#22B573] uppercase tracking-wider block">
                      Tambah Voucher Baru
                    </span>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                      <div className="md:col-span-4 space-y-1">
                        <label className="text-[11px] text-gray-400 font-semibold block">Kode Voucher</label>
                        <input
                          type="text"
                          placeholder="Misal: DISKON20, VIPFREE"
                          value={newVoucherCode}
                          onChange={(e) => setNewVoucherCode(e.target.value)}
                          className="w-full px-3.5 py-2 bg-[#111827] border border-gray-700 rounded-xl text-white text-xs font-mono uppercase focus:outline-none focus:border-[#22B573]"
                        />
                      </div>

                      <div className="md:col-span-3 space-y-1">
                        <label className="text-[11px] text-gray-400 font-semibold block">Tipe Potongan</label>
                        <div className="grid grid-cols-2 bg-[#111827] p-1 border border-gray-700 rounded-xl">
                          <button
                            type="button"
                            onClick={() => {
                              setNewVoucherType('percentage');
                              if (newVoucherValue > 100) setNewVoucherValue(50);
                            }}
                            className={`py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                              newVoucherType === 'percentage'
                                ? 'bg-[#22B573] text-white shadow'
                                : 'text-gray-400 hover:text-white'
                            }`}
                          >
                            % Persen
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setNewVoucherType('fixed');
                              if (newVoucherValue <= 100) setNewVoucherValue(15000);
                            }}
                            className={`py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                              newVoucherType === 'fixed'
                                ? 'bg-[#22B573] text-white shadow'
                                : 'text-gray-400 hover:text-white'
                            }`}
                          >
                            Rp Nominal
                          </button>
                        </div>
                      </div>

                      <div className="md:col-span-3 space-y-1">
                        <label className="text-[11px] text-gray-400 font-semibold block">
                          {newVoucherType === 'percentage' ? 'Besar Diskon (%)' : 'Potongan Harga (Rp)'}
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="1"
                            max={newVoucherType === 'percentage' ? 100 : undefined}
                            step={newVoucherType === 'percentage' ? 5 : 1000}
                            placeholder={newVoucherType === 'percentage' ? 'Contoh: 20' : 'Contoh: 15000'}
                            value={newVoucherValue}
                            onChange={(e) => setNewVoucherValue(Number(e.target.value))}
                            className="w-full px-3.5 py-2 bg-[#111827] border border-gray-700 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-[#22B573] pr-10"
                          />
                          <span className="absolute right-3 top-2 text-xs font-mono font-bold text-gray-400">
                            {newVoucherType === 'percentage' ? '%' : 'Rp'}
                          </span>
                        </div>
                      </div>

                      <div className="md:col-span-2">
                        <button
                          type="button"
                          onClick={handleAddVoucher}
                          className="w-full py-2 bg-[#22B573] hover:bg-[#15945A] text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-emerald-500/20 active:scale-95"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Tambah</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1 pt-1">
                      <label className="text-[11px] text-gray-400 font-semibold block">
                        Keterangan / Catatan Voucher (Opsional)
                      </label>
                      <input
                        type="text"
                        placeholder="Contoh: Diskon Grand Opening / Kupon Tamu VIP Undangan"
                        value={newVoucherLabel}
                        onChange={(e) => setNewVoucherLabel(e.target.value)}
                        className="w-full px-3.5 py-1.5 bg-[#111827] border border-gray-700 rounded-xl text-white text-xs focus:outline-none focus:border-[#22B573]"
                      />
                    </div>
                  </div>

                  {/* Vouchers List */}
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">
                      Daftar Voucher Aktif ({((settings?.payment?.vouchers?.length) || (settings?.payment?.activeVouchers?.length) || 0)})
                    </span>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {(settings?.payment?.vouchers && settings.payment.vouchers.length > 0
                        ? settings.payment.vouchers
                        : (settings?.payment?.activeVouchers || []).map((code) => ({
                            code,
                            type: 'percentage' as const,
                            value: 100,
                            label: 'Gratis 100% / Kasir Bypass',
                          }))
                      ).map((v) => {
                        const sessionPrice = settings?.payment?.sessionPrice || 50000;
                        const simulatedDiscount =
                          v.type === 'percentage'
                            ? Math.round((sessionPrice * Math.min(100, v.value)) / 100)
                            : Math.min(sessionPrice, v.value);
                        const finalPrice = Math.max(0, sessionPrice - simulatedDiscount);

                        return (
                          <div
                            key={v.code}
                            className="p-3.5 bg-[#161F30] border border-gray-800 rounded-2xl flex items-center justify-between gap-3 group hover:border-[#22B573]/40 transition-all"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-sm font-black text-[#22B573] tracking-wider">
                                  {v.code}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono ${
                                    v.type === 'percentage' && v.value === 100
                                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                      : v.type === 'percentage'
                                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                      : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                                  }`}
                                >
                                  {v.type === 'percentage'
                                    ? v.value === 100
                                      ? 'GRATIS 100%'
                                      : `DISKON ${v.value}%`
                                    : `POTONGAN Rp ${(v.value || 0).toLocaleString('id-ID')}`}
                                </span>
                              </div>
                              <p className="text-[11px] text-gray-400 truncate">
                                {v.label || (v.type === 'percentage' && v.value === 100 ? 'Bypass pembayaran kasir' : 'Kupon promosi')}
                              </p>
                              <p className="text-[10px] text-gray-400 font-mono">
                                Efek harga: -Rp {simulatedDiscount.toLocaleString('id-ID')} → Bayar Rp {finalPrice.toLocaleString('id-ID')}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveVoucher(v.code)}
                              className="p-2 bg-gray-800/80 hover:bg-rose-950/80 text-gray-400 hover:text-rose-300 rounded-xl transition-all cursor-pointer shrink-0 border border-gray-700/60"
                              title={`Hapus voucher ${v.code}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* CARD 2: KONFIGURASI PAYMENT GATEWAY (TERPISAH) */}
                <div className="p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-6">
                  <div className="flex items-center gap-3 border-b border-gray-800 pb-4">
                    <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white">Konfigurasi Payment Gateway</h3>
                      <p className="text-xs text-gray-400">Atur mode operasi, provider gateway, batas waktu QRIS, dan API keys</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                    {/* Mode Operasional */}
                    <div>
                      <label className="text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2">
                        Mode Operasi Kiosk
                      </label>
                      <select
                        value={settings.payment.mode}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            payment: { ...settings.payment, mode: e.target.value as any },
                          })
                        }
                        className="w-full px-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-sm font-semibold focus:outline-none focus:border-[#22B573]"
                      >
                        <option value="paid">Berbayar (Wajib QRIS Sebelum Foto)</option>
                        <option value="free">Gratis (Free Photo Event)</option>
                      </select>
                    </div>

                    {/* Provider */}
                    <div>
                      <label className="text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2">
                        Payment Gateway Provider
                      </label>
                      <select
                        value={settings.payment.provider}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            payment: { ...settings.payment, provider: e.target.value as any },
                          })
                        }
                        className="w-full px-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-sm font-semibold focus:outline-none focus:border-[#22B573]"
                      >
                        <option value="midtrans">Midtrans QRIS (GoPay, BCA, ShopeePay, dll)</option>
                        <option value="xendit">Xendit QRIS</option>
                        <option value="sandbox">Sandbox Mock Simulator (Internal Test)</option>
                      </select>
                    </div>

                    {/* Environment */}
                    <div>
                      <label className="text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2">
                        Environment
                      </label>
                      <select
                        value={settings.payment.environment}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            payment: { ...settings.payment, environment: e.target.value as any },
                          })
                        }
                        className="w-full px-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-sm font-semibold focus:outline-none focus:border-[#22B573]"
                      >
                        <option value="sandbox">Sandbox (Testing / Simulator)</option>
                        <option value="production">Production (Real Commercial Settlement)</option>
                      </select>
                    </div>

                    {/* QRIS Timeout */}
                    <div>
                      <label className="text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2">
                        Batas Waktu QRIS (Detik)
                      </label>
                      <input
                        type="number"
                        value={settings.payment.qrisTimeoutSeconds}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            payment: { ...settings.payment, qrisTimeoutSeconds: parseInt(e.target.value) || 300 },
                          })
                        }
                        className="w-full px-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-sm font-mono focus:outline-none focus:border-[#22B573]"
                      />
                    </div>
                  </div>

                  {/* Midtrans API Keys */}
                  <div className="pt-4 border-t border-gray-800 space-y-4">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-pink-400">
                      Kredensial API Midtrans
                    </h4>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs text-gray-400 font-semibold">Midtrans Server Key</label>
                          <button
                            type="button"
                            onClick={() => setShowServerKey(!showServerKey)}
                            className="text-[11px] text-pink-400 hover:text-pink-300 flex items-center gap-1"
                          >
                            {showServerKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            <span>{showServerKey ? 'Sembunyikan' : 'Lihat'}</span>
                          </button>
                        </div>
                        <input
                          type={showServerKey ? 'text' : 'password'}
                          value={settings.payment.midtransServerKey}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              payment: { ...settings.payment, midtransServerKey: e.target.value },
                            })
                          }
                          placeholder="SB-Mid-server-..."
                          className="w-full px-4 py-2.5 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-pink-500"
                        />
                      </div>

                      <div>
                        <label className="text-xs text-gray-400 font-semibold block mb-1.5">
                          Midtrans Client Key
                        </label>
                        <input
                          type="text"
                          value={settings.payment.midtransClientKey}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              payment: { ...settings.payment, midtransClientKey: e.target.value },
                            })
                          }
                          placeholder="SB-Mid-client-..."
                          className="w-full px-4 py-2.5 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-pink-500"
                        />
                      </div>

                      <div>
                        <label className="text-xs text-gray-400 font-semibold block mb-1.5">
                          Midtrans Merchant ID
                        </label>
                        <input
                          type="text"
                          value={settings.payment.midtransMerchantId}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              payment: { ...settings.payment, midtransMerchantId: e.target.value },
                            })
                          }
                          placeholder="M03945..."
                          className="w-full px-4 py-2.5 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-pink-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 1-Click Midtrans API Tester & Simulator Diagnostic */}
                <div className="p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        <Play className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white">Uji Koneksi Midtrans & Simulator QRIS</h3>
                        <p className="text-xs text-gray-400">
                          Tes keaslian Server Key langsung ke API Midtrans dan dapatkan URL simulator
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleTestMidtrans}
                      disabled={isTestingMidtrans}
                      className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-600/30 flex items-center gap-2 cursor-pointer"
                    >
                      {isTestingMidtrans ? (
                        <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      ) : (
                        <CheckCircle className="w-4 h-4" />
                      )}
                      <span>Test Koneksi Midtrans Sekarang</span>
                    </button>
                  </div>

                  {testMidtransResult && (
                    <div
                      className={`p-4 rounded-2xl border ${
                        testMidtransResult.success
                          ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                          : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                      }`}
                    >
                      <p className="text-xs font-bold mb-3">{testMidtransResult.message}</p>

                      {testMidtransResult.success && (
                        <div className="flex flex-col sm:flex-row items-center gap-6 p-4 bg-[#090D16] border border-gray-800 rounded-2xl">
                          {testMidtransResult.qrImageUrl && (
                            <img
                              src={testMidtransResult.qrImageUrl}
                              alt="Diagnostic QRIS"
                              className="w-40 h-40 bg-white p-2 rounded-xl object-contain shadow-lg"
                            />
                          )}

                          <div className="space-y-3 flex-1 w-full text-xs">
                            <div>
                              <span className="text-gray-400 block font-semibold">Order ID Uji Coba:</span>
                              <span className="font-mono text-white font-bold">{testMidtransResult.orderId}</span>
                            </div>

                            <div>
                              <span className="text-gray-400 block font-semibold">Nominal Sesi:</span>
                              <span className="font-mono text-emerald-400 font-bold">
                                Rp {(testMidtransResult?.amount ?? settings?.payment?.sessionPrice ?? 50000).toLocaleString('id-ID')}
                              </span>
                            </div>

                            {/* Simulator URL Copy Button & 1-Click Simulation */}
                            <div className="pt-2 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={async () => {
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
                                    } else {
                                      alert('Gagal: ' + (data.error || 'Terjadi kesalahan'));
                                    }
                                  } catch (err: any) {
                                    alert('Error: ' + err.message);
                                  }
                                }}
                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-md shadow-emerald-600/30"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>⚡ Simulasi Bayar Sukses (1-Klik)</span>
                              </button>

                              <button
                                type="button"
                                onClick={async () => {
                                  const urlToCopy = testMidtransResult.qrCodeUrl || testMidtransResult.qrString || '';
                                  await copyToClipboard(urlToCopy);
                                  alert(
                                    '✅ URL QRIS Berhasil Disalin!\n\n' +
                                    'Langkah test manual di simulator:\n' +
                                    '1. Buka simulator (https://simulator.sandbox.midtrans.com/v2/qris/index)\n' +
                                    '2. Paste ke kolom "QR Code Image Url"\n' +
                                    '3. Klik "Scan QR" lalu klik "Pay".'
                                  );
                                }}
                                className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700 rounded-xl font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5 text-pink-400" />
                                <span>Salin URL QRIS</span>
                              </button>

                              <a
                                href="https://simulator.sandbox.midtrans.com/v2/qris/index"
                                target="_blank"
                                rel="noreferrer"
                                className="px-4 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700 rounded-xl font-bold flex items-center gap-1.5 transition-all"
                              >
                                <span>Buka Simulator Midtrans v2</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </div>

                            <p className="text-[11px] text-gray-400">
                              💡 <em>Catatan:</em> Midtrans Simulator resmi menggunakan <code>/v2/qris/index</code> untuk QRIS dinamis modern. Atau gunakan tombol <strong>⚡ Simulasi Bayar Sukses</strong> untuk instan test tanpa perlu membuka tab baru.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

              </div>
            )}

            {/* ================= TAB 3: TEMPLATES ================= */}
            {activeTab === 'templates' && (
              <div className="space-y-6 animate-fade-in">
                {/* Header & Metric Summary */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-5 bg-[#111827] border border-gray-800/80 rounded-2xl flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">Total Template</p>
                      <h4 className="text-2xl font-black text-white mt-1">{templates.length}</h4>
                    </div>
                    <div className="p-3 bg-pink-500/10 text-pink-400 rounded-xl border border-pink-500/20">
                      <Layers className="w-6 h-6" />
                    </div>
                  </div>

                  <div className="p-5 bg-[#111827] border border-gray-800/80 rounded-2xl flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">Aktif di Kiosk</p>
                      <h4 className="text-2xl font-black text-emerald-400 mt-1">
                        {templates.filter((t) => t.isActive !== false).length}
                      </h4>
                    </div>
                    <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                  </div>

                  <div className="p-5 bg-[#111827] border border-gray-800/80 rounded-2xl flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">Nonaktif (Disembunyikan)</p>
                      <h4 className="text-2xl font-black text-gray-400 mt-1">
                        {templates.filter((t) => t.isActive === false).length}
                      </h4>
                    </div>
                    <div className="p-3 bg-gray-800 text-gray-400 rounded-xl border border-gray-700">
                      <X className="w-6 h-6" />
                    </div>
                  </div>
                </div>

                {/* Upload Card */}
                <div className="p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-4">
                  <div className="flex items-center gap-3 border-b border-gray-800 pb-4">
                    <div className="p-2.5 rounded-xl bg-pink-500/10 text-pink-400 border border-pink-500/20">
                      <Upload className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white">Upload Template Strip Foto Baru (New Template)</h3>
                      <p className="text-xs text-gray-400">
                        Format PNG transparan atau green screen Chroma-Key (#00FF00) ukuran 1333x1999 piksel
                      </p>
                    </div>
                  </div>

                  {/* Syarat & Panduan Upload Template */}
                  <div className="p-4 bg-[#161F30] border border-indigo-500/30 rounded-2xl space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-indigo-300 uppercase tracking-wider">
                      <Sparkles className="w-4 h-4 text-indigo-400 shrink-0" />
                      <span>Syarat & Panduan Upload Template Strip</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] text-gray-300 leading-relaxed">
                      <ul className="space-y-1.5 list-disc list-inside">
                        <li>
                          <strong className="text-white">Format & Ukuran:</strong> File wajib <strong className="text-pink-400">PNG</strong> (maks. 35 MB), resolusi rekomendasi <strong className="text-white">1333 × 1999 px</strong> (rasio 2:3 / kertas 4R 4×6&quot;).
                        </li>
                        <li>
                          <strong className="text-white">Lubang Foto (Slot):</strong> Area foto harus <strong className="text-emerald-400">transparan</strong> (alpha) atau hijau Chroma-Key (<code className="text-emerald-300">#00FF00</code>).
                        </li>
                        <li>
                          <strong className="text-white">Jarak Antar Slot:</strong> Pastikan tiap kotak lubang foto <strong className="text-white">terpisah</strong> (tidak menyatu) dan luasnya minimal 1,5% dari kanvas agar terbaca otomatis.
                        </li>
                      </ul>
                      <ul className="space-y-1.5 list-disc list-inside">
                        <li>
                          <strong className="text-white">2 Strip (2×6 × 2):</strong> Posisikan lubang foto berurutan di kolom kiri &amp; kanan secara simetris dari atas ke bawah.
                        </li>
                        <li>
                          <strong className="text-white">1 Strip (Full 4×6):</strong> Lubang foto bebas di kanvas 4×6 (bertumpuk penuh atau grid 2×2); tiap lubang dihitung sebagai pose unik.
                        </li>
                        <li>
                          <strong className="text-white">Auto / Edit Ulang:</strong> Pilih <em>Auto-Deteksi</em> atau atur manual, lalu bisa diubah kapan saja lewat tombol <strong className="text-indigo-300">Atur Strip</strong>.
                        </li>
                      </ul>
                    </div>
                  </div>

                  {templateUploadMessage && (
                    <div className="p-4 bg-emerald-950/60 border border-emerald-500/50 rounded-2xl text-emerald-300 text-xs font-semibold animate-fade-in flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      <span>{templateUploadMessage}</span>
                    </div>
                  )}

                  <form onSubmit={handleUploadTemplate} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2">
                          Nama / Judul Template
                        </label>
                        <input
                          type="text"
                          placeholder="Contoh: Elegant Vintage Floral Strip"
                          value={templateTitle}
                          onChange={(e) => setTemplateTitle(e.target.value)}
                          className="w-full px-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-xs focus:outline-none focus:border-pink-500"
                        />
                      </div>

                      <div>
                        <label className="text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2">
                          Pengaturan Strip (Layout 4x6)
                        </label>
                        <select
                          value={templateStripCount}
                          onChange={(e) => setTemplateStripCount((parseInt(e.target.value) || 0) as 0 | 1 | 2)}
                          className="w-full px-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-xs font-semibold focus:outline-none focus:border-pink-500 cursor-pointer"
                        >
                          <option value={0}>Auto-Deteksi dari Gambar</option>
                          <option value={2}>2 Strip (2x6 × 2 di kertas 4x6)</option>
                          <option value={1}>1 Strip (Full Frame 4x6)</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2">
                          Jumlah Jepretan (Pose)
                        </label>
                        <select
                          value={templatePoseCount}
                          onChange={(e) => setTemplatePoseCount(parseInt(e.target.value) || 0)}
                          className="w-full px-4 py-3 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-xs font-semibold focus:outline-none focus:border-pink-500 cursor-pointer"
                        >
                          <option value={0}>Auto-Deteksi dari Slot Lubang</option>
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                            <option key={num} value={num}>
                              {num} Pose ({num}x Jepretan)
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs text-gray-300 font-bold uppercase tracking-wider block mb-2">
                        Pilih File PNG Transparan (1333x1999 px)
                      </label>
                      <input
                        type="file"
                        accept="image/png"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            const file = e.target.files[0];
                            setTemplateFile(file);
                            const url = URL.createObjectURL(file);
                            setTemplateFilePreview(url);
                          } else {
                            setTemplateFile(null);
                            setTemplateFilePreview(null);
                          }
                        }}
                        className="w-full px-4 py-3 bg-[#161F30] border border-dashed border-gray-700 rounded-xl text-gray-300 text-xs file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-pink-600 file:text-white hover:file:bg-pink-500 cursor-pointer"
                      />
                    </div>

                    {/* Image Preview if selected */}
                    {templateFilePreview && (
                      <div className="p-3 bg-[#161F30] border border-gray-800 rounded-2xl flex items-center gap-4 animate-fade-in">
                        <img
                          src={templateFilePreview}
                          alt="Preview Upload"
                          className="w-16 h-24 object-contain rounded-lg bg-black/60 p-1 border border-gray-700 shrink-0"
                        />
                        <div className="text-xs">
                          <p className="font-bold text-white">{templateFile?.name}</p>
                          <p className="text-gray-400 mt-0.5">
                            Ukuran: {templateFile ? (templateFile.size / 1024 / 1024).toFixed(2) : 0} MB
                          </p>
                          <p className="text-pink-400 text-[11px] mt-1">
                            Slot foto akan dideteksi secara otomatis oleh AI Smart Inspector saat tombol ditekan.
                          </p>
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isUploadingTemplate || !templateFile}
                      className="px-6 py-3 bg-gradient-to-r from-pink-600 to-rose-500 hover:from-pink-500 hover:to-rose-400 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-pink-600/30 flex items-center gap-2 cursor-pointer"
                    >
                      {isUploadingTemplate ? (
                        <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      <span>Proses & Simpan Template</span>
                    </button>
                  </form>
                </div>

                {/* Templates List & Filter Controls */}
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-gray-300">
                      Daftar Template Tersedia ({templates.length})
                    </h3>

                    {/* Filter Pills */}
                    <div className="flex bg-[#161F30] p-1 rounded-xl border border-gray-800 text-xs font-bold gap-1">
                      <button
                        type="button"
                        onClick={() => setTemplateFilter('all')}
                        className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                          templateFilter === 'all'
                            ? 'bg-pink-600 text-white shadow-md'
                            : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        Semua ({templates.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setTemplateFilter('active')}
                        className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                          templateFilter === 'active'
                            ? 'bg-emerald-600 text-white shadow-md'
                            : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        🟢 Aktif ({templates.filter((t) => t.isActive !== false).length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setTemplateFilter('inactive')}
                        className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                          templateFilter === 'inactive'
                            ? 'bg-gray-700 text-white shadow-md'
                            : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        ⚪ Nonaktif ({templates.filter((t) => t.isActive === false).length})
                      </button>
                    </div>
                  </div>

                  {/* Template Cards Grid */}
                  {templates.filter((tpl) => {
                    if (templateFilter === 'active') return tpl.isActive !== false;
                    if (templateFilter === 'inactive') return tpl.isActive === false;
                    return true;
                  }).length === 0 ? (
                    <div className="p-12 text-center bg-[#111827] border border-gray-800 rounded-3xl text-gray-400 text-xs">
                      Tidak ada template pada filter ini.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {templates
                        .filter((tpl) => {
                          if (templateFilter === 'active') return tpl.isActive !== false;
                          if (templateFilter === 'inactive') return tpl.isActive === false;
                          return true;
                        })
                        .map((tpl) => {
                          const isActive = tpl.isActive !== false;
                          return (
                            <div
                              key={tpl.id}
                              className={`p-4 bg-[#111827] border rounded-3xl flex flex-col justify-between space-y-4 shadow-xl transition-all ${
                                isActive
                                  ? 'border-gray-800/80 hover:border-pink-500/50'
                                  : 'border-dashed border-gray-800/60 opacity-60 hover:opacity-100'
                              }`}
                            >
                              <div className="flex gap-4 items-start">
                                <div className="relative shrink-0">
                                  <img
                                    src={getApiUrl(`/api/templates/${tpl.id}/preview`)}
                                    alt={tpl.title}
                                    className="w-24 h-36 object-contain rounded-xl bg-black/60 p-1 border border-gray-800 shadow"
                                    onError={(e) => {
                                      // Fallback placeholder if image load fails
                                      (e.target as HTMLElement).style.opacity = '0.5';
                                    }}
                                  />
                                  <span
                                    className={`absolute top-1.5 left-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded shadow ${
                                      isActive
                                        ? 'bg-emerald-500/90 text-white'
                                        : 'bg-gray-700/90 text-gray-300'
                                    }`}
                                  >
                                    {isActive ? 'Aktif' : 'Off'}
                                  </span>
                                </div>

                                <div className="flex-1 overflow-hidden">
                                  <div className="flex items-center justify-between gap-1">
                                    <h4 className="text-sm font-bold text-white truncate" title={tpl.title}>
                                      {tpl.title}
                                    </h4>
                                  </div>

                                  <div className="mt-1.5 flex flex-wrap gap-1">
                                    <span className="text-[10px] bg-indigo-500/10 text-indigo-300 border border-indigo-500/20 px-2 py-0.5 rounded-md font-mono font-bold">
                                      {tpl.stripCount === 1 ? '1 Strip (4x6)' : '2 Strip (2x6)'}
                                    </span>
                                    <span className="text-[10px] bg-pink-500/10 text-pink-400 border border-pink-500/20 px-2 py-0.5 rounded-md font-mono font-bold">
                                      {tpl.poseCount} Pose ({tpl.allSlots?.length || 0} Kotak)
                                    </span>
                                  </div>

                                  <p className="text-[10px] text-gray-400 font-mono mt-2">
                                    {tpl.canvasWidth}x{tpl.canvasHeight} px
                                  </p>
                                  <p className="text-[10px] text-gray-500 truncate mt-0.5" title={tpl.filename}>
                                    {tpl.filename}
                                  </p>

                                  <div className="mt-2.5">
                                    <span
                                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg border ${
                                        isActive
                                          ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/30'
                                          : 'bg-gray-800 text-gray-400 border-gray-700'
                                      }`}
                                    >
                                      <span
                                        className={`w-2 h-2 rounded-full ${
                                          isActive ? 'bg-emerald-400 animate-pulse' : 'bg-gray-500'
                                        }`}
                                      />
                                      <span>{isActive ? 'Aktif di Kiosk' : 'Nonaktif / Sembunyi'}</span>
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Inline Strip & Pose Editor */}
                              {editingTemplateId === tpl.id && (
                                <div className="p-3 bg-[#161F30] border border-indigo-500/30 rounded-2xl space-y-2.5 animate-fade-in">
                                  <div className="grid grid-cols-2 gap-2">
                                    <div>
                                      <label className="text-[10px] text-gray-400 font-bold uppercase block mb-1">
                                        Layout Strip
                                      </label>
                                      <select
                                        value={editTemplateStripCount}
                                        onChange={(e) => setEditTemplateStripCount(parseInt(e.target.value) === 1 ? 1 : 2)}
                                        className="w-full px-2.5 py-1.5 bg-[#0F172A] border border-gray-700 rounded-lg text-white text-xs font-semibold focus:outline-none focus:border-indigo-500"
                                      >
                                        <option value={2}>2 Strip (2x6)</option>
                                        <option value={1}>1 Strip (4x6)</option>
                                      </select>
                                    </div>
                                    <div>
                                      <label className="text-[10px] text-gray-400 font-bold uppercase block mb-1">
                                        Jepretan (Pose)
                                      </label>
                                      <select
                                        value={editTemplatePoseCount}
                                        onChange={(e) => setEditTemplatePoseCount(parseInt(e.target.value) || 3)}
                                        className="w-full px-2.5 py-1.5 bg-[#0F172A] border border-gray-700 rounded-lg text-white text-xs font-semibold focus:outline-none focus:border-indigo-500"
                                      >
                                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                                          <option key={num} value={num}>
                                            {num} Pose
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  </div>
                                  <div className="flex justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setEditingTemplateId(null)}
                                      className="px-2.5 py-1 text-[11px] font-semibold text-gray-400 hover:text-white rounded-lg cursor-pointer"
                                    >
                                      Batal
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isSavingTemplateConfig}
                                      onClick={() => handleSaveTemplateConfig(tpl.id)}
                                      className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-[11px] font-bold rounded-lg cursor-pointer"
                                    >
                                      {isSavingTemplateConfig ? 'Menyimpan...' : 'Simpan'}
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Action Footer: Toggle Active / Edit Strip / Delete */}
                              <div className="flex items-center justify-between gap-2 pt-3 border-t border-gray-800/80">
                                <button
                                  type="button"
                                  onClick={() => handleToggleTemplate(tpl.id, isActive)}
                                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                                    isActive
                                      ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                      : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20'
                                  }`}
                                >
                                  {isActive ? (
                                    <>
                                      <X className="w-3.5 h-3.5" />
                                      <span>Nonaktifkan</span>
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>Aktifkan</span>
                                    </>
                                  )}
                                </button>

                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (editingTemplateId === tpl.id) {
                                        setEditingTemplateId(null);
                                      } else {
                                        setEditingTemplateId(tpl.id);
                                        setEditTemplatePoseCount(tpl.poseCount || 3);
                                        setEditTemplateStripCount(tpl.stripCount === 1 ? 1 : 2);
                                      }
                                    }}
                                    className="px-2.5 py-2 text-indigo-300 hover:text-white hover:bg-indigo-500/20 rounded-xl transition-all cursor-pointer border border-indigo-500/20 text-xs font-semibold"
                                    title="Atur Strip & Pose"
                                  >
                                    Atur Strip
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleDeleteTemplate(tpl.id, tpl.title)}
                                    className="p-2 text-gray-400 hover:text-rose-400 hover:bg-rose-950/40 rounded-xl transition-all cursor-pointer border border-transparent hover:border-rose-500/20 flex items-center gap-1 text-xs font-semibold"
                                    title="Hapus Template"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ================= TAB 4: TRANSAKSI & SESI ================= */}
            {activeTab === 'transactions' && (
              <div className="space-y-6 animate-fade-in">
                {/* Metrics Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-5 bg-[#111827] border border-gray-800/80 rounded-2xl">
                    <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider block mb-1">
                      Total Omzet (Settle)
                    </span>
                    <div className="text-2xl font-display font-black text-emerald-400 font-mono">
                      Rp {(transactionStats?.totalGrossAmount ?? 0).toLocaleString('id-ID')}
                    </div>
                  </div>

                  <div className="p-5 bg-[#111827] border border-gray-800/80 rounded-2xl">
                    <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider block mb-1">
                      Transaksi Selesai
                    </span>
                    <div className="text-2xl font-display font-black text-white font-mono">
                      {(transactionStats?.paidCount ?? 0)} Sesi
                    </div>
                  </div>

                  <div className="p-5 bg-[#111827] border border-gray-800/80 rounded-2xl">
                    <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider block mb-1">
                      Voucher / Kasir Bypass
                    </span>
                    <div className="text-2xl font-display font-black text-pink-400 font-mono">
                      {(transactionStats?.voucherCount ?? 0)} Sesi
                    </div>
                  </div>

                  <div className="p-5 bg-[#111827] border border-gray-800/80 rounded-2xl">
                    <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider block mb-1">
                      Total Upaya Transaksi
                    </span>
                    <div className="text-2xl font-display font-black text-gray-300 font-mono">
                      {(transactionStats?.totalTransactions ?? transactions.length)}
                    </div>
                  </div>
                </div>

                {/* Filter and Export Bar */}
                <div className="p-4 bg-[#111827] border border-gray-800/80 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-2 w-full md:w-auto">
                    <div className="relative flex-1 md:w-64">
                      <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
                      <input
                        type="text"
                        placeholder="Cari Order / Sesi ID..."
                        value={txSearch}
                        onChange={(e) => setTxSearch(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-xs focus:outline-none focus:border-pink-500"
                      />
                    </div>

                    <select
                      value={txFilterStatus}
                      onChange={(e) => setTxFilterStatus(e.target.value as any)}
                      className="px-3 py-2 bg-[#161F30] border border-gray-700/80 rounded-xl text-white text-xs font-semibold focus:outline-none focus:border-pink-500"
                    >
                      <option value="ALL">Semua Status</option>
                      <option value="PAID">PAID (Sukses)</option>
                      <option value="PENDING">PENDING</option>
                      <option value="VOUCHER">VOUCHER</option>
                      <option value="CANCELLED">CANCELLED</option>
                    </select>
                  </div>

                  <a
                    href={getApiUrl('/api/admin/transactions?export=csv')}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700/80 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-pink-400" />
                    <span>Download Laporan CSV</span>
                  </a>
                </div>

                {/* Ledger Table */}
                <div className="bg-[#111827] border border-gray-800/80 rounded-3xl overflow-hidden shadow-lg">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#161F30] text-gray-400 uppercase font-mono tracking-wider border-b border-gray-800">
                        <tr>
                          <th className="py-3 px-4">Waktu</th>
                          <th className="py-3 px-4">Order ID</th>
                          <th className="py-3 px-4">Session ID</th>
                          <th className="py-3 px-4">Provider</th>
                          <th className="py-3 px-4">Nominal</th>
                          <th className="py-3 px-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-800/60 font-mono">
                        {filteredTransactions.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-gray-500 italic">
                              Tidak ada riwayat transaksi yang cocok.
                            </td>
                          </tr>
                        ) : (
                          filteredTransactions.map((tx) => (
                            <tr key={tx.orderId} className="hover:bg-[#161F30]/40 transition-colors">
                              <td className="py-3 px-4 text-gray-400">
                                {new Date(tx.paidAt || tx.expiresAt).toLocaleTimeString('id-ID')}
                              </td>
                              <td className="py-3 px-4 font-bold text-white">{tx.orderId}</td>
                              <td className="py-3 px-4 text-gray-400 truncate max-w-[120px]">{tx.sessionId}</td>
                              <td className="py-3 px-4 uppercase text-gray-400">{tx.provider}</td>
                              <td className="py-3 px-4 text-emerald-400 font-bold">
                                Rp {(tx.amount ?? 0).toLocaleString('id-ID')}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                                    tx.status === 'PAID'
                                      ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/40'
                                      : tx.status === 'VOUCHER'
                                      ? 'bg-purple-950/60 text-purple-400 border border-purple-500/40'
                                      : tx.status === 'PENDING'
                                      ? 'bg-amber-950/60 text-amber-400 border border-amber-500/40'
                                      : 'bg-rose-950/60 text-rose-400 border border-rose-500/40'
                                  }`}
                                >
                                  {tx.status}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 5: LOG HISTORI FOTO ================= */}
            {activeTab === 'gallery' && (
              <div className="space-y-6 animate-fade-in">
                {/* Stats Header */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="p-4 bg-[#111827] border border-gray-800/80 rounded-2xl flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-pink-500/10 text-pink-400 border border-pink-500/20">
                      <Images className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[11px] text-gray-400 font-medium">Total Sesi Foto</p>
                      <p className="text-xl font-bold font-mono text-white">{photoSessions.length}</p>
                    </div>
                  </div>

                  <div className="p-4 bg-[#111827] border border-gray-800/80 rounded-2xl flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                      <Layers className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[11px] text-gray-400 font-medium">Dengan Strip 4x6</p>
                      <p className="text-xl font-bold font-mono text-cyan-400">
                        {photoSessions.filter((s) => s.hasPrint || s.hasStrip).length}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 bg-[#111827] border border-gray-800/80 rounded-2xl flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      <Film className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[11px] text-gray-400 font-medium">Video Boomerang</p>
                      <p className="text-xl font-bold font-mono text-amber-400">
                        {photoSessions.filter((s) => s.hasBoomerang).length}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 bg-[#111827] border border-gray-800/80 rounded-2xl flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      <Camera className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[11px] text-gray-400 font-medium">Total Pose Tersimpan</p>
                      <p className="text-xl font-bold font-mono text-emerald-400">
                        {photoSessions.reduce((acc, s) => acc + s.poseCount, 0)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Reprint Message Banner */}
                {reprintMessage && (
                  <div className="p-4 bg-pink-950/40 border border-pink-500/40 rounded-2xl flex items-center justify-between text-xs text-pink-300 animate-fade-in shadow-lg">
                    <div className="flex items-center gap-2">
                      <Printer className="w-4 h-4 text-pink-400 shrink-0" />
                      <span>{reprintMessage}</span>
                    </div>
                    <button
                      onClick={() => setReprintMessage(null)}
                      className="text-pink-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Search & Filter Bar */}
                <div className="flex flex-col md:flex-row items-center justify-between gap-3 bg-[#111827] p-4 rounded-2xl border border-gray-800/80">
                  <div className="flex-1 w-full flex items-center gap-2 bg-[#161F30] px-3.5 py-2 rounded-xl border border-gray-800">
                    <Search className="w-4 h-4 text-gray-400 shrink-0" />
                    <input
                      type="text"
                      placeholder="Cari ID Sesi (contoh: mwvudlac) atau tanggal..."
                      value={photoSearch}
                      onChange={(e) => setPhotoSearch(e.target.value)}
                      className="w-full bg-transparent text-xs text-gray-200 focus:outline-none placeholder-gray-500 font-mono"
                    />
                    {photoSearch && (
                      <button
                        onClick={() => setPhotoSearch('')}
                        className="text-gray-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
                    <button
                      onClick={() => setPhotoFilter('ALL')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                        photoFilter === 'ALL'
                          ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                          : 'bg-[#161F30] text-gray-400 hover:text-white border border-gray-800'
                      }`}
                    >
                      Semua ({photoSessions.length})
                    </button>
                    <button
                      onClick={() => setPhotoFilter('PRINT')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                        photoFilter === 'PRINT'
                          ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                          : 'bg-[#161F30] text-gray-400 hover:text-white border border-gray-800'
                      }`}
                    >
                      Strip Foto ({photoSessions.filter((s) => s.hasPrint || s.hasStrip).length})
                    </button>
                    <button
                      onClick={() => setPhotoFilter('BOOMERANG')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                        photoFilter === 'BOOMERANG'
                          ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                          : 'bg-[#161F30] text-gray-400 hover:text-white border border-gray-800'
                      }`}
                    >
                      Boomerang ({photoSessions.filter((s) => s.hasBoomerang).length})
                    </button>

                    <button
                      onClick={fetchPhotoHistory}
                      disabled={isLoadingPhotos}
                      className="p-2 bg-[#161F30] hover:bg-gray-800 text-gray-300 border border-gray-800 rounded-xl transition-all cursor-pointer shrink-0"
                      title="Refresh Log Foto"
                    >
                      <RefreshCw className={`w-4 h-4 ${isLoadingPhotos ? 'animate-spin text-pink-400' : ''}`} />
                    </button>
                  </div>
                </div>

                {/* Photo Cards Grid */}
                {photoSessions.length === 0 ? (
                  <div className="p-12 text-center bg-[#111827] border border-gray-800/80 rounded-3xl space-y-3">
                    <Images className="w-12 h-12 text-gray-600 mx-auto" />
                    <p className="text-gray-300 text-sm font-bold">Belum ada histori sesi foto</p>
                    <p className="text-gray-500 text-xs">
                      Foto dan video yang diambil oleh pengunjung kiosk akan otomatis tersimpan dan terarsip di sini.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                    {photoSessions
                      .filter((s) => {
                        const matchSearch =
                          photoSearch === '' ||
                          s.sessionId.toLowerCase().includes(photoSearch.toLowerCase()) ||
                          new Date(s.createdAt).toLocaleDateString('id-ID').includes(photoSearch);
                        if (!matchSearch) return false;
                        if (photoFilter === 'PRINT') return s.hasPrint || s.hasStrip;
                        if (photoFilter === 'BOOMERANG') return s.hasBoomerang;
                        return true;
                      })
                      .map((session) => (
                        <div
                          key={session.sessionId}
                          className="bg-[#111827] border border-gray-800/80 rounded-2xl overflow-hidden hover:border-pink-500/50 transition-all flex flex-col group shadow-lg"
                        >
                          {/* Image Thumbnail Box */}
                          <div
                            onClick={() => {
                              setSelectedSession(session);
                              setSelectedMediaMode(session.hasPrint ? 'print' : (session.hasStrip ? 'strip' : 'poses'));
                            }}
                            className="aspect-[2/3] bg-black/60 relative overflow-hidden cursor-pointer flex items-center justify-center"
                          >
                            {session.thumbUrl ? (
                              <img
                                src={getApiUrl(session.thumbUrl)}
                                alt={`Sesi ${session.sessionId}`}
                                loading="lazy"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : (
                              <div className="flex flex-col items-center gap-2 text-gray-600">
                                <Images className="w-8 h-8" />
                                <span className="text-[10px]">No Thumbnail</span>
                              </div>
                            )}

                            {/* Floating Badges */}
                            <div className="absolute top-2 left-2 flex flex-col gap-1">
                              <span className="px-2 py-0.5 bg-black/75 backdrop-blur-md rounded-md text-[10px] font-mono font-bold text-gray-200 border border-white/10 shadow">
                                {new Date(session.createdAt).toLocaleDateString('id-ID', {
                                  day: '2-digit',
                                  month: 'short',
                                })}
                              </span>
                            </div>

                            <div className="absolute top-2 right-2 flex flex-col gap-1 items-end">
                              {session.hasPrint && (
                                <span className="px-2 py-0.5 bg-pink-600/90 text-white rounded-md text-[9px] font-bold shadow">
                                  4x6 Strip
                                </span>
                              )}
                              {session.hasBoomerang && (
                                <span className="px-2 py-0.5 bg-amber-500/90 text-black rounded-md text-[9px] font-bold shadow flex items-center gap-0.5">
                                  <Film className="w-2.5 h-2.5" /> MP4
                                </span>
                              )}
                              {session.poseCount > 0 && (
                                <span className="px-2 py-0.5 bg-cyan-600/90 text-white rounded-md text-[9px] font-bold shadow">
                                  {session.poseCount} Pose
                                </span>
                              )}
                            </div>

                            {/* Hover Quick Preview Pill */}
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <span className="px-3 py-1.5 bg-pink-600/90 text-white text-xs font-bold rounded-xl shadow-lg flex items-center gap-1.5 transform translate-y-2 group-hover:translate-y-0 transition-transform">
                                <Eye className="w-3.5 h-3.5" /> Buka Detail
                              </span>
                            </div>
                          </div>

                          {/* Card Footer Info & Actions */}
                          <div className="p-3 bg-[#0E1424] border-t border-gray-800/80 flex flex-col gap-2">
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-xs font-bold text-pink-400 truncate max-w-[140px]">
                                {session.sessionId}
                              </span>
                              <span className="text-[10px] text-gray-400 font-mono">
                                {new Date(session.createdAt).toLocaleTimeString('id-ID', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5 pt-1">
                              {session.hasPrint ? (
                                <button
                                  onClick={() => handleReprintSession(session.sessionId)}
                                  disabled={isReprinting}
                                  className="py-1.5 px-2 bg-[#161F30] hover:bg-pink-950/60 hover:text-pink-300 text-gray-300 border border-gray-700/60 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
                                  title="Cetak Ulang Strip Foto ke Printer Kiosk"
                                >
                                  <Printer className="w-3 h-3 text-pink-400" />
                                  <span>Cetak Ulang</span>
                                </button>
                              ) : (
                                <div className="py-1.5 px-2 text-[10px] text-gray-500 text-center font-mono">
                                  Non-cetak
                                </div>
                              )}

                              <a
                                href={getApiUrl(`/share/${session.sessionId}`)}
                                target="_blank"
                                rel="noreferrer"
                                className="py-1.5 px-2 bg-[#161F30] hover:bg-gray-800 text-gray-300 border border-gray-700/60 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer text-center"
                                title="Buka Halaman Mobile QR Tamu"
                              >
                                <ExternalLink className="w-3 h-3 text-cyan-400" />
                                <span>QR Tamu</span>
                              </a>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                )}

                {/* Lightbox / Detail Modal */}
                {selectedSession && (
                  <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 md:p-6 animate-fade-in">
                    <div className="bg-[#0D121F] border border-gray-800 rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
                      {/* Modal Header */}
                      <div className="px-6 py-4 bg-[#111827] border-b border-gray-800 flex items-center justify-between shrink-0">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-pink-500/10 rounded-xl text-pink-400 border border-pink-500/20">
                            <Images className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-bold text-white">Sesi {selectedSession.sessionId}</h3>
                              <button
                                onClick={() => copyToClipboard(selectedSession.sessionId)}
                                className="p-1 hover:text-pink-400 text-gray-400 transition-colors cursor-pointer"
                                title="Salin Session ID"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className="text-[11px] text-gray-400 font-mono">
                              Waktu Pengambilan:{' '}
                              {selectedSession?.createdAt
                                ? new Date(selectedSession.createdAt).toLocaleString('id-ID', {
                                    dateStyle: 'full',
                                    timeStyle: 'short',
                                  })
                                : '-'}
                            </p>
                          </div>
                        </div>

                        <button
                          onClick={() => setSelectedSession(null)}
                          className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-xl transition-all cursor-pointer"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      {/* Modal View Selector Tabs */}
                      <div className="px-6 py-2.5 bg-[#0A0E18] border-b border-gray-800/80 flex items-center gap-2 overflow-x-auto shrink-0">
                        {selectedSession.hasPrint && (
                          <button
                            onClick={() => setSelectedMediaMode('print')}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                              selectedMediaMode === 'print'
                                ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                                : 'text-gray-400 hover:text-white bg-gray-800/40'
                            }`}
                          >
                            Cetak 4x6 2-Up
                          </button>
                        )}
                        {selectedSession.hasStrip && (
                          <button
                            onClick={() => setSelectedMediaMode('strip')}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                              selectedMediaMode === 'strip'
                                ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                                : 'text-gray-400 hover:text-white bg-gray-800/40'
                            }`}
                          >
                            Strip Tunggal
                          </button>
                        )}
                        {selectedSession.poses.length > 0 && (
                          <button
                            onClick={() => setSelectedMediaMode('poses')}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                              selectedMediaMode === 'poses'
                                ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                                : 'text-gray-400 hover:text-white bg-gray-800/40'
                            }`}
                          >
                            Pose Individual HD ({selectedSession.poses.length})
                          </button>
                        )}
                        {selectedSession.hasBoomerang && (
                          <button
                            onClick={() => setSelectedMediaMode('boomerang')}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                              selectedMediaMode === 'boomerang'
                                ? 'bg-pink-600 text-white shadow-md shadow-pink-600/30'
                                : 'text-gray-400 hover:text-white bg-gray-800/40'
                            }`}
                          >
                            Video Boomerang
                          </button>
                        )}
                      </div>

                      {/* Modal Preview Body */}
                      <div className="flex-1 p-6 overflow-y-auto flex items-center justify-center bg-[#070B14]">
                        {selectedMediaMode === 'print' && selectedSession.printUrl && (
                          <div className="flex flex-col items-center gap-4 max-h-full">
                            <img
                              src={getApiUrl(selectedSession.printUrl)}
                              alt="Print 4x6 2-Up"
                              className="max-h-[55vh] object-contain rounded-xl border border-gray-800 shadow-2xl"
                            />
                            <div className="flex items-center gap-3">
                              <a
                                href={getApiUrl(selectedSession.printUrl)}
                                download={`print_4x6_${selectedSession.sessionId}.jpg`}
                                className="px-4 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700 rounded-xl text-xs font-bold transition-all flex items-center gap-2"
                              >
                                <Download className="w-3.5 h-3.5 text-pink-400" /> Unduh File Cetak 4x6
                              </a>
                            </div>
                          </div>
                        )}

                        {selectedMediaMode === 'strip' && selectedSession.stripUrl && (
                          <div className="flex flex-col items-center gap-4 max-h-full">
                            <img
                              src={getApiUrl(selectedSession.stripUrl)}
                              alt="Photo Strip"
                              className="max-h-[55vh] object-contain rounded-xl border border-gray-800 shadow-2xl"
                            />
                            <div className="flex items-center gap-3">
                              <a
                                href={getApiUrl(selectedSession.stripUrl)}
                                download={`strip_${selectedSession.sessionId}.jpg`}
                                className="px-4 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700 rounded-xl text-xs font-bold transition-all flex items-center gap-2"
                              >
                                <Download className="w-3.5 h-3.5 text-pink-400" /> Unduh Strip Foto
                              </a>
                            </div>
                          </div>
                        )}

                        {selectedMediaMode === 'poses' && (
                          <div className="w-full">
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                              {selectedSession.poses.map((poseUrl, idx) => (
                                <div
                                  key={idx}
                                  className="bg-[#111827] p-2.5 rounded-2xl border border-gray-800 flex flex-col gap-2"
                                >
                                  <div className="aspect-[3/2] bg-black rounded-xl overflow-hidden relative flex items-center justify-center">
                                    <img
                                      src={getApiUrl(poseUrl)}
                                      alt={`Pose ${idx + 1}`}
                                      className="w-full h-full object-cover"
                                    />
                                    <span className="absolute top-1.5 left-1.5 px-2 py-0.5 bg-black/75 rounded text-[10px] font-bold text-white shadow">
                                      Pose {idx + 1}
                                    </span>
                                  </div>
                                  <a
                                    href={getApiUrl(poseUrl)}
                                    download={`pose_${idx + 1}_${selectedSession.sessionId}.jpg`}
                                    className="w-full py-1.5 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700 rounded-lg text-xs font-bold text-center flex items-center justify-center gap-1.5 transition-all"
                                  >
                                    <Download className="w-3 h-3 text-cyan-400" /> Unduh Pose {idx + 1}
                                  </a>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {selectedMediaMode === 'boomerang' && selectedSession.boomerangMp4Url && (
                          <div className="flex flex-col items-center gap-4 max-h-full">
                            <div className="aspect-[2/3] max-h-[50vh] bg-black rounded-2xl overflow-hidden border border-gray-800 shadow-2xl">
                              <video
                                src={getApiUrl(selectedSession.boomerangMp4Url)}
                                autoPlay
                                loop
                                muted
                                playsInline
                                controls
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="flex items-center gap-3">
                              <a
                                href={getApiUrl(selectedSession.boomerangMp4Url)}
                                download={`boomerang_${selectedSession.sessionId}.mp4`}
                                className="px-4 py-2 bg-gradient-to-r from-yellow-500 to-amber-600 text-white rounded-xl text-xs font-bold shadow-lg flex items-center gap-2"
                              >
                                <Download className="w-3.5 h-3.5" /> Unduh MP4
                              </a>
                              {selectedSession.boomerangGifUrl && (
                                <a
                                  href={getApiUrl(selectedSession.boomerangGifUrl)}
                                  download={`boomerang_${selectedSession.sessionId}.gif`}
                                  className="px-4 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700 rounded-xl text-xs font-bold flex items-center gap-2"
                                >
                                  <Download className="w-3.5 h-3.5" /> Unduh GIF
                                </a>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Modal Footer Controls */}
                      <div className="px-6 py-4 bg-[#111827] border-t border-gray-800 flex items-center justify-between shrink-0">
                        <div className="flex items-center gap-2">
                          <a
                            href={getApiUrl(`/share/${selectedSession.sessionId}`)}
                            target="_blank"
                            rel="noreferrer"
                            className="px-4 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700 rounded-xl text-xs font-bold flex items-center gap-2 transition-all"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-cyan-400" /> Buka Halaman Mobile Tamu
                          </a>
                        </div>

                        <div className="flex items-center gap-3">
                          {selectedSession.hasPrint && (
                            <button
                              onClick={() => handleReprintSession(selectedSession.sessionId)}
                              disabled={isReprinting}
                              className="px-5 py-2.5 bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-pink-600/30 flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
                            >
                              <Printer className="w-4 h-4" />
                              <span>{isReprinting ? 'Mengirim ke Printer...' : 'Cetak Ulang Sesi Ini'}</span>
                            </button>
                          )}
                          <button
                            onClick={() => setSelectedSession(null)}
                            className="px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl text-xs font-bold cursor-pointer transition-all"
                          >
                            Tutup
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================= TAB 6: HARDWARE ================= */}
            {activeTab === 'hardware' && (
              <div className="space-y-6 animate-fade-in">
                {/* Camera Card */}
                <div className="p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-4">
                  <div className="flex items-center justify-between border-b border-gray-800 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-pink-500/10 text-pink-400 border border-pink-500/20">
                        <Camera className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white">Kamera DSLR Canon</h3>
                        <p className="text-xs text-gray-400 font-mono">
                          {cameraStatus?.model || 'Simulated Canon EOS 6D'}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                        cameraStatus?.connected
                          ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-400'
                          : 'bg-amber-950/60 border border-amber-500/40 text-amber-400'
                      }`}
                    >
                      <div
                        className={`w-2 h-2 rounded-full ${
                          cameraStatus?.connected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                        }`}
                      />
                      <span>{cameraStatus?.connected ? 'TERHUBUNG' : 'DISCONNECTED'}</span>
                    </span>
                  </div>

                  {cameraSwitchMessage && (
                    <div className="p-4 bg-pink-500/10 border border-pink-500/30 rounded-2xl text-pink-300 text-xs font-semibold animate-fade-in flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-pink-400" />
                      <span>{cameraSwitchMessage}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => handleSwitchCameraProvider('mock')}
                      disabled={isSwitchingCamera}
                      className={`py-3 px-4 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                        activeProvider === 'mock'
                          ? 'bg-gradient-to-r from-pink-600 to-rose-500 text-white shadow-lg shadow-pink-600/30'
                          : 'bg-[#161F30] text-gray-400 hover:text-white border border-gray-700/60'
                      }`}
                    >
                      {isSwitchingCamera && activeProvider === 'mock' && (
                        <div className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      )}
                      <span>Gunakan Mock Camera</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSwitchCameraProvider('gphoto2')}
                      disabled={isSwitchingCamera}
                      className={`py-3 px-4 rounded-2xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                        activeProvider === 'gphoto2'
                          ? 'bg-gradient-to-r from-pink-600 to-rose-500 text-white shadow-lg shadow-pink-600/30'
                          : 'bg-[#161F30] text-gray-400 hover:text-white border border-gray-700/60'
                      }`}
                    >
                      {isSwitchingCamera && activeProvider === 'gphoto2' && (
                        <div className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      )}
                      <span>Gunakan Canon DSLR (USB)</span>
                    </button>
                  </div>

                  <div className="pt-2 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleTriggerTestShot}
                      className="px-4 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700/80 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5 text-pink-400" />
                      <span>Ambil Test Shot</span>
                    </button>

                    {testShotResult && (
                      <span className="text-xs text-gray-300 font-mono truncate">{testShotResult}</span>
                    )}
                  </div>
                </div>

                {/* Printer Card */}
                <div className="p-6 bg-[#111827] border border-gray-800/80 rounded-3xl space-y-4">
                  <div className="flex items-center justify-between border-b border-gray-800 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-pink-500/10 text-pink-400 border border-pink-500/20">
                        <Printer className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white">Printer Photo Kiosk</h3>
                        {settings.dryRunPrinter ? (
                          <p className="text-xs text-amber-400 font-medium mt-0.5">
                            Virtual Printer Spooler Simulator (Dry-Run Mode)
                          </p>
                        ) : (printerStatus?.hardwareConnected ?? false) ? (
                          <p className="text-xs text-emerald-400 font-mono mt-0.5">
                            {printerStatus?.name || 'Default_Photo_Printer'}
                          </p>
                        ) : (
                          <p className="text-xs text-rose-400 font-medium mt-0.5">
                            Tidak ada printer fisik terdeteksi di sistem OS (macOS/Windows)
                          </p>
                        )}
                      </div>
                    </div>

                    {settings.dryRunPrinter ? (
                      <span className="px-3 py-1 rounded-xl text-xs font-bold bg-amber-950/60 border border-amber-500/40 text-amber-400 flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full bg-amber-400" />
                        <span>SIMULASI (DRY-RUN)</span>
                      </span>
                    ) : (printerStatus?.hardwareConnected ?? false) ? (
                      <span className="px-3 py-1 rounded-xl text-xs font-bold bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        <span>TERHUBUNG (ONLINE)</span>
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-xl text-xs font-bold bg-rose-950/60 border border-rose-500/40 text-rose-400 flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full bg-rose-400" />
                        <span>TERPUTUS (OFFLINE)</span>
                      </span>
                    )}
                  </div>

                  {/* HiTi P510S Auto-Discovery Banner */}
                  {printerStatus?.isHiTiP510S ? (
                    <div className="p-3.5 bg-gradient-to-r from-pink-500/10 via-purple-500/10 to-pink-500/10 border border-pink-500/30 rounded-2xl flex items-center justify-between text-xs animate-fade-in shadow-inner">
                      <div className="flex items-center gap-2.5">
                        <div className="p-1.5 bg-pink-500/20 rounded-lg text-pink-400">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-bold text-pink-300">Profil Khusus HiTi P510S Aktif</p>
                          <p className="text-[11px] text-gray-400">
                            Plug & Play Siap — Ukuran 4x6 borderless & 2x6 strip photo cutter siap pakai tanpa setting.
                          </p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 bg-pink-500/20 text-pink-300 border border-pink-500/40 rounded-lg font-mono text-[10px] font-bold">
                        Plug & Play Ready
                      </span>
                    </div>
                  ) : null}

                  {/* Sisa Kertas Roll Meter (HiTi P510S Standard: 330 Prints) */}
                  <div className="p-4 bg-[#161F30]/70 border border-gray-800 rounded-2xl flex flex-col gap-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">Sisa Kertas Roll Printer</span>
                        <span className="text-xs text-pink-400 font-mono font-bold">
                          {printerStatus?.paperRemaining ?? 330} / {printerStatus?.rollCapacity ?? 330} Lembar
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleResetRoll(330)}
                        disabled={isResettingRoll}
                        className="px-3 py-1 bg-[#161F30] hover:bg-pink-600 hover:text-white text-pink-400 border border-gray-700/60 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        title="Reset counter roll kertas baru HiTi P510S ke 330 lembar"
                      >
                        <RotateCcw className={`w-3.5 h-3.5 ${isResettingRoll ? 'animate-spin' : ''}`} />
                        <span>Reset Roll Baru (330 Lembar)</span>
                      </button>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full h-2.5 bg-gray-900 rounded-full overflow-hidden border border-gray-800">
                      <div
                        className={`h-full transition-all duration-500 ${
                          ((printerStatus?.paperRemaining ?? 330) / (printerStatus?.rollCapacity ?? 330)) > 0.3
                            ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                            : ((printerStatus?.paperRemaining ?? 330) / (printerStatus?.rollCapacity ?? 330)) > 0.1
                            ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                            : 'bg-gradient-to-r from-rose-500 to-red-400'
                        }`}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              0,
                              ((printerStatus?.paperRemaining ?? 330) / (printerStatus?.rollCapacity ?? 330)) * 100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                    {resetRollMessage && (
                      <p className="text-xs text-emerald-400 font-medium animate-fade-in">{resetRollMessage}</p>
                    )}
                  </div>

                  {/* List of Detected Physical Printers & Selector */}
                  {printerStatus?.detectedPrinters && printerStatus.detectedPrinters.length > 0 && (
                    <div className="p-4 bg-[#161F30]/70 border border-gray-800 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                      <div>
                        <span className="text-sm font-bold text-white block">Pilihan Perangkat Printer</span>
                        <span className="text-xs text-gray-400">
                          Sistem otomatis memprioritaskan HiTi P510S saat dicolokkan ke USB
                        </span>
                      </div>
                      <select
                        value={printerStatus?.name || settings.printerName}
                        onChange={(e) => handleSelectPrinter(e.target.value)}
                        className="px-3 py-2 bg-[#111827] border border-gray-700 rounded-xl text-xs font-mono text-gray-200 focus:outline-none focus:border-pink-500 font-bold"
                      >
                        {printerStatus.detectedPrinters.map((p) => (
                          <option key={p} value={p}>
                            {p} {/hiti.*p510|p510s/i.test(p) ? '★ (HiTi P510S Auto-Match)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Zero-Config Guide Notice */}
                  <div className="p-4 bg-[#161F30]/40 border border-gray-800/80 rounded-2xl flex items-start gap-3 text-xs text-gray-400">
                    <div className="p-2 bg-pink-500/10 rounded-xl text-pink-400 border border-pink-500/20 shrink-0 mt-0.5">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div className="space-y-1">
                      <p className="font-bold text-gray-200">Panduan Plug & Play HiTi P510S (Zero Config):</p>
                      <p className="leading-relaxed">
                        Photobooth telah dioptimalkan khusus untuk printer dye-sublimation <strong>HiTi P510S</strong> dengan ukuran kertas standar <strong>4x6 inci (10x15 cm) borderless</strong> dan mode komposit 2-Up. Cukup colokkan kabel USB ke komputer kiosk, sistem akan langsung mengenali dan mencetak tanpa perlu konfigurasi manual tambahan.
                      </p>
                    </div>
                  </div>

                  <div className="p-4 bg-[#161F30]/70 border border-gray-800 rounded-2xl flex items-center justify-between">
                    <div>
                      <span className="text-sm font-bold text-white block">Mode Dry-Run (Simulasi)</span>
                      <span className="text-xs text-gray-400">
                        Mencegah pemborosan kertas foto asli saat proses testing & development
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const newDry = !settings.dryRunPrinter;
                        const updated = { ...settings, dryRunPrinter: newDry };
                        setSettings(updated);
                        onSetPrinterDryRun(newDry);
                        fetch(getApiUrl('/api/admin/settings'), {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify(updated),
                        });
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        settings.dryRunPrinter
                          ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/20'
                          : 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                      }`}
                    >
                      {settings.dryRunPrinter ? 'DRY RUN AKTIF' : 'CETAK FISIK REAL'}
                    </button>
                  </div>

                  <div className="pt-2 flex flex-col gap-2">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleTestPrint}
                        disabled={isTestingPrint}
                        className="px-4 py-2 bg-[#161F30] hover:bg-gray-800 text-gray-200 border border-gray-700/80 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        <Printer className="w-3.5 h-3.5 text-pink-400" />
                        <span>{isTestingPrint ? 'Mengirim Test Print...' : 'Kirim Test Print Page'}</span>
                      </button>
                    </div>

                    {testPrintResult && (
                      <div
                        className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 animate-fade-in ${
                          testPrintResult.success
                            ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                            : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                        }`}
                      >
                        <span>{testPrintResult.message}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Epic 11 & 12: Cloud Sync & 90-Day Storage Retention */}
                <StorageRetentionCard isLight={theme === 'light'} />
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};
