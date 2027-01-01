export type PhotoboothState =
  | 'IDLE'
  | 'SELECT_TEMPLATE'
  | 'AWAITING_PAYMENT'
  | 'PAYMENT_SUCCESS'
  | 'LIVEVIEW_PREP'
  | 'COUNTDOWN'
  | 'CAPTURING'
  | 'REVIEW_SHOT'
  | 'PROCESSING'
  | 'RESULT_SHARE'
  | 'ERROR';

export type ColorFilter = 'original' | 'bw' | 'vintage' | 'bright';

export type PaymentMode = 'free' | 'paid';
export type PaymentProviderType = 'sandbox' | 'midtrans' | 'xendit';
export type VerificationMethod = 'polling' | 'relay';
export type TransactionStatus = 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED' | 'VOUCHER';

export type VoucherDiscountType = 'percentage' | 'fixed';

export interface VoucherConfig {
  code: string;
  type: VoucherDiscountType; // 'percentage' (%) | 'fixed' (Rp)
  value: number; // e.g. 50 (50%), 100 (100%), or 15000 (Rp 15.000)
  label?: string; // e.g. "Diskon 50% Grand Opening" or "Voucher Tamu VIP"
}

export interface QrisTransaction {
  orderId: string;
  sessionId: string;
  amount: number;
  originalAmount?: number;
  discountAmount?: number;
  voucherCode?: string;
  qrString: string;
  qrImageUrl?: string;
  qrCodeUrl?: string; // Midtrans QR action URL for simulator or external preview
  expiresAt: number; // timestamp ms
  status: TransactionStatus;
  provider: PaymentProviderType;
  paidAt?: number;
}

export interface SlotBox {
  x: number;
  y: number;
  width: number;
  height: number;
  columnIndex: 0 | 1;
  poseIndex: number;
}

export interface TemplateMetadata {
  id: string;
  filename: string;
  title: string;
  canvasWidth: number;
  canvasHeight: number;
  poseCount: number;
  stripCount?: 1 | 2; // 1 = 1 Strip 4x6 (Full Frame), 2 = 2 Strip 2x6 (2-Up), default 2
  leftSlots: SlotBox[];
  rightSlots: SlotBox[];
  allSlots: SlotBox[];
  processedImagePath: string;
  isActive?: boolean;
  ownerUserId?: string;
}

export interface PhotoSession {
  id: string;
  createdAt: number;
  templateId: string;
  poseCount: number;
  currentPose: number; // 0-based
  activeSlot?: SlotBox;
  capturedPhotos: string[]; // absolute paths to raw high-res JPEGs
  retakeCountForCurrentPose: number;
  filter: ColorFilter;
  printVersion?: number;
  printPath?: string;
  singleStripPath?: string;
  singleStripLeftPath?: string;
  singleStripRightPath?: string;
  boomerangMp4Path?: string;
  boomerangGifPath?: string;
  qrCodeUrl?: string;
  printCopies: number;
  state: PhotoboothState;
  payment?: QrisTransaction;
  errorMessage?: string;
}

export interface CameraStatus {
  connected: boolean;
  provider: 'mock' | 'gphoto2' | 'edsdk';
  model: string;
  isEvfActive: boolean;
  batteryLevel?: string;
  lastError?: string;
}

export interface PrinterStatus {
  connected: boolean;
  name: string;
  isPrinting: boolean;
  paperRemaining: number;
  mode: 'dry-run' | 'cups' | 'windows-spooler';
  hardwareConnected?: boolean;
  detectedPrinters?: string[];
  message?: string;
  isHiTiP510S?: boolean;
  rollCapacity?: number;
}

export interface PhotoHistorySession {
  sessionId: string;
  createdAt: number;
  hasPrint: boolean;
  hasStrip: boolean;
  printUrl: string | null;
  stripUrl: string | null;
  stripLeftUrl?: string | null;
  stripRightUrl?: string | null;
  thumbUrl: string | null;
  hasBoomerang: boolean;
  boomerangMp4Url: string | null;
  boomerangGifUrl: string | null;
  poses: string[];
  poseCount: number;
}

export interface PaymentSettings {
  mode: PaymentMode; // 'free' | 'paid'
  provider: PaymentProviderType; // 'sandbox' | 'midtrans' | 'xendit'
  environment: 'sandbox' | 'production';
  sessionPrice: number; // IDR e.g. 35000
  extraPrintPrice: number; // IDR e.g. 10000
  qrisTimeoutSeconds: number; // e.g. 300 (5 mins)
  verificationMethod: VerificationMethod; // 'polling' | 'relay'
  pollingIntervalMs: number; // e.g. 2500
  midtransServerKey: string;
  midtransClientKey: string;
  midtransMerchantId: string;
  xenditApiKey: string;
  cloudRelayUrl: string;
  webhookSecret: string;
  vouchers: VoucherConfig[]; // configured vouchers with discount rules
  activeVouchers: string[]; // list of active promo/cash voucher codes (backwards compatibility)
}

export interface ServerSettings {
  countdownDuration: number; // e.g. 5 seconds
  reviewDuration: number;    // e.g. 3 seconds
  allowRetake: boolean;
  maxRetakesPerPose: number; // e.g. 1
  maxPrintCopies: number;    // e.g. 2
  autoPrint: boolean;
  adminPin: string;
  printerName: string;
  dryRunPrinter: boolean;
  cameraProvider: 'mock' | 'gphoto2' | 'edsdk';
  payment: PaymentSettings;
}

// ==========================================
// Phase 3 & 4: PhotoEZ SaaS, Auth & Licensing
// ==========================================

export type UserRole = 'SUPER_ADMIN' | 'TENANT_ADMIN';

export type SubscriptionStatus = 'TRIAL' | 'ACTIVE' | 'EXPIRED' | 'SUSPENDED' | 'PAUSED';

export type SubscriptionPreset =
  | 'EVENT_1D'
  | 'EVENT_3D'
  | 'WEEKLY_7D'
  | 'MONTHLY_1M'
  | 'QUARTERLY_3M'
  | 'SEMIANNUAL_6M'
  | 'YEARLY_1Y'
  | 'LIFETIME'
  | 'CUSTOM';

export interface UserAccount {
  id: string;
  email: string;
  name: string;
  businessName: string;
  role: UserRole;
  passwordHash: string; // scrypt salt:hash
  createdAt: number;
}

export interface TenantSubscription {
  userId: string;
  status: SubscriptionStatus;
  planName: string;
  maxDevices: number;
  expiresAt: number | null; // null means Lifetime
  pausedAt?: number | null;
  remainingMsWhenPaused?: number | null;
  updatedAt: number;
}

export interface DeviceLicense {
  licenseKey: string; // PEZ-LIC-XXXX-YYYY-ZZZZ
  userId: string;
  machineFingerprint?: string | null;
  deviceName?: string | null;
  boundAt?: number | null;
  lastHeartbeatAt?: number | null;
  isActive: boolean;
  createdAt: number;
}

export interface LocalLicenseConfig {
  licenseKey: string;
  machineFingerprint: string;
  token: string;
  status: SubscriptionStatus;
  expiresAt: number | null;
  lastVerifiedAt: number;
  userId?: string;
  userName?: string;
  businessName?: string;
  planName?: string;
}

export interface TenantOverview {
  user: Omit<UserAccount, 'passwordHash'>;
  subscription: TenantSubscription;
  licenses: DeviceLicense[];
  remainingDays: number | null;
  isLifetime: boolean;
}

export interface StorageHealthInfo {
  totalSessions: number;
  expiredMediaSessions: number;
  retentionDays: number;
  outputSizeBytes: number;
  pendingSyncCount: number;
  lastPurgeAt: number | null;
  nextScheduledPurge: string;
}

