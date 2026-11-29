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
app.use(express.json({ limit: '15mb' }));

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
app.get('/api/admin/status', (_req, res) => {
  res.json({
    camera: { connected: false, model: 'Cloud Portal (Kiosk Terhubung via Sync)', isLiveViewActive: false, temperatureSafe: true, provider: 'cloud' },
    printer: { connected: false, hardwareConnected: false, name: 'Local Kiosk Printer', mode: 'cloud' },
    settings: settingsManager.getSettings(),
    revenue: paymentManager.getDailyRevenue(),
    localIp: 'Cloud Hosting',
  });
});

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
    res.json({ success: true, settings: settingsManager.getSettings() });
  } catch {
    res.json({ success: true, settings: settingsManager.getSettings() });
  }
});

app.post('/api/admin/settings', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const decoded = token ? saasManager.verifyToken(token) : null;
    const userId = decoded?.sub || 'default';
    const updated = settingsManager.updateSettings(req.body);
    await saasManager.saveTenantSettings(userId, updated);
    res.json({ success: true, settings: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message });
  }
});

// Templates API (Exposes all default + uploaded strip templates on Cloud Dashboard)
app.get('/api/templates', (req, res) => {
  const includeAll = req.query.all === 'true' || req.query.includeInactive === 'true';
  const all = TemplateInspectorService.getAllTemplates();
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

app.get('/api/admin/templates', (_req, res) => {
  res.json(TemplateInspectorService.getAllTemplates());
});

app.post('/api/admin/templates/upload', async (req, res) => {
  try {
    const { title, poseCount, imageBase64 } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ success: false, error: 'Gambar PNG wajib disertakan' });
    }
    const templateId = 'custom_' + Date.now();
    const tempPath = path.join(os.tmpdir(), `${templateId}.png`);
    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
    fs.writeFileSync(tempPath, Buffer.from(cleanBase64, 'base64'));
    const meta = await TemplateInspectorService.processAndSaveTemplate(
      templateId,
      title || 'Custom Template',
      tempPath,
      Number(poseCount) || 3
    );
    try { fs.unlinkSync(tempPath); } catch {}
    res.json({ success: true, template: meta, templates: TemplateInspectorService.getAllTemplates() });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Gagal mengunggah template' });
  }
});

app.post('/api/admin/templates/:id/toggle', (req, res) => {
  const { isActive } = req.body;
  const ok = TemplateInspectorService.toggleTemplateActive(req.params.id, !!isActive);
  if (!ok) return res.status(404).json({ success: false, message: 'Template tidak ditemukan' });
  res.json({ success: true, templates: TemplateInspectorService.getAllTemplates() });
});

app.delete('/api/admin/templates/:id', (req, res) => {
  const ok = TemplateInspectorService.deleteTemplate(req.params.id);
  if (!ok) return res.status(404).json({ success: false, message: 'Template tidak ditemukan' });
  res.json({ success: true, templates: TemplateInspectorService.getAllTemplates() });
});

app.post('/api/admin/templates/rescan', async (_req, res) => {
  const templates = TemplateInspectorService.getAllTemplates();
  res.json({ success: true, templates });
});

app.get('/api/admin/transactions', (_req, res) => {
  res.json({
    transactions: paymentManager.getAllTransactions(),
    stats: paymentManager.getDailyRevenue(),
    daily: paymentManager.getDailyRevenue(),
  });
});

app.get('/api/admin/sessions', async (_req, res) => {
  const synced = await saasManager.getSyncedSessions();
  res.json(synced);
});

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
