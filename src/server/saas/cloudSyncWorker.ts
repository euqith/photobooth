import fs from 'fs';
import path from 'path';
import { getConfigDir, getOutputDir } from '../utils/appPaths';
import { StorageHealthInfo } from '../../shared/types';

interface SyncQueueItem {
  sessionId: string;
  queuedAt: number;
  attempts: number;
  nextRetryAt: number;
  status: 'PENDING' | 'SYNCED' | 'FAILED';
}

const RETENTION_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

export class CloudSyncWorker {
  private static instance: CloudSyncWorker;
  private queuePath: string;
  private outputDir: string;
  private queue: SyncQueueItem[] = [];
  private lastPurgeAt: number | null = null;
  private cronTimer: NodeJS.Timeout | null = null;

  private constructor() {
    const configDir = getConfigDir();
    if (!fs.existsSync(configDir)) fs.mkdirSync(configDir, { recursive: true });
    this.queuePath = path.join(configDir, 'pending_sync_queue.json');
    this.outputDir = getOutputDir();
    this.loadQueue();
    this.startDailyRetentionCheck();
  }

  public static getInstance(): CloudSyncWorker {
    if (!CloudSyncWorker.instance) {
      CloudSyncWorker.instance = new CloudSyncWorker();
    }
    return CloudSyncWorker.instance;
  }

  private loadQueue() {
    try {
      if (fs.existsSync(this.queuePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.queuePath, 'utf-8'));
        if (Array.isArray(parsed)) this.queue = parsed;
      }
    } catch {
      this.queue = [];
    }
  }

  private saveQueue() {
    try {
      fs.writeFileSync(this.queuePath, JSON.stringify(this.queue, null, 2));
    } catch (err) {
      console.error('[CloudSyncWorker] Failed to save queue:', err);
    }
  }

  public enqueueSession(sessionId: string) {
    if (this.queue.some((q) => q.sessionId === sessionId)) return;
    this.queue.push({
      sessionId,
      queuedAt: Date.now(),
      attempts: 0,
      nextRetryAt: Date.now(),
      status: 'PENDING',
    });
    this.saveQueue();
  }

  public getSyncQueue() {
    return this.queue;
  }

  private getDirectorySize(dirPath: string): number {
    if (!fs.existsSync(dirPath)) return 0;
    let total = 0;
    try {
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        const full = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
          total += this.getDirectorySize(full);
        } else if (entry.isFile()) {
          total += fs.statSync(full).size;
        }
      }
    } catch {
      // ignore permission errors
    }
    return total;
  }

  public getStorageHealth(): StorageHealthInfo {
    const sessionsDir = path.join(this.outputDir, 'sessions');
    let totalSessions = 0;
    let expiredMediaSessions = 0;
    const cutoff = Date.now() - RETENTION_DAYS * DAY_MS;

    if (fs.existsSync(sessionsDir)) {
      const entries = fs.readdirSync(sessionsDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isDirectory()) {
          totalSessions++;
          const stat = fs.statSync(path.join(sessionsDir, entry.name));
          if (stat.mtimeMs < cutoff) {
            expiredMediaSessions++;
          }
        }
      }
    }

    return {
      totalSessions,
      expiredMediaSessions,
      retentionDays: RETENTION_DAYS,
      outputSizeBytes: this.getDirectorySize(this.outputDir),
      pendingSyncCount: this.queue.filter((q) => q.status === 'PENDING').length,
      lastPurgeAt: this.lastPurgeAt,
      nextScheduledPurge: '03:00 AM Harian',
    };
  }

  public purgeExpiredMedia(dryRun: boolean = false): {
    dryRun: boolean;
    purgedCount: number;
    freedBytes: number;
    purgedSessionIds: string[];
  } {
    const sessionsDir = path.join(this.outputDir, 'sessions');
    const cutoff = Date.now() - RETENTION_DAYS * DAY_MS;
    const purgedSessionIds: string[] = [];
    let freedBytes = 0;

    if (fs.existsSync(sessionsDir)) {
      const entries = fs.readdirSync(sessionsDir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const folderPath = path.join(sessionsDir, entry.name);
        const stat = fs.statSync(folderPath);
        if (stat.mtimeMs < cutoff) {
          const size = this.getDirectorySize(folderPath);
          freedBytes += size;
          purgedSessionIds.push(entry.name);
          if (!dryRun) {
            fs.rmSync(folderPath, { recursive: true, force: true });
          }
        }
      }
    }

    if (!dryRun) {
      this.lastPurgeAt = Date.now();
    }

    return {
      dryRun,
      purgedCount: purgedSessionIds.length,
      freedBytes,
      purgedSessionIds,
    };
  }

  private startDailyRetentionCheck() {
    // Run every 6 hours to check if it's 03:00 AM window
    if (this.cronTimer) clearInterval(this.cronTimer);
    this.cronTimer = setInterval(() => {
      const hour = new Date().getHours();
      if (hour === 3) {
        const res = this.purgeExpiredMedia(false);
        if (res.purgedCount > 0) {
          console.log(`[RetentionWorker] Purged ${res.purgedCount} expired sessions (${res.freedBytes} bytes freed).`);
        }
      }
    }, 60 * 60 * 1000);
  }
}
