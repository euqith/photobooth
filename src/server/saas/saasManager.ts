import fs from 'fs';
import path from 'path';
import os from 'os';
import crypto from 'crypto';
import mysql from 'mysql2/promise';
import { getConfigDir, getCloudApiUrl } from '../utils/appPaths';
import {
  UserAccount,
  UserRole,
  TenantSubscription,
  DeviceLicense,
  LocalLicenseConfig,
  SubscriptionStatus,
  SubscriptionPreset,
  TenantOverview,
  ServerSettings,
  TemplateMetadata,
} from '../../shared/types';
import { SettingsManager } from '../config/settingsManager';
import { TemplateInspectorService } from '../template/templateInspector';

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
  private pool: mysql.Pool | null = null;
  private initPromise: Promise<void>;
  private isSyncingTemplates = false;

  private constructor() {
    const configDir = getConfigDir();
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }
    this.dbPath = path.join(configDir, 'saas_db.json');
    this.localLicensePath = path.join(configDir, 'license.json');
    this.db = this.loadLocalDb();
    this.initPromise = this.initialize();
  }

  public static getInstance(): SaasManager {
    if (!SaasManager.instance) {
      SaasManager.instance = new SaasManager();
    }
    return SaasManager.instance;
  }

  private async initialize() {
    if (process.env.MYSQL_HOST || process.env.DATABASE_URL) {
      try {
        this.pool = process.env.DATABASE_URL
          ? mysql.createPool(process.env.DATABASE_URL)
          : mysql.createPool({
              host: process.env.MYSQL_HOST,
              port: Number(process.env.MYSQL_PORT || 3306),
              user: process.env.MYSQL_USER || 'root',
              password: process.env.MYSQL_PASSWORD || '',
              database: process.env.MYSQL_DATABASE || 'photoez_saas',
              waitForConnections: true,
              connectionLimit: 10,
            });

        await this.ensureMysqlSchema();
        await this.seedMysqlDefaultsIfEmpty();
        console.log('[SaasManager] Connected to MySQL Database successfully.');
      } catch (err) {
        console.error('[SaasManager] MySQL connection failed, falling back to local JSON:', err);
        this.pool = null;
        this.seedLocalDefaultsIfEmpty();
      }
    } else {
      this.seedLocalDefaultsIfEmpty();
    }
  }

  public async ready() {
    await this.initPromise;
  }

  public isUsingMysql(): boolean {
    return this.pool !== null;
  }

  private async ensureMysqlSchema() {
    if (!this.pool) return;
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(64) PRIMARY KEY,
        email VARCHAR(191) NOT NULL UNIQUE,
        name VARCHAR(191) NOT NULL,
        business_name VARCHAR(191) NOT NULL,
        role ENUM('SUPER_ADMIN', 'TENANT_ADMIN') NOT NULL DEFAULT 'TENANT_ADMIN',
        password_hash VARCHAR(255) NOT NULL,
        created_at BIGINT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS subscriptions (
        user_id VARCHAR(64) PRIMARY KEY,
        status ENUM('TRIAL', 'ACTIVE', 'EXPIRED', 'SUSPENDED', 'PAUSED') NOT NULL DEFAULT 'TRIAL',
        plan_name VARCHAR(191) NOT NULL,
        max_devices INT NOT NULL DEFAULT 1,
        expires_at BIGINT NULL,
        paused_at BIGINT NULL,
        remaining_ms_when_paused BIGINT NULL,
        updated_at BIGINT NOT NULL,
        CONSTRAINT fk_sub_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS device_licenses (
        license_key VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL,
        machine_fingerprint VARCHAR(128) NULL,
        device_name VARCHAR(191) NULL,
        bound_at BIGINT NULL,
        last_heartbeat_at BIGINT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_at BIGINT NOT NULL,
        INDEX idx_lic_user (user_id),
        CONSTRAINT fk_lic_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS synced_sessions (
        id VARCHAR(64) PRIMARY KEY,
        user_id VARCHAR(64) NULL,
        license_key VARCHAR(64) NULL,
        template_id VARCHAR(64) NOT NULL,
        color_filter VARCHAR(32) NOT NULL DEFAULT 'original',
        pose_count INT NOT NULL DEFAULT 3,
        amount INT NOT NULL DEFAULT 0,
        voucher_code VARCHAR(64) NULL,
        payment_status VARCHAR(32) NOT NULL DEFAULT 'PAID',
        strip_url TEXT NULL,
        boomerang_url TEXT NULL,
        created_at BIGINT NOT NULL,
        media_purged_at BIGINT NULL,
        INDEX idx_sess_user (user_id),
        INDEX idx_sess_created (created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS tenant_settings (
        user_id VARCHAR(64) PRIMARY KEY,
        settings_json LONGTEXT NOT NULL,
        updated_at BIGINT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);
  }

  private async seedMysqlDefaultsIfEmpty() {
    if (!this.pool) return;
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM users');
    if ((rows[0]?.cnt || 0) > 0) return;

    const now = Date.now();
    const superAdminId = 'usr_super_owner';
    const demoTenantId = 'usr_demo_tenant';

    await this.pool.query(
      'INSERT INTO users (id, email, name, business_name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?), (?, ?, ?, ?, ?, ?, ?)',
      [
        superAdminId,
        'owner@photoez.id',
        'Owner PhotoEZ',
        'PhotoEZ HQ',
        'SUPER_ADMIN',
        this.hashPassword('admin123'),
        now,
        demoTenantId,
        'demo@photoez.id',
        'Studio Demo',
        'PhotoEZ Studio Jakarta',
        'TENANT_ADMIN',
        this.hashPassword('demo123'),
        now,
      ]
    );

    await this.pool.query(
      'INSERT INTO subscriptions (user_id, status, plan_name, max_devices, expires_at, updated_at) VALUES (?, ?, ?, ?, ?, ?), (?, ?, ?, ?, ?, ?)',
      [
        superAdminId,
        'ACTIVE',
        'Owner Master (Lifetime)',
        999,
        null,
        now,
        demoTenantId,
        'ACTIVE',
        'Monthly Pro (30 Hari)',
        2,
        now + 30 * DAY_MS,
        now,
      ]
    );

    await this.pool.query(
      'INSERT INTO device_licenses (license_key, user_id, is_active, created_at) VALUES (?, ?, 1, ?)',
      ['PEZ-LIC-DEMO-2026-0001', demoTenantId, now]
    );
  }

  private loadLocalDb(): SaasDatabase {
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

  private saveLocalDb() {
    try {
      fs.writeFileSync(this.dbPath, JSON.stringify(this.db, null, 2));
    } catch (err) {
      console.error('[SaasManager] Failed to save saas_db.json:', err);
    }
  }

  private seedLocalDefaultsIfEmpty() {
    if (this.db.users.length > 0) return;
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

    this.db.licenses.push({
      licenseKey: 'PEZ-LIC-DEMO-2026-0001',
      userId: demoTenantId,
      machineFingerprint: null,
      deviceName: null,
      boundAt: null,
      lastHeartbeatAt: null,
      isActive: true,
      createdAt: now,
    });

    this.saveLocalDb();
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
        exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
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

  // ==========================================
  // Auth Methods (MySQL + Local Fallback)
  // ==========================================
  public async register(params: {
    email: string;
    password: string;
    name: string;
    businessName: string;
  }): Promise<{ user: Omit<UserAccount, 'passwordHash'>; token: string }> {
    await this.ready();
    const email = params.email.trim().toLowerCase();
    if (!email || !params.password || params.password.length < 4) {
      throw new Error('Email dan password (minimal 4 karakter) wajib diisi.');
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
    const newSub: TenantSubscription = {
      userId,
      status: 'TRIAL',
      planName: 'Trial 3 Hari',
      maxDevices: 1,
      expiresAt: now + 3 * DAY_MS,
      updatedAt: now,
    };
    const licenseKey = this.generateLicenseKeyString();

    if (this.pool) {
      const [existing] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT id FROM users WHERE email = ?',
        [email]
      );
      if (existing.length > 0) {
        throw new Error('Email sudah terdaftar. Silakan login.');
      }
      await this.pool.query(
        'INSERT INTO users (id, email, name, business_name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [newUser.id, newUser.email, newUser.name, newUser.businessName, newUser.role, newUser.passwordHash, now]
      );
      await this.pool.query(
        'INSERT INTO subscriptions (user_id, status, plan_name, max_devices, expires_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [userId, newSub.status, newSub.planName, newSub.maxDevices, newSub.expiresAt, now]
      );
      await this.pool.query(
        'INSERT INTO device_licenses (license_key, user_id, is_active, created_at) VALUES (?, ?, 1, ?)',
        [licenseKey, userId, now]
      );
    } else {
      if (this.db.users.some((u) => u.email.toLowerCase() === email)) {
        throw new Error('Email sudah terdaftar. Silakan login.');
      }
      this.db.users.push(newUser);
      this.db.subscriptions.push(newSub);
      this.db.licenses.push({
        licenseKey,
        userId,
        machineFingerprint: null,
        deviceName: null,
        boundAt: null,
        lastHeartbeatAt: null,
        isActive: true,
        createdAt: now,
      });
      this.saveLocalDb();
    }

    const { passwordHash: _, ...safeUser } = newUser;
    return { user: safeUser, token: this.generateToken(safeUser) };
  }

  public async login(
    email: string,
    password: string
  ): Promise<{ user: Omit<UserAccount, 'passwordHash'>; token: string }> {
    await this.ready();
    const normalized = email.trim().toLowerCase();
    let user: UserAccount | undefined;

    if (this.pool) {
      const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT id, email, name, business_name AS businessName, role, password_hash AS passwordHash, created_at AS createdAt FROM users WHERE email = ? LIMIT 1',
        [normalized]
      );
      if (rows.length > 0) {
        user = rows[0] as unknown as UserAccount;
      }
    } else {
      user = this.db.users.find((u) => u.email.toLowerCase() === normalized);
    }

    if (!user || !this.verifyPassword(password, user.passwordHash)) {
      throw new Error('Email atau kata sandi salah.');
    }

    const { passwordHash: _, ...safeUser } = user;
    return { user: safeUser, token: this.generateToken(safeUser) };
  }

  public async getUserById(userId: string): Promise<Omit<UserAccount, 'passwordHash'> | null> {
    await this.ready();
    if (this.pool) {
      const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT id, email, name, business_name AS businessName, role, created_at AS createdAt FROM users WHERE id = ? LIMIT 1',
        [userId]
      );
      return rows.length > 0 ? (rows[0] as unknown as Omit<UserAccount, 'passwordHash'>) : null;
    }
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
      return {
        effectiveStatus: sub.status === 'EXPIRED' ? 'EXPIRED' : 'ACTIVE',
        remainingDays: null,
        isLifetime: true,
      };
    }
    const diff = sub.expiresAt - Date.now();
    if (diff <= 0) {
      return { effectiveStatus: 'EXPIRED', remainingDays: 0, isLifetime: false };
    }
    return {
      effectiveStatus: sub.status === 'TRIAL' ? 'TRIAL' : 'ACTIVE',
      remainingDays: Math.ceil(diff / DAY_MS),
      isLifetime: false,
    };
  }

  public async getTenantOverview(userId: string): Promise<TenantOverview | null> {
    await this.ready();
    const user = await this.getUserById(userId);
    if (!user) return null;

    let sub: TenantSubscription | undefined;
    let licenses: DeviceLicense[] = [];

    if (this.pool) {
      const [subRows] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT user_id AS userId, status, plan_name AS planName, max_devices AS maxDevices, expires_at AS expiresAt, paused_at AS pausedAt, remaining_ms_when_paused AS remainingMsWhenPaused, updated_at AS updatedAt FROM subscriptions WHERE user_id = ? LIMIT 1',
        [userId]
      );
      if (subRows.length > 0) sub = subRows[0] as unknown as TenantSubscription;

      const [licRows] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT license_key AS licenseKey, user_id AS userId, machine_fingerprint AS machineFingerprint, device_name AS deviceName, bound_at AS boundAt, last_heartbeat_at AS lastHeartbeatAt, is_active AS isActive, created_at AS createdAt FROM device_licenses WHERE user_id = ?',
        [userId]
      );
      licenses = licRows.map((r) => ({ ...r, isActive: !!r.isActive })) as unknown as DeviceLicense[];
    } else {
      sub = this.db.subscriptions.find((s) => s.userId === userId);
      licenses = this.db.licenses.filter((l) => l.userId === userId);
    }

    const effectiveSub = sub || {
      userId,
      status: 'EXPIRED' as SubscriptionStatus,
      planName: 'Unassigned',
      maxDevices: 1,
      expiresAt: Date.now(),
      updatedAt: Date.now(),
    };
    const { effectiveStatus, remainingDays, isLifetime } = this.computeEffectiveSubscription(effectiveSub);

    return {
      user,
      subscription: { ...effectiveSub, status: effectiveStatus },
      licenses,
      remainingDays,
      isLifetime,
    };
  }

  public async getAllTenantsOverview(): Promise<TenantOverview[]> {
    await this.ready();
    let userIds: string[] = [];
    if (this.pool) {
      const [rows] = await this.pool.query<mysql.RowDataPacket[]>('SELECT id FROM users ORDER BY created_at DESC');
      userIds = rows.map((r) => r.id);
    } else {
      userIds = this.db.users.map((u) => u.id);
    }
    const results = await Promise.all(userIds.map((id) => this.getTenantOverview(id)));
    return results.filter((t): t is TenantOverview => t !== null);
  }

  private async upsertSubscription(sub: TenantSubscription) {
    if (this.pool) {
      await this.pool.query(
        `INSERT INTO subscriptions (user_id, status, plan_name, max_devices, expires_at, paused_at, remaining_ms_when_paused, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           status = VALUES(status),
           plan_name = VALUES(plan_name),
           max_devices = VALUES(max_devices),
           expires_at = VALUES(expires_at),
           paused_at = VALUES(paused_at),
           remaining_ms_when_paused = VALUES(remaining_ms_when_paused),
           updated_at = VALUES(updated_at)`,
        [
          sub.userId,
          sub.status,
          sub.planName,
          sub.maxDevices,
          sub.expiresAt,
          sub.pausedAt ?? null,
          sub.remainingMsWhenPaused ?? null,
          sub.updatedAt,
        ]
      );
    } else {
      const idx = this.db.subscriptions.findIndex((s) => s.userId === sub.userId);
      if (idx >= 0) this.db.subscriptions[idx] = sub;
      else this.db.subscriptions.push(sub);
      this.saveLocalDb();
    }
  }

  public async updateTenantSubscription(
    userId: string,
    payload: {
      status?: SubscriptionStatus;
      preset?: SubscriptionPreset;
      customExpiresAt?: number | null;
      quickExtendDays?: number;
      maxDevices?: number;
      planName?: string;
    }
  ): Promise<TenantOverview> {
    await this.ready();
    const current = await this.getTenantOverview(userId);
    const now = Date.now();
    const sub: TenantSubscription = current
      ? { ...current.subscription }
      : {
          userId,
          status: 'ACTIVE',
          planName: 'Custom Plan',
          maxDevices: 1,
          expiresAt: now + 30 * DAY_MS,
          updatedAt: now,
        };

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

    if (payload.planName) sub.planName = payload.planName;
    if (payload.status) sub.status = payload.status;

    sub.updatedAt = now;
    await this.upsertSubscription(sub);
    await this.syncLocalLicenseIfMatchesUser(userId);
    return (await this.getTenantOverview(userId))!;
  }

  public async toggleFreezeSubscription(userId: string, freeze: boolean): Promise<TenantOverview> {
    await this.ready();
    const overview = await this.getTenantOverview(userId);
    if (!overview) throw new Error('Subscription tenant tidak ditemukan.');
    const sub = { ...overview.subscription };
    const now = Date.now();

    if (freeze) {
      if (sub.status === 'PAUSED') return overview;
      const remaining = sub.expiresAt ? Math.max(0, sub.expiresAt - now) : 0;
      sub.status = 'PAUSED';
      sub.pausedAt = now;
      sub.remainingMsWhenPaused = remaining;
    } else if (sub.status === 'PAUSED') {
      const rem = sub.remainingMsWhenPaused || 0;
      if (sub.expiresAt !== null) {
        sub.expiresAt = now + rem;
      }
      sub.status = 'ACTIVE';
      sub.pausedAt = null;
      sub.remainingMsWhenPaused = null;
    }
    sub.updatedAt = now;
    await this.upsertSubscription(sub);
    await this.syncLocalLicenseIfMatchesUser(userId);
    return (await this.getTenantOverview(userId))!;
  }

  public async suspendTenant(userId: string, suspend: boolean): Promise<TenantOverview> {
    await this.ready();
    const overview = await this.getTenantOverview(userId);
    if (!overview) throw new Error('Subscription tenant tidak ditemukan.');
    const sub = { ...overview.subscription };
    sub.status = suspend ? 'SUSPENDED' : 'ACTIVE';
    sub.updatedAt = Date.now();
    await this.upsertSubscription(sub);
    await this.syncLocalLicenseIfMatchesUser(userId);
    return (await this.getTenantOverview(userId))!;
  }

  public async generateLicenseForUser(userId: string): Promise<DeviceLicense> {
    await this.ready();
    const overview = await this.getTenantOverview(userId);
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

    if (this.pool) {
      await this.pool.query(
        'INSERT INTO device_licenses (license_key, user_id, is_active, created_at) VALUES (?, ?, 1, ?)',
        [lic.licenseKey, userId, lic.createdAt]
      );
    } else {
      this.db.licenses.push(lic);
      this.saveLocalDb();
    }
    return lic;
  }

  // ==========================================
  // Local Kiosk License Pairing & 72h Grace Period
  // ==========================================
  public async activateLocalLicense(
    licenseKey: string,
    deviceName?: string,
    providedFingerprint?: string
  ): Promise<LocalLicenseConfig> {
    const normalizedKey = licenseKey.trim().toUpperCase();
    const fingerprint = providedFingerprint || this.getMachineFingerprint();

    // If running on Local Kiosk PC with CLOUD_API_URL configured, verify against Cloud Hosting API first
    const cloudUrl = getCloudApiUrl();
    if (cloudUrl && process.env.CLOUD_MODE !== 'true') {
      const base = cloudUrl.replace(/\/$/, '');
      const laravelRes = await fetch(`${base}/api/v1/auth/device`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          license_key: normalizedKey,
          device_name: deviceName || os.hostname(),
          machine_fingerprint: fingerprint,
          app_version: '1.0.0',
        }),
      });

      if (laravelRes.status !== 404) {
        const lJson = (await laravelRes.json()) as any;
        if (!laravelRes.ok || !lJson.success) {
          throw new Error(lJson.message || lJson.error || 'Aktivasi ke Cloud Server gagal.');
        }
        const config: LocalLicenseConfig = {
          licenseKey: lJson.device?.license_key || normalizedKey,
          machineFingerprint: fingerprint,
          token: lJson.token,
          status: (lJson.tenant?.subscription_status || 'ACTIVE') as SubscriptionStatus,
          expiresAt: lJson.tenant?.subscription_expires_at
            ? new Date(lJson.tenant.subscription_expires_at).getTime()
            : null,
          lastVerifiedAt: Date.now(),
          userId: lJson.tenant?.id ? String(lJson.tenant.id) : undefined,
          businessName: lJson.tenant?.business_name,
          planName: lJson.tenant?.plan_name,
        };
        fs.writeFileSync(this.localLicensePath, JSON.stringify(config, null, 2));
        if (lJson.booth_settings) {
          this.applyCloudBoothSettings(lJson.booth_settings, SettingsManager.getInstance());
        }
        return config;
      }

      const res = await fetch(`${base}/api/v1/license/activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          licenseKey: normalizedKey,
          deviceName: deviceName || os.hostname(),
          machineFingerprint: fingerprint,
        }),
      });
      const json = (await res.json()) as any;
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Aktivasi ke Cloud Server gagal.');
      }
      fs.writeFileSync(this.localLicensePath, JSON.stringify(json.license, null, 2));
      return json.license;
    }

    let lic: DeviceLicense | undefined;
    if (this.pool) {
      const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT license_key AS licenseKey, user_id AS userId, machine_fingerprint AS machineFingerprint, device_name AS deviceName, bound_at AS boundAt, last_heartbeat_at AS lastHeartbeatAt, is_active AS isActive, created_at AS createdAt FROM device_licenses WHERE license_key = ? AND is_active = 1 LIMIT 1',
        [normalizedKey]
      );
      if (rows.length > 0) lic = { ...rows[0], isActive: !!rows[0].isActive } as unknown as DeviceLicense;
    } else {
      lic = this.db.licenses.find((l) => l.licenseKey === normalizedKey && l.isActive);
    }

    if (!lic) {
      throw new Error('License Key tidak ditemukan atau sudah tidak aktif.');
    }

    const overview = await this.getTenantOverview(lic.userId);
    if (!overview) throw new Error('Akun pemilik License Key tidak ditemukan.');

    if (lic.machineFingerprint && lic.machineFingerprint !== fingerprint) {
      throw new Error('License Key ini sudah terikat ke mesin/PC lain. Unbind terlebih dahulu di portal.');
    }

    if (overview.subscription.status === 'SUSPENDED' || overview.subscription.status === 'EXPIRED') {
      throw new Error(`Langganan berstatus ${overview.subscription.status}. Hubungi Administrator.`);
    }

    const now = Date.now();
    const resolvedDevice = deviceName || os.hostname();
    if (this.pool) {
      await this.pool.query(
        'UPDATE device_licenses SET machine_fingerprint = ?, device_name = ?, bound_at = COALESCE(bound_at, ?), last_heartbeat_at = ? WHERE license_key = ?',
        [fingerprint, resolvedDevice, now, now, lic.licenseKey]
      );
    } else {
      lic.machineFingerprint = fingerprint;
      lic.deviceName = resolvedDevice;
      lic.boundAt = lic.boundAt || now;
      lic.lastHeartbeatAt = now;
      this.saveLocalDb();
    }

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

    if (!process.env.CLOUD_MODE) {
      fs.writeFileSync(this.localLicensePath, JSON.stringify(localCfg, null, 2));
    }
    return localCfg;
  }

  public async unbindLocalLicense(): Promise<void> {
    const current = this.readLocalLicenseFile();
    if (current) {
      if (this.pool) {
        await this.pool.query(
          'UPDATE device_licenses SET machine_fingerprint = NULL, device_name = NULL, bound_at = NULL WHERE license_key = ?',
          [current.licenseKey]
        );
      } else {
        const lic = this.db.licenses.find((l) => l.licenseKey === current.licenseKey);
        if (lic) {
          lic.machineFingerprint = null;
          lic.deviceName = null;
          lic.boundAt = null;
          this.saveLocalDb();
        }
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

  private async syncLocalLicenseIfMatchesUser(userId: string) {
    const local = this.readLocalLicenseFile();
    if (!local || local.userId !== userId) return;
    const overview = await this.getTenantOverview(userId);
    if (overview) {
      local.status = overview.subscription.status;
      local.expiresAt = overview.subscription.expiresAt;
      local.planName = overview.subscription.planName;
      local.lastVerifiedAt = Date.now();
      fs.writeFileSync(this.localLicensePath, JSON.stringify(local, null, 2));
    }
  }

  public async getLocalLicenseStatus(): Promise<{
    paired: boolean;
    allowed: boolean;
    reason?: string;
    gracePeriodActive: boolean;
    graceRemainingHours: number;
    license: LocalLicenseConfig | null;
    machineFingerprint: string;
  }> {
    await this.ready();
    const fingerprint = this.getMachineFingerprint();

    if (process.env.DEMO_MODE === 'true') {
      return {
        paired: true,
        allowed: true,
        gracePeriodActive: false,
        graceRemainingHours: 0,
        license: {
          licenseKey: 'PEZ-DEMO-LOCAL-DEV',
          machineFingerprint: fingerprint,
          token: '',
          status: 'ACTIVE',
          expiresAt: null,
          lastVerifiedAt: Date.now(),
          userId: 'usr_demo_tenant',
          userName: 'Demo Developer',
          businessName: 'PhotoEZ Local Demo',
          planName: 'Development Demo Mode',
        },
        machineFingerprint: fingerprint,
      };
    }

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

    const now = Date.now();
    const cloudUrl = getCloudApiUrl();
    if (cloudUrl && process.env.CLOUD_MODE !== 'true') {
      try {
        const base = cloudUrl.replace(/\/$/, '');
        if (local.token) {
          const lRes = await fetch(`${base}/api/v1/device/settings`, {
            headers: {
              Accept: 'application/json',
              Authorization: `Bearer ${local.token}`,
            },
            signal: AbortSignal.timeout(3000),
          });
          if (lRes.status !== 404) {
            const lJson = (await lRes.json()) as any;
            if (lJson.success && lJson.tenant) {
              local.status = lJson.tenant.subscription_status;
              local.expiresAt = lJson.tenant.subscription_expires_at
                ? new Date(lJson.tenant.subscription_expires_at).getTime()
                : null;
              local.planName = lJson.tenant.plan_name;
              local.businessName = lJson.tenant.business_name;
              local.lastVerifiedAt = now;
              fs.writeFileSync(this.localLicensePath, JSON.stringify(local, null, 2));
              if (lJson.booth_settings) {
                this.applyCloudBoothSettings(lJson.booth_settings, SettingsManager.getInstance());
              }
            }
          } else {
            const res = await fetch(`${base}/api/v1/license/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ licenseKey: local.licenseKey, machineFingerprint: fingerprint }),
            });
            const json = (await res.json()) as any;
            if (json.success && json.license) {
              local.status = json.license.status;
              local.expiresAt = json.license.expiresAt;
              local.planName = json.license.planName;
              local.lastVerifiedAt = now;
              fs.writeFileSync(this.localLicensePath, JSON.stringify(local, null, 2));
            }
          }
        }
      } catch {
        // Offline at venue — fall through to 72h grace check!
      }
    } else if (!this.pool) {
      const lic = this.db.licenses.find((l) => l.licenseKey === local.licenseKey);
      if (lic) {
        const overview = await this.getTenantOverview(lic.userId);
        if (overview) {
          local.status = overview.subscription.status;
          local.expiresAt = overview.subscription.expiresAt;
          local.planName = overview.subscription.planName;
          local.lastVerifiedAt = now;
          lic.lastHeartbeatAt = now;
          this.saveLocalDb();
          fs.writeFileSync(this.localLicensePath, JSON.stringify(local, null, 2));
        }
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

  public async verifyRemoteLicense(licenseKey: string, machineFingerprint: string) {
    await this.ready();
    const normalized = licenseKey.trim().toUpperCase();
    let lic: DeviceLicense | undefined;
    if (this.pool) {
      const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
        'SELECT license_key AS licenseKey, user_id AS userId, machine_fingerprint AS machineFingerprint FROM device_licenses WHERE license_key = ? AND is_active = 1 LIMIT 1',
        [normalized]
      );
      if (rows.length > 0) lic = rows[0] as unknown as DeviceLicense;
    } else {
      lic = this.db.licenses.find((l) => l.licenseKey === normalized && l.isActive);
    }
    if (!lic) throw new Error('License Key tidak ditemukan.');
    if (lic.machineFingerprint && lic.machineFingerprint !== machineFingerprint) {
      throw new Error('Hardware fingerprint tidak cocok.');
    }
    if (this.pool) {
      await this.pool.query('UPDATE device_licenses SET last_heartbeat_at = ? WHERE license_key = ?', [
        Date.now(),
        normalized,
      ]);
    }
    const overview = await this.getTenantOverview(lic.userId);
    if (!overview) throw new Error('Tenant tidak ditemukan.');
    return {
      licenseKey: normalized,
      status: overview.subscription.status,
      expiresAt: overview.subscription.expiresAt,
      planName: overview.subscription.planName,
    };
  }

  public async saveSyncedSession(payload: {
    id: string;
    userId?: string;
    licenseKey?: string;
    templateId: string;
    filter?: string;
    poseCount?: number;
    amount?: number;
    voucherCode?: string;
    paymentStatus?: string;
    stripUrl?: string;
    boomerangUrl?: string;
    createdAt?: number;
  }) {
    await this.ready();
    if (!this.pool) return { storedIn: 'local_json' };
    await this.pool.query(
      `INSERT INTO synced_sessions (id, user_id, license_key, template_id, color_filter, pose_count, amount, voucher_code, payment_status, strip_url, boomerang_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE payment_status = VALUES(payment_status), strip_url = VALUES(strip_url)`,
      [
        payload.id,
        payload.userId || null,
        payload.licenseKey || null,
        payload.templateId,
        payload.filter || 'original',
        payload.poseCount || 3,
        payload.amount || 0,
        payload.voucherCode || null,
        payload.paymentStatus || 'PAID',
        payload.stripUrl || null,
        payload.boomerangUrl || null,
        payload.createdAt || Date.now(),
      ]
    );
    return { storedIn: 'mysql' };
  }

  public async getTenantSettings(userId: string = 'default'): Promise<any | null> {
    await this.ready();
    if (!this.pool) return null;
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(
      'SELECT settings_json AS settingsJson FROM tenant_settings WHERE user_id = ? LIMIT 1',
      [userId]
    );
    if (rows.length > 0 && rows[0].settingsJson) {
      try {
        return JSON.parse(rows[0].settingsJson);
      } catch {
        return null;
      }
    }
    return null;
  }

  public async saveTenantSettings(userId: string = 'default', settings: any): Promise<void> {
    await this.ready();
    if (!this.pool) return;
    await this.pool.query(
      `INSERT INTO tenant_settings (user_id, settings_json, updated_at)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE settings_json = VALUES(settings_json), updated_at = VALUES(updated_at)`,
      [userId, JSON.stringify(settings), Date.now()]
    );
  }

  public async getSyncedSessions(userId?: string): Promise<any[]> {
    await this.ready();
    if (!this.pool) return [];
    const query = userId
      ? 'SELECT * FROM synced_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 100'
      : 'SELECT * FROM synced_sessions ORDER BY created_at DESC LIMIT 100';
    const [rows] = await this.pool.query<mysql.RowDataPacket[]>(query, userId ? [userId] : []);
    return rows;
  }

  public getLocalLicense(): LocalLicenseConfig | null {
    try {
      if (fs.existsSync(this.localLicensePath)) {
        return JSON.parse(fs.readFileSync(this.localLicensePath, 'utf-8')) as LocalLicenseConfig;
      }
    } catch {}
    return null;
  }

  public applyCloudBoothSettings(boothSettings: any, settingsManager: SettingsManager): void {
    if (!boothSettings || typeof boothSettings !== 'object') return;
    const patch: Partial<ServerSettings> = {};
    const pay = boothSettings.payment;
    const kiosk = boothSettings.kiosk;

    if (kiosk && typeof kiosk === 'object') {
      if (typeof kiosk.countdownSeconds === 'number') patch.countdownDuration = kiosk.countdownSeconds;
      if (typeof kiosk.maxRetakes === 'number') patch.maxRetakesPerPose = kiosk.maxRetakes;
      if (typeof kiosk.printerDryRun === 'boolean') patch.dryRunPrinter = kiosk.printerDryRun;
      if (kiosk.cameraProvider === 'gphoto2' || kiosk.cameraProvider === 'edsdk' || kiosk.cameraProvider === 'mock') {
        patch.cameraProvider = kiosk.cameraProvider;
      }
    }

    if (pay && typeof pay === 'object') {
      const currentPay = settingsManager.getSettings().payment;
      const vouchers = Array.isArray(pay.vouchers) ? pay.vouchers : currentPay.vouchers;
      patch.payment = {
        ...currentPay,
        ...(pay.mode === 'free' || pay.mode === 'paid' ? { mode: pay.mode } : {}),
        ...(pay.provider === 'sandbox' || pay.provider === 'midtrans' || pay.provider === 'xendit'
          ? { provider: pay.provider }
          : {}),
        ...(typeof pay.sessionPrice === 'number' ? { sessionPrice: pay.sessionPrice } : {}),
        ...(typeof pay.qrisTimeoutSeconds === 'number' ? { qrisTimeoutSeconds: pay.qrisTimeoutSeconds } : {}),
        ...(typeof pay.midtransServerKey === 'string' ? { midtransServerKey: pay.midtransServerKey } : {}),
        ...(typeof pay.midtransClientKey === 'string' ? { midtransClientKey: pay.midtransClientKey } : {}),
        ...(typeof pay.midtransMerchantId === 'string' ? { midtransMerchantId: pay.midtransMerchantId } : {}),
        ...(typeof pay.xenditApiKey === 'string' ? { xenditApiKey: pay.xenditApiKey } : {}),
        vouchers,
        activeVouchers: vouchers.map((v: any) => v.code),
      };
    }

    if (Object.keys(patch).length > 0) {
      settingsManager.updateSettings(patch);
    }
  }

  public async syncSettingsFromCloud(settingsManager: SettingsManager): Promise<boolean> {
    const cloudUrl = getCloudApiUrl();
    const local = this.getLocalLicense();
    if (!cloudUrl || !local?.token) return false;

    try {
      const base = cloudUrl.replace(/\/$/, '');
      const res = await fetch(`${base}/api/v1/device/settings`, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${local.token}`,
        },
        signal: AbortSignal.timeout(2500),
      });
      if (!res.ok) return false;
      const json = (await res.json()) as any;
      if (json?.success && json.booth_settings) {
        this.applyCloudBoothSettings(json.booth_settings, settingsManager);
        return true;
      }
    } catch {}
    return false;
  }

  public async pushSettingsToCloud(updated: ServerSettings): Promise<boolean> {
    const cloudUrl = getCloudApiUrl();
    const local = this.getLocalLicense();
    if (!cloudUrl || !local?.token) return false;

    try {
      const base = cloudUrl.replace(/\/$/, '');
      const res = await fetch(`${base}/api/v1/device/settings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${local.token}`,
        },
        body: JSON.stringify({
          payment: updated.payment,
          kiosk: {
            cameraProvider: updated.cameraProvider,
            countdownSeconds: updated.countdownDuration,
            maxRetakes: updated.maxRetakesPerPose,
            printerDryRun: updated.dryRunPrinter,
          },
        }),
        signal: AbortSignal.timeout(3000),
      });
      return res.ok;
    } catch {}
    return false;
  }

  public async pushSingleTemplateToCloud(tpl: TemplateMetadata): Promise<boolean> {
    const cloudUrl = getCloudApiUrl();
    const local = this.getLocalLicense();
    if (!cloudUrl || !local?.token) return false;

    try {
      const base = cloudUrl.replace(/\/$/, '');
      const pngPath = path.resolve(process.cwd(), 'public/templates', tpl.filename || `${tpl.id}.png`);
      const form = new FormData();
      form.append('local_id', tpl.id);
      form.append('title', tpl.title || `Template ${tpl.id}`);
      form.append('strip_count', String(tpl.stripCount === 1 ? 1 : 2));
      form.append('pose_count', String(tpl.poseCount || 3));
      form.append('is_active', tpl.isActive === false ? '0' : '1');

      if (fs.existsSync(pngPath)) {
        const buf = fs.readFileSync(pngPath);
        form.append('template_file', new Blob([buf], { type: 'image/png' }), tpl.filename || `${tpl.id}.png`);
      }

      const res = await fetch(`${base}/api/v1/templates/sync`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${local.token}`,
        },
        body: form,
        signal: AbortSignal.timeout(8000),
      });
      return res.ok;
    } catch {}
    return false;
  }

  public async syncTemplatesInBackground(
    onChanged?: (activeTemplates: TemplateMetadata[]) => void,
    shouldSkip?: () => boolean
  ): Promise<void> {
    if (this.isSyncingTemplates) return;
    if (shouldSkip && shouldSkip()) return;

    const cloudUrl = getCloudApiUrl();
    const local = this.getLocalLicense();
    if (!cloudUrl || !local?.token) return;

    this.isSyncingTemplates = true;
    try {
      const base = cloudUrl.replace(/\/$/, '');
      const res = await fetch(`${base}/api/v1/templates`, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${local.token}`,
        },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) return;

      const json = (await res.json()) as any;
      if (!json?.success || !Array.isArray(json.templates)) return;

      const cloudTemplates = json.templates as Array<{
        id: number;
        local_id?: string | null;
        title: string;
        strip_count: number;
        pose_count: number;
        is_active: boolean;
        image_url: string;
      }>;

      let changed = false;
      const manifest = TemplateInspectorService.getManifest();
      const cloudKeySet = new Set<string>();

      // 1. Pull cloud templates into local disk/manifest
      for (const ct of cloudTemplates) {
        if (shouldSkip && shouldSkip()) break;
        const targetId = ct.local_id || `cloud_${ct.id}`;
        cloudKeySet.add(targetId);
        const existing = manifest[targetId];

        if (!existing && ct.image_url) {
          try {
            const imgRes = await fetch(ct.image_url, { signal: AbortSignal.timeout(8000) });
            if (imgRes.ok) {
              const arrBuf = await imgRes.arrayBuffer();
              const tmpPath = path.join(os.tmpdir(), `${targetId}_${Date.now()}.png`);
              fs.writeFileSync(tmpPath, Buffer.from(arrBuf));
              await TemplateInspectorService.processAndSaveTemplate(
                targetId,
                ct.title,
                tmpPath,
                ct.pose_count,
                ct.strip_count === 1 ? 1 : 2
              );
              try { fs.unlinkSync(tmpPath); } catch {}
              if (ct.is_active === false) {
                TemplateInspectorService.toggleTemplateActive(targetId, false);
              }
              changed = true;
            }
          } catch {}
        } else if (existing) {
          const desiredStrip = ct.strip_count === 1 ? 1 : 2;
          const currentStrip = existing.stripCount === 1 ? 1 : 2;
          if (
            existing.poseCount !== ct.pose_count ||
            currentStrip !== desiredStrip ||
            existing.title !== ct.title
          ) {
            await TemplateInspectorService.updateTemplateConfig(targetId, {
              title: ct.title,
              poseCount: ct.pose_count,
              stripCount: desiredStrip,
            });
            changed = true;
          }
          if ((existing.isActive !== false) !== !!ct.is_active) {
            TemplateInspectorService.toggleTemplateActive(targetId, !!ct.is_active);
            changed = true;
          }
        }
      }

      // 2. Push local templates that aren't in cloud yet (e.g. 20 built-in or locally uploaded)
      const localTemplates = TemplateInspectorService.getAllTemplates();
      for (const lt of localTemplates) {
        if (shouldSkip && shouldSkip()) break;
        if (!cloudKeySet.has(lt.id)) {
          await this.pushSingleTemplateToCloud(lt);
        }
      }

      if (changed && onChanged) {
        onChanged(TemplateInspectorService.getAllTemplates().filter((t) => t.isActive !== false));
      }
    } catch {
      // Never throw from background sync
    } finally {
      this.isSyncingTemplates = false;
    }
  }
}
