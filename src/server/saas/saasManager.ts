import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import {
  UserAccount,
  UserRole,
  TenantSubscription,
  DeviceLicense,
  LocalLicenseConfig,
  SubscriptionStatus,
  SubscriptionPreset,
  TenantOverview,
} from '../../shared/types';

interface SaasDatabase {
  users: UserAccount[];
  subscriptions: TenantSubscription[];
  licenses: DeviceLicense[];
}

const JWT_SECRET = process.env.PHOTOEZ_JWT_SECRET || 'photoez-saas-master-secret-2026';
const OFFLINE_GRACE_MS = 72 * 60 * 60 * 1000; // 72 hours offline grace period
const DAY_MS = 24 * 60 * 60 * 1000;

export class SaasManager {
  private static instance: SaasManager;
  private dbPath: string;
  private localLicensePath: string;
  private db: SaasDatabase;

  private constructor() {
    const configDir = path.join(process.cwd(), 'config');
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }
    this.dbPath = path.join(configDir, 'saas_db.json');
    this.localLicensePath = path.join(configDir, 'license.json');
    this.db = this.loadDb();
    this.seedDefaultsIfEmpty();
  }

  public static getInstance(): SaasManager {
    if (!SaasManager.instance) {
      SaasManager.instance = new SaasManager();
    }
    return SaasManager.instance;
  }

  private loadDb(): SaasDatabase {
    try {
      if (fs.existsSync(this.dbPath)) {
        const raw = fs.readFileSync(this.dbPath, 'utf-8');
        const parsed = JSON.parse(raw);
        return {
          users: Array.isArray(parsed.users) ? parsed.users : [],
          subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [],
          licenses: Array.isArray(parsed.licenses) ? parsed.licenses : [],
        };
      }
    } catch (err) {
      console.error('[SaasManager] Failed to load saas_db.json:', err);
    }
    return { users: [], subscriptions: [], licenses: [] };
  }

  private saveDb() {
    try {
      fs.writeFileSync(this.dbPath, JSON.stringify(this.db, null, 2));
    } catch (err) {
      console.error('[SaasManager] Failed to save saas_db.json:', err);
    }
  }

  private hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${derived}`;
  }

  private verifyPassword(password: string, storedHash: string): boolean {
    const parts = storedHash.split(':');
    if (parts.length !== 2) return false;
    const [salt, keyHex] = parts;
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  }

  public generateToken(user: Omit<UserAccount, 'passwordHash'>): string {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({
        sub: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
        businessName: user.businessName,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60, // 7 days
      })
    ).toString('base64url');
    const signature = crypto
      .createHmac('sha256', JWT_SECRET)
      .update(`${header}.${payload}`)
      .digest('base64url');
    return `${header}.${payload}.${signature}`;
  }

  public verifyToken(token: string): { sub: string; email: string; role: UserRole } | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const [header, payload, signature] = parts;
      const expected = crypto
        .createHmac('sha256', JWT_SECRET)
        .update(`${header}.${payload}`)
        .digest('base64url');
      if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
        return null;
      }
      const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
      if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) {
        return null;
      }
      return decoded;
    } catch {
      return null;
    }
  }

  public generateLicenseKeyString(): string {
    const seg = () => crypto.randomBytes(2).toString('hex').toUpperCase();
    return `PEZ-LIC-${seg()}-${seg()}-${seg()}`;
  }

  public getMachineFingerprint(): string {
    const nets = os.networkInterfaces();
    let mac = '00:00:00:00:00:00';
    for (const name of Object.keys(nets)) {
      for (const net of nets[name] || []) {
        if (!net.internal && net.mac && net.mac !== '00:00:00:00:00:00') {
          mac = net.mac;
          break;
        }
      }
      if (mac !== '00:00:00:00:00:00') break;
    }
    const cpus = os.cpus();
    const cpuModel = cpus[0]?.model || 'unknown-cpu';
    const raw = `${os.hostname()}|${os.platform()}|${os.arch()}|${cpuModel}|${mac}`;
    return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 24).toUpperCase();
  }

  private seedDefaultsIfEmpty() {
    let changed = false;
    if (this.db.users.length === 0) {
      const now = Date.now();
      const superAdminId = 'usr_super_owner';
      const demoTenantId = 'usr_demo_tenant';

      this.db.users.push(
        {
          id: superAdminId,
          email: 'owner@photoez.id',
          name: 'Owner PhotoEZ',
          businessName: 'PhotoEZ HQ',
          role: 'SUPER_ADMIN',
          passwordHash: this.hashPassword('admin123'),
          createdAt: now,
        },
        {
          id: demoTenantId,
          email: 'demo@photoez.id',
          name: 'Studio Demo',
          businessName: 'PhotoEZ Studio Jakarta',
          role: 'TENANT_ADMIN',
          passwordHash: this.hashPassword('demo123'),
          createdAt: now,
        }
      );

      this.db.subscriptions.push(
        {
          userId: superAdminId,
          status: 'ACTIVE',
          planName: 'Owner Master (Lifetime)',
          maxDevices: 999,
          expiresAt: null,
          updatedAt: now,
        },
        {
          userId: demoTenantId,
          status: 'ACTIVE',
          planName: 'Monthly Pro (30 Hari)',
          maxDevices: 2,
          expiresAt: now + 30 * DAY_MS,
          updatedAt: now,
        }
      );

      const demoKey = 'PEZ-LIC-DEMO-2026-0001';
      this.db.licenses.push({
        licenseKey: demoKey,
        userId: demoTenantId,
        machineFingerprint: null,
        deviceName: null,
        boundAt: null,
        lastHeartbeatAt: null,
        isActive: true,
        createdAt: now,
      });

      changed = true;
    }

    if (changed) {
      this.saveDb();
    }

    // Ensure local kiosk has a valid initial license config if none exists yet (auto-pair demo key so Kiosk works immediately)
    if (!fs.existsSync(this.localLicensePath)) {
      const demoLicense = this.db.licenses.find((l) => l.licenseKey === 'PEZ-LIC-DEMO-2026-0001');
      if (demoLicense) {
        this.activateLocalLicense('PEZ-LIC-DEMO-2026-0001', os.hostname());
      }
    }
  }

  // ==========================================
  // Auth Methods
  // ==========================================
  public register(params: {
    email: string;
    password: string;
    name: string;
    businessName: string;
  }): { user: Omit<UserAccount, 'passwordHash'>; token: string } {
    const email = params.email.trim().toLowerCase();
    if (!email || !params.password || params.password.length < 4) {
      throw new Error('Email dan password (minimal 4 karakter) wajib diisi.');
    }
    if (this.db.users.some((u) => u.email.toLowerCase() === email)) {
      throw new Error('Email sudah terdaftar. Silakan login.');
    }

    const now = Date.now();
    const userId = `usr_${crypto.randomBytes(6).toString('hex')}`;
    const newUser: UserAccount = {
      id: userId,
      email,
      name: params.name.trim() || email.split('@')[0],
      businessName: params.businessName.trim() || 'Studio Photobooth',
      role: 'TENANT_ADMIN',
      passwordHash: this.hashPassword(params.password),
      createdAt: now,
    };

    // New registrations start in TRIAL (3 days) by default until verified by Super Admin
    const newSub: TenantSubscription = {
      userId,
      status: 'TRIAL',
      planName: 'Trial 3 Hari',
      maxDevices: 1,
      expiresAt: now + 3 * DAY_MS,
      updatedAt: now,
    };

    const newKey: DeviceLicense = {
      licenseKey: this.generateLicenseKeyString(),
      userId,
      machineFingerprint: null,
      deviceName: null,
      boundAt: null,
      lastHeartbeatAt: null,
      isActive: true,
      createdAt: now,
    };

    this.db.users.push(newUser);
    this.db.subscriptions.push(newSub);
    this.db.licenses.push(newKey);
    this.saveDb();

    const { passwordHash: _, ...safeUser } = newUser;
    return {
      user: safeUser,
      token: this.generateToken(safeUser),
    };
  }

  public login(email: string, password: string): { user: Omit<UserAccount, 'passwordHash'>; token: string } {
    const normalized = email.trim().toLowerCase();
    const user = this.db.users.find((u) => u.email.toLowerCase() === normalized);
    if (!user || !this.verifyPassword(password, user.passwordHash)) {
      throw new Error('Email atau kata sandi salah.');
    }
    const { passwordHash: _, ...safeUser } = user;
    return {
      user: safeUser,
      token: this.generateToken(safeUser),
    };
  }

  public getUserById(userId: string): Omit<UserAccount, 'passwordHash'> | null {
    const user = this.db.users.find((u) => u.id === userId);
    if (!user) return null;
    const { passwordHash: _, ...safeUser } = user;
    return safeUser;
  }

  // ==========================================
  // Subscription Computation & Super-Admin Controls
  // ==========================================
  private computeEffectiveSubscription(sub: TenantSubscription): {
    effectiveStatus: SubscriptionStatus;
    remainingDays: number | null;
    isLifetime: boolean;
  } {
    if (sub.status === 'SUSPENDED') {
      return { effectiveStatus: 'SUSPENDED', remainingDays: 0, isLifetime: false };
    }
    if (sub.status === 'PAUSED') {
      const remMs = sub.remainingMsWhenPaused || 0;
      return {
        effectiveStatus: 'PAUSED',
        remainingDays: Math.max(0, Math.ceil(remMs / DAY_MS)),
        isLifetime: sub.expiresAt === null && remMs === 0,
      };
    }
    if (sub.expiresAt === null) {
      return { effectiveStatus: sub.status === 'EXPIRED' ? 'EXPIRED' : 'ACTIVE', remainingDays: null, isLifetime: true };
    }
    const now = Date.now();
    const diff = sub.expiresAt - now;
    if (diff <= 0) {
      return { effectiveStatus: 'EXPIRED', remainingDays: 0, isLifetime: false };
    }
    return {
      effectiveStatus: sub.status === 'TRIAL' ? 'TRIAL' : 'ACTIVE',
      remainingDays: Math.ceil(diff / DAY_MS),
      isLifetime: false,
    };
  }

  public getTenantOverview(userId: string): TenantOverview | null {
    const user = this.getUserById(userId);
    if (!user) return null;
    const sub = this.db.subscriptions.find((s) => s.userId === userId) || {
      userId,
      status: 'EXPIRED' as SubscriptionStatus,
      planName: 'Unassigned',
      maxDevices: 1,
      expiresAt: Date.now(),
      updatedAt: Date.now(),
    };
    const { effectiveStatus, remainingDays, isLifetime } = this.computeEffectiveSubscription(sub);
    const licenses = this.db.licenses.filter((l) => l.userId === userId);
    return {
      user,
      subscription: { ...sub, status: effectiveStatus },
      licenses,
      remainingDays,
      isLifetime,
    };
  }

  public getAllTenantsOverview(): TenantOverview[] {
    return this.db.users
      .map((u) => this.getTenantOverview(u.id))
      .filter((t): t is TenantOverview => t !== null);
  }

  public updateTenantSubscription(
    userId: string,
    payload: {
      status?: SubscriptionStatus;
      preset?: SubscriptionPreset;
      customExpiresAt?: number | null;
      quickExtendDays?: number;
      maxDevices?: number;
      planName?: string;
    }
  ): TenantOverview {
    let sub = this.db.subscriptions.find((s) => s.userId === userId);
    const now = Date.now();
    if (!sub) {
      sub = {
        userId,
        status: 'ACTIVE',
        planName: 'Custom Plan',
        maxDevices: 1,
        expiresAt: now + 30 * DAY_MS,
        updatedAt: now,
      };
      this.db.subscriptions.push(sub);
    }

    if (payload.maxDevices !== undefined) {
      sub.maxDevices = Math.max(1, Number(payload.maxDevices) || 1);
    }

    if (payload.preset) {
      const presetMap: Record<SubscriptionPreset, { days: number | null; label: string }> = {
        EVENT_1D: { days: 1, label: 'Per-Event (1 Hari)' },
        EVENT_3D: { days: 3, label: 'Weekend Event (3 Hari)' },
        WEEKLY_7D: { days: 7, label: 'Mingguan (7 Hari)' },
        MONTHLY_1M: { days: 30, label: 'Bulanan (30 Hari)' },
        QUARTERLY_3M: { days: 90, label: 'Triwulan (90 Hari)' },
        SEMIANNUAL_6M: { days: 180, label: '6 Bulan (180 Hari)' },
        YEARLY_1Y: { days: 365, label: 'Tahunan (365 Hari)' },
        LIFETIME: { days: null, label: 'Lifetime Permanent' },
        CUSTOM: { days: 30, label: 'Custom Duration' },
      };
      const p = presetMap[payload.preset];
      if (payload.preset === 'LIFETIME') {
        sub.expiresAt = null;
        sub.status = 'ACTIVE';
        sub.planName = payload.planName || p.label;
      } else if (payload.preset === 'CUSTOM' && payload.customExpiresAt !== undefined) {
        sub.expiresAt = payload.customExpiresAt;
        sub.status = payload.status || 'ACTIVE';
        sub.planName = payload.planName || 'Custom Date Plan';
      } else if (p.days !== null) {
        sub.expiresAt = now + p.days * DAY_MS;
        sub.status = payload.status || 'ACTIVE';
        sub.planName = payload.planName || p.label;
      }
      sub.pausedAt = null;
      sub.remainingMsWhenPaused = null;
    }

    if (payload.quickExtendDays && payload.quickExtendDays > 0) {
      const base = sub.expiresAt && sub.expiresAt > now ? sub.expiresAt : now;
      sub.expiresAt = base + payload.quickExtendDays * DAY_MS;
      sub.status = 'ACTIVE';
      sub.pausedAt = null;
      sub.remainingMsWhenPaused = null;
    }

    if (payload.customExpiresAt !== undefined && !payload.preset) {
      sub.expiresAt = payload.customExpiresAt;
    }

    if (payload.planName) {
      sub.planName = payload.planName;
    }

    if (payload.status) {
      sub.status = payload.status;
    }

    sub.updatedAt = now;
    this.saveDb();
    this.syncLocalLicenseIfMatchesUser(userId);
    return this.getTenantOverview(userId)!;
  }

  public toggleFreezeSubscription(userId: string, freeze: boolean): TenantOverview {
    const sub = this.db.subscriptions.find((s) => s.userId === userId);
    if (!sub) throw new Error('Subscription tenant tidak ditemukan.');
    const now = Date.now();

    if (freeze) {
      if (sub.status === 'PAUSED') return this.getTenantOverview(userId)!;
      const remaining = sub.expiresAt ? Math.max(0, sub.expiresAt - now) : 0;
      sub.status = 'PAUSED';
      sub.pausedAt = now;
      sub.remainingMsWhenPaused = remaining;
    } else {
      if (sub.status === 'PAUSED') {
        const rem = sub.remainingMsWhenPaused || 0;
        if (sub.expiresAt !== null) {
          sub.expiresAt = now + rem;
        }
        sub.status = 'ACTIVE';
        sub.pausedAt = null;
        sub.remainingMsWhenPaused = null;
      }
    }
    sub.updatedAt = now;
    this.saveDb();
    this.syncLocalLicenseIfMatchesUser(userId);
    return this.getTenantOverview(userId)!;
  }

  public suspendTenant(userId: string, suspend: boolean): TenantOverview {
    const sub = this.db.subscriptions.find((s) => s.userId === userId);
    if (!sub) throw new Error('Subscription tenant tidak ditemukan.');
    sub.status = suspend ? 'SUSPENDED' : 'ACTIVE';
    sub.updatedAt = Date.now();
    this.saveDb();
    this.syncLocalLicenseIfMatchesUser(userId);
    return this.getTenantOverview(userId)!;
  }

  public generateLicenseForUser(userId: string): DeviceLicense {
    const overview = this.getTenantOverview(userId);
    if (!overview) throw new Error('User tidak ditemukan.');
    if (overview.licenses.length >= overview.subscription.maxDevices) {
      throw new Error(`Kuota maksimal lisensi (${overview.subscription.maxDevices} mesin) telah tercapai.`);
    }
    const lic: DeviceLicense = {
      licenseKey: this.generateLicenseKeyString(),
      userId,
      machineFingerprint: null,
      deviceName: null,
      boundAt: null,
      lastHeartbeatAt: null,
      isActive: true,
      createdAt: Date.now(),
    };
    this.db.licenses.push(lic);
    this.saveDb();
    return lic;
  }

  // ==========================================
  // Local Kiosk License Pairing & 72h Grace Period
  // ==========================================
  public activateLocalLicense(licenseKey: string, deviceName?: string): LocalLicenseConfig {
    const normalizedKey = licenseKey.trim().toUpperCase();
    const lic = this.db.licenses.find((l) => l.licenseKey === normalizedKey && l.isActive);
    if (!lic) {
      throw new Error('License Key tidak ditemukan atau sudah tidak aktif.');
    }

    const overview = this.getTenantOverview(lic.userId);
    if (!overview) {
      throw new Error('Akun pemilik License Key tidak ditemukan.');
    }

    const fingerprint = this.getMachineFingerprint();
    if (lic.machineFingerprint && lic.machineFingerprint !== fingerprint) {
      throw new Error('License Key ini sudah terikat ke mesin/PC lain. Unbind terlebih dahulu di portal.');
    }

    if (overview.subscription.status === 'SUSPENDED' || overview.subscription.status === 'EXPIRED') {
      throw new Error(`Langganan berstatus ${overview.subscription.status}. Hubungi Administrator.`);
    }

    const now = Date.now();
    lic.machineFingerprint = fingerprint;
    lic.deviceName = deviceName || os.hostname();
    lic.boundAt = lic.boundAt || now;
    lic.lastHeartbeatAt = now;
    this.saveDb();

    const localCfg: LocalLicenseConfig = {
      licenseKey: lic.licenseKey,
      machineFingerprint: fingerprint,
      token: crypto.createHmac('sha256', JWT_SECRET).update(`${lic.licenseKey}:${fingerprint}`).digest('hex'),
      status: overview.subscription.status,
      expiresAt: overview.subscription.expiresAt,
      lastVerifiedAt: now,
      userId: overview.user.id,
      userName: overview.user.name,
      businessName: overview.user.businessName,
      planName: overview.subscription.planName,
    };

    fs.writeFileSync(this.localLicensePath, JSON.stringify(localCfg, null, 2));
    return localCfg;
  }

  public unbindLocalLicense(): void {
    const current = this.readLocalLicenseFile();
    if (current) {
      const lic = this.db.licenses.find((l) => l.licenseKey === current.licenseKey);
      if (lic) {
        lic.machineFingerprint = null;
        lic.deviceName = null;
        lic.boundAt = null;
        this.saveDb();
      }
    }
    if (fs.existsSync(this.localLicensePath)) {
      fs.unlinkSync(this.localLicensePath);
    }
  }

  private readLocalLicenseFile(): LocalLicenseConfig | null {
    try {
      if (!fs.existsSync(this.localLicensePath)) return null;
      return JSON.parse(fs.readFileSync(this.localLicensePath, 'utf-8'));
    } catch {
      return null;
    }
  }

  private syncLocalLicenseIfMatchesUser(userId: string) {
    const local = this.readLocalLicenseFile();
    if (!local) return;
    if (local.userId === userId) {
      const overview = this.getTenantOverview(userId);
      if (overview) {
        local.status = overview.subscription.status;
        local.expiresAt = overview.subscription.expiresAt;
        local.planName = overview.subscription.planName;
        local.lastVerifiedAt = Date.now();
        fs.writeFileSync(this.localLicensePath, JSON.stringify(local, null, 2));
      }
    }
  }

  public getLocalLicenseStatus(): {
    paired: boolean;
    allowed: boolean;
    reason?: string;
    gracePeriodActive: boolean;
    graceRemainingHours: number;
    license: LocalLicenseConfig | null;
    machineFingerprint: string;
  } {
    const fingerprint = this.getMachineFingerprint();
    const local = this.readLocalLicenseFile();

    if (!local) {
      return {
        paired: false,
        allowed: false,
        reason: 'Mesin photobooth belum diaktivasi dengan License Key.',
        gracePeriodActive: false,
        graceRemainingHours: 0,
        license: null,
        machineFingerprint: fingerprint,
      };
    }

    // Check against local SaaS DB (simulating heartbeat check to Cloud)
    const lic = this.db.licenses.find((l) => l.licenseKey === local.licenseKey);
    const now = Date.now();

    if (lic) {
      const overview = this.getTenantOverview(lic.userId);
      if (overview) {
        local.status = overview.subscription.status;
        local.expiresAt = overview.subscription.expiresAt;
        local.planName = overview.subscription.planName;
        local.lastVerifiedAt = now;
        lic.lastHeartbeatAt = now;
        this.saveDb();
        fs.writeFileSync(this.localLicensePath, JSON.stringify(local, null, 2));
      }
    }

    if (local.status === 'SUSPENDED') {
      return {
        paired: true,
        allowed: false,
        reason: 'Lisensi ditangguhkan oleh Administrator (Suspended).',
        gracePeriodActive: false,
        graceRemainingHours: 0,
        license: local,
        machineFingerprint: fingerprint,
      };
    }

    if (local.status === 'PAUSED') {
      return {
        paired: true,
        allowed: false,
        reason: 'Langganan sedang dibekukan sementara (Paused/Freeze).',
        gracePeriodActive: false,
        graceRemainingHours: 0,
        license: local,
        machineFingerprint: fingerprint,
      };
    }

    if (local.status === 'EXPIRED' || (local.expiresAt !== null && local.expiresAt < now)) {
      return {
        paired: true,
        allowed: false,
        reason: 'Masa berlangganan telah berakhir. Silakan perpanjang lisensi PhotoEZ.',
        gracePeriodActive: false,
        graceRemainingHours: 0,
        license: local,
        machineFingerprint: fingerprint,
      };
    }

    // 72-Hour Offline Grace Period calculation
    const offlineElapsed = now - (local.lastVerifiedAt || now);
    const graceRemainingMs = Math.max(0, OFFLINE_GRACE_MS - offlineElapsed);
    const graceRemainingHours = Math.round(graceRemainingMs / (60 * 60 * 1000));

    return {
      paired: true,
      allowed: true,
      gracePeriodActive: offlineElapsed > 5 * 60 * 1000 && graceRemainingMs > 0,
      graceRemainingHours,
      license: local,
      machineFingerprint: fingerprint,
    };
  }
}
