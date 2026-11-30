import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import os from 'os';
import { createSaasRouter } from '../server/saas/saasRoutes';
import { SaasManager } from '../server/saas/saasManager';
import { SettingsManager } from '../server/config/settingsManager';
import { TemplateInspectorService } from '../server/template/templateInspector';
import { PaymentManager } from '../server/payment/paymentManager';

process.env.CLOUD_MODE = 'true';

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json({ limit: '35mb' }));

const saasManager = SaasManager.getInstance();
const settingsManager = SettingsManager.getInstance();
const paymentManager = PaymentManager.getInstance();

// Health check endpoint for Hosting / Load Balancer
app.get('/api/health', async (_req, res) => {
  await saasManager.ready();
  res.json({
    ok: true,
    app: 'PhotoEZ Cloud Portal',
    database: saasManager.isUsingMysql() ? 'mysql' : 'local_json_fallback',
    timestamp: Date.now(),
  });
});

// Mount SaaS Auth, Licensing, Super-Admin, Cloud Sync & Retention APIs
app.use('/api/v1', createSaasRouter());

// ==========================================
// Cloud Portal Operational Endpoints (Synced with MySQL & Local PC)
// ==========================================
app.get('/api/admin/status', async (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const decoded = token ? saasManager.verifyToken(token) : null;
  const userId = decoded && decoded.role !== 'SUPER_ADMIN' ? decoded.sub : undefined;

  let effectiveSettings = settingsManager.getSettings();
  if (userId) {
    effectiveSettings = (await saasManager.getTenantSettings(userId)) || createCleanTenantSettings();
  }

  res.json({
    camera: { connected: false, model: 'Cloud Portal (Kiosk Terhubung via Sync)', isLiveViewActive: false, temperatureSafe: true, provider: 'cloud' },
    printer: { connected: false, hardwareConnected: false, name: 'Local Kiosk Printer', mode: 'cloud' },
    settings: effectiveSettings,
    localIp: 'Cloud Hosting',
  });
});

function createCleanTenantSettings() {
  const base = settingsManager.getSettings();
  return {
    ...base,
    payment: {
      ...base.payment,
      midtransServerKey: '',
      midtransClientKey: '',
      midtransMerchantId: '',
      xenditApiKey: '',
      cloudRelayUrl: '',
      webhookSecret: '',
    },
  };
}

app.get('/api/admin/settings', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const decoded = token ? saasManager.verifyToken(token) : null;
    const userId = decoded?.sub || 'default';
    const mysqlSettings = await saasManager.getTenantSettings(userId);
    if (mysqlSettings) {
      return res.json({ success: true, settings: mysqlSettings });
    }
    const cleanDefaults = decoded?.role === 'TENANT_ADMIN' ? createCleanTenantSettings() : settingsManager.getSettings();
    res.json({ success: true, settings: cleanDefaults });
  } catch {
    res.json({ success: true, settings: createCleanTenantSettings() });
  }
});

app.post('/api/admin/settings', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const decoded = token ? saasManager.verifyToken(token) : null;
    const userId = decoded?.sub || 'default';
    const existing = (await saasManager.getTenantSettings(userId)) || createCleanTenantSettings();
    const merged = {
      ...existing,
      ...req.body,
      payment: {
        ...existing.payment,
        ...(req.body?.payment || {}),
      },
    };
    await saasManager.saveTenantSettings(userId, merged);
    if (!decoded || decoded.role === 'SUPER_ADMIN') {
      settingsManager.updateSettings(req.body);
    }
    res.json({ success: true, settings: merged });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

function getCloudRequestUserId(req: express.Request): string | undefined {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const decoded = token ? saasManager.verifyToken(token) : null;
  return decoded?.sub;
}

// Templates API (Exposes default + tenant's own uploaded strip templates on Cloud Dashboard)
app.get('/api/templates', (req, res) => {
  const userId = getCloudRequestUserId(req);
  const includeAll = req.query.all === 'true' || req.query.includeInactive === 'true';
  const all = TemplateInspectorService.getTemplatesForUser(userId);
  if (includeAll) return res.json(all);
  res.json(all.filter((t) => t.isActive !== false));
});

app.get('/api/templates/:id/preview', (req, res) => {
  const { id } = req.params;
  const manifest = TemplateInspectorService.getManifest();
  const tpl = manifest[id];
  const filename = tpl?.filename || `${id}.png`;

  const candidatePaths = [
    path.resolve(__dirname, '../../public/templates', filename),
    path.resolve(process.cwd(), 'public/templates', filename),
    path.resolve(__dirname, '../../template', filename),
    path.resolve(process.cwd(), 'template', filename),
    path.resolve(__dirname, '../../public/templates', `${id}.png`),
  ];

  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      return res.sendFile(p);
    }
  }
  res.status(404).send('Template preview not found');
});

app.get('/api/admin/templates', (req, res) => {
  const userId = getCloudRequestUserId(req);
  res.json(TemplateInspectorService.getTemplatesForUser(userId));
});

app.post('/api/admin/templates/upload', async (req, res) => {
  try {
    const userId = getCloudRequestUserId(req);
    const { title, poseCount, stripCount, imageBase64 } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ success: false, error: 'Gambar PNG wajib disertakan' });
    }
    const templateId = 'custom_' + Date.now();
    const tempPath = path.join(os.tmpdir(), `${templateId}.png`);
    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
    fs.writeFileSync(tempPath, Buffer.from(cleanBase64, 'base64'));
    const parsedPose = Number(poseCount) > 0 ? Number(poseCount) : undefined;
    const parsedStrip = Number(stripCount) === 1 ? 1 : Number(stripCount) === 2 ? 2 : undefined;
    const meta = await TemplateInspectorService.processAndSaveTemplate(
      templateId,
      title || 'Custom Template',
      tempPath,
      parsedPose,
      parsedStrip,
      userId
    );
    try { fs.unlinkSync(tempPath); } catch {}
    res.json({ success: true, template: meta, templates: TemplateInspectorService.getTemplatesForUser(userId) });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Gagal mengunggah template' });
  }
});

app.post('/api/admin/templates/:id/config', async (req, res) => {
  try {
    const userId = getCloudRequestUserId(req);
    if (!TemplateInspectorService.canManageTemplate(req.params.id, userId)) {
      return res.status(403).json({ success: false, message: 'Tidak diizinkan mengubah template milik tenant lain' });
    }
    const { title, poseCount, stripCount } = req.body || {};
    const parsedPose = Number(poseCount) > 0 ? Number(poseCount) : undefined;
    const parsedStrip = Number(stripCount) === 1 ? 1 : Number(stripCount) === 2 ? 2 : undefined;
    const updated = await TemplateInspectorService.updateTemplateConfig(req.params.id, {
      title,
      poseCount: parsedPose,
      stripCount: parsedStrip,
    });
    if (!updated) return res.status(404).json({ success: false, message: 'Template tidak ditemukan' });
    res.json({ success: true, template: updated, templates: TemplateInspectorService.getTemplatesForUser(userId) });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Gagal memperbarui template' });
  }
});

app.post('/api/admin/templates/:id/toggle', (req, res) => {
  const userId = getCloudRequestUserId(req);
  if (!TemplateInspectorService.canManageTemplate(req.params.id, userId)) {
    return res.status(403).json({ success: false, message: 'Tidak diizinkan mengubah template milik tenant lain' });
  }
  const { isActive } = req.body;
  const ok = TemplateInspectorService.toggleTemplateActive(req.params.id, !!isActive);
  if (!ok) return res.status(404).json({ success: false, message: 'Template tidak ditemukan' });
  res.json({ success: true, templates: TemplateInspectorService.getTemplatesForUser(userId) });
});

app.delete('/api/admin/templates/:id', (req, res) => {
  const userId = getCloudRequestUserId(req);
  if (!TemplateInspectorService.canManageTemplate(req.params.id, userId)) {
    return res.status(403).json({ success: false, message: 'Tidak diizinkan menghapus template milik tenant lain' });
  }
  const ok = TemplateInspectorService.deleteTemplate(req.params.id);
  if (!ok) return res.status(404).json({ success: false, message: 'Template tidak ditemukan' });
  res.json({ success: true, templates: TemplateInspectorService.getTemplatesForUser(userId) });
});

app.post('/api/admin/templates/rescan', async (req, res) => {
  const userId = getCloudRequestUserId(req);
  const templates = TemplateInspectorService.getTemplatesForUser(userId);
  res.json({ success: true, templates });
});

app.get('/api/admin/transactions', async (req, res) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const decoded = token ? saasManager.verifyToken(token) : null;

  // Super Admin is NOT allowed to view tenant omset/transactions
  if (decoded?.role === 'SUPER_ADMIN') {
    const emptyStats = {
      totalAmount: 0,
      totalGrossAmount: 0,
      count: 0,
      paidCount: 0,
      voucherCount: 0,
      totalTransactions: 0,
    };
    return res.json({ success: true, transactions: [], stats: emptyStats, daily: emptyStats });
  }

  const userId = decoded ? decoded.sub : undefined;

  const syncedRows = await saasManager.getSyncedSessions(userId);
  const localTxs = userId ? [] : paymentManager.getAllTransactions();

  // Merge MySQL synced_sessions (scoped per tenant if TENANT_ADMIN)
  const merged = [...localTxs];
  const existingSessionIds = new Set(localTxs.map((t) => t.sessionId));
  for (const row of syncedRows) {
    if (!existingSessionIds.has(row.id)) {
      merged.push({
        orderId: `SYNC-${String(row.id).toUpperCase()}`,
        sessionId: row.id,
        amount: Number(row.amount || 0),
        provider: 'midtrans',
        qrCodeUrl: '',
        qrImageUrl: '',
        qrString: '',
        status: (row.payment_status || 'PAID') as any,
        voucherCode: row.voucher_code || undefined,
        expiresAt: Number(row.created_at || Date.now()) + 300000,
        paidAt: Number(row.created_at || Date.now()),
      });
    }
  }

  merged.sort((a, b) => (b.paidAt || b.expiresAt) - (a.paidAt || a.expiresAt));

  if (req.query.export === 'csv') {
    let csv = 'Order ID,Session ID,Amount,Provider,Status,Created At,Paid At\n';
    merged.forEach((t) => {
      csv += `"${t.orderId}","${t.sessionId}",${t.amount},"${t.provider}","${t.status}","${new Date(t.expiresAt - 5 * 60000).toISOString()}","${t.paidAt ? new Date(t.paidAt).toISOString() : ''}"\n`;
    });
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="photobooth_transactions.csv"');
    return res.send(csv);
  }

  const paidTxs = merged.filter((t) => t.status === 'PAID');
  const totalGrossAmount = paidTxs.reduce((acc, t) => acc + (t.amount || 0), 0);
  const voucherCount = paidTxs.filter((t) => !!t.voucherCode).length;
  const stats = {
    totalAmount: totalGrossAmount,
    totalGrossAmount,
    count: paidTxs.length,
    paidCount: paidTxs.length,
    voucherCount,
    totalTransactions: merged.length,
  };

  res.json({
    success: true,
    transactions: merged,
    stats,
    daily: stats,
  });
});

const handleGetPhotoHistory = async (req: express.Request, res: express.Response) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const decoded = token ? saasManager.verifyToken(token) : null;
  const userId = decoded && decoded.role !== 'SUPER_ADMIN' ? decoded.sub : undefined;

  const sessionsMap = new Map<string, any>();

  // 1. Scan local output/sessions only for SUPER_ADMIN (tenants only see their own MySQL synced_sessions)
  const sessionsRoot = path.resolve(__dirname, '../../output/sessions');
  if (!userId && fs.existsSync(sessionsRoot)) {
    const dirs = fs.readdirSync(sessionsRoot, { withFileTypes: true }).filter((d) => d.isDirectory());
    for (const dir of dirs) {
      const sDir = path.join(sessionsRoot, dir.name);
      const files = fs.readdirSync(sDir);
      const printExists = files.includes('print_4x6_2up.jpg');
      const stripExists = files.includes('print_4x6_2up_strip.jpg');
      const stripLeftExists = files.includes('print_4x6_2up_strip_left.jpg');
      const stripRightExists = files.includes('print_4x6_2up_strip_right.jpg');
      const mp4Exists = files.includes('boomerang.mp4');
      const gifExists = files.includes('boomerang.gif');
      const poses = files
        .filter((f) => /^pose_\d+\.jpg$/i.test(f))
        .sort()
        .map((f) => `/output/sessions/${dir.name}/${f}`);
      const firstThumb = files.find((f) => /^pose_1_thumb\.jpg$/i.test(f));
      const stat = fs.statSync(sDir);

      sessionsMap.set(dir.name, {
        id: dir.name,
        createdAt: stat.birthtimeMs || stat.mtimeMs,
        printUrl: printExists ? `/output/sessions/${dir.name}/print_4x6_2up.jpg` : null,
        stripUrl: stripExists ? `/output/sessions/${dir.name}/print_4x6_2up_strip.jpg` : null,
        stripLeftUrl: stripLeftExists ? `/output/sessions/${dir.name}/print_4x6_2up_strip_left.jpg` : null,
        stripRightUrl: stripRightExists ? `/output/sessions/${dir.name}/print_4x6_2up_strip_right.jpg` : null,
        thumbUrl: firstThumb
          ? `/output/sessions/${dir.name}/${firstThumb}`
          : printExists
          ? `/output/sessions/${dir.name}/print_4x6_2up.jpg`
          : poses[0] || null,
        hasBoomerang: mp4Exists || gifExists,
        boomerangMp4Url: mp4Exists ? `/output/sessions/${dir.name}/boomerang.mp4` : null,
        boomerangGifUrl: gifExists ? `/output/sessions/${dir.name}/boomerang.gif` : null,
        poses,
        poseCount: poses.length,
      });
    }
  }

  // 2. Merge MySQL synced_sessions
  const syncedRows = await saasManager.getSyncedSessions(userId);
  for (const row of syncedRows) {
    if (!sessionsMap.has(row.id)) {
      sessionsMap.set(row.id, {
        id: row.id,
        createdAt: Number(row.created_at || Date.now()),
        printUrl: row.strip_url || null,
        stripUrl: row.strip_url || null,
        stripLeftUrl: null,
        stripRightUrl: null,
        thumbUrl: row.strip_url || null,
        hasBoomerang: !!row.boomerang_url,
        boomerangMp4Url: row.boomerang_url || null,
        boomerangGifUrl: null,
        poses: [],
        poseCount: Number(row.pose_count || 3),
      });
    }
  }

  const result = Array.from(sessionsMap.values()).sort((a, b) => b.createdAt - a.createdAt);
  res.json({ success: true, sessions: result });
};

app.get('/api/admin/photo-history', handleGetPhotoHistory);
app.get('/api/admin/sessions', handleGetPhotoHistory);

app.post('/api/admin/test-midtrans', async (_req, res) => {
  try {
    const testOrderId = `TEST-${Date.now().toString(36).toUpperCase()}`;
    const midtransProvider = paymentManager.getProvider('midtrans');
    const settings = settingsManager.getSettings().payment;
    const testAmount = settings.sessionPrice || 35000;
    const tx = await midtransProvider.createQris(testOrderId, testAmount, 'test-diagnostic');
    res.json({
      success: true,
      message: `Koneksi Midtrans Berhasil! Kode QRIS uji coba dibuat dengan nominal Rp ${testAmount.toLocaleString('id-ID')}.`,
      orderId: tx.orderId,
      amount: tx.amount,
      qrImageUrl: tx.qrImageUrl,
      qrString: tx.qrString,
      qrCodeUrl: tx.qrCodeUrl,
    });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Gagal menghubungi Midtrans API' });
  }
});

// Serve static templates & public assets
const publicDir = path.resolve(__dirname, '../../public');
if (fs.existsSync(publicDir)) {
  app.use(express.static(publicDir));
}
const templateDir = path.resolve(__dirname, '../../template');
if (fs.existsSync(templateDir)) {
  app.use('/template', express.static(templateDir));
}
const outputDir = path.resolve(__dirname, '../../output');
if (fs.existsSync(outputDir)) {
  app.use('/output', express.static(outputDir));
}

// Serve built Cloud Frontend (dist/cloud-renderer or dist/renderer)
const cloudRendererDir = path.resolve(__dirname, '../../dist/cloud-renderer');
const defaultRendererDir = path.resolve(__dirname, '../../dist/renderer');
const staticDir = fs.existsSync(cloudRendererDir) ? cloudRendererDir : defaultRendererDir;

if (fs.existsSync(staticDir)) {
  app.use(express.static(staticDir));
}

// SPA Fallback for /, /landing, /login, /register, /admin
app.use((req, res, next) => {
  if (req.method !== 'GET') return next();
  if (req.path.startsWith('/api')) return next();
  const indexHtml = path.join(staticDir, 'index.html');
  if (fs.existsSync(indexHtml)) {
    return res.sendFile(indexHtml);
  }
  res.status(404).send('PhotoEZ Cloud Frontend not built yet. Run npm run build:cloud');
});

async function bootstrap() {
  await saasManager.ready();
  app.listen(PORT, () => {
    console.log(`[PhotoEZ Cloud] Server running on port ${PORT}`);
    console.log(`[PhotoEZ Cloud] Database driver: ${saasManager.isUsingMysql() ? 'MySQL' : 'Local JSON Fallback'}`);
  });
}

bootstrap();
