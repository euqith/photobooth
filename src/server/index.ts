import express from 'express';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import path from 'path';
import fs from 'fs';
import cors from 'cors';
import os from 'os';
import qrcode from 'qrcode';
import sharp from 'sharp';
import { SessionManager } from './sessionManager';
import { CameraManager } from './camera/cameraManager';
import { PrinterService } from './printer/printerService';
import { TemplateCompositor } from './template/compositor';
import { TemplateInspectorService } from './template/templateInspector';
import { PaymentManager } from './payment/paymentManager';
import { SettingsManager } from './config/settingsManager';
import { SaasManager } from './saas/saasManager';
import { CloudSyncWorker } from './saas/cloudSyncWorker';
import { PhotoHistorySession } from '../shared/types';

const app = express();
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  maxHttpBufferSize: 1e7, // 10MB buffer for live view frames
});

const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// Serve static assets: dist/renderer (built React UI), public/ (templates, videos), and output/
const distRendererDir = path.resolve(__dirname, '../../dist/renderer');
const publicDir = path.resolve(__dirname, '../../public');
const outputDir = path.resolve(__dirname, '../../output');

if (fs.existsSync(distRendererDir)) {
  app.use(express.static(distRendererDir));
}
app.use(express.static(publicDir));
app.use('/output', express.static(outputDir));

// Helper: Get local IP for Wi-Fi Hotspot sharing
function getLocalIp(): string {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

const sessionManager = new SessionManager(io);
const cameraManager = CameraManager.getInstance();
const printerService = PrinterService.getInstance();
const paymentManager = PaymentManager.getInstance();
const settingsManager = SettingsManager.getInstance();

// Initialize printer service with saved settings
const initialSettings = settingsManager.getSettings();
printerService.setDryRun(initialSettings.dryRunPrinter);
if (initialSettings.printerName) {
  printerService.setPrinterName(initialSettings.printerName);
}

// REST APIs
app.get('/api/health', async (req, res) => {
  const camHealth = await cameraManager.getHealth();
  const printStatus = printerService.getStatus();
  const settings = settingsManager.getSettings();
  const revenue = paymentManager.getDailyRevenue();

  res.json({
    status: 'ok',
    camera: camHealth,
    printer: printStatus,
    settings,
    revenue,
    localIp: getLocalIp(),
  });
});

// Network Info for Remote Admin Access
app.get('/api/network-info', (req, res) => {
  const ip = getLocalIp();
  res.json({
    localIp: ip,
    port: PORT,
    adminUrl: `http://${ip}:${PORT}/admin`,
    kioskUrl: `http://${ip}:${PORT}/`,
  });
});

// Settings API
app.get('/api/admin/settings', (req, res) => {
  res.json({
    success: true,
    settings: settingsManager.getSettings(),
  });
});

app.post('/api/admin/settings', (req, res) => {
  const updated = settingsManager.updateSettings(req.body);
  if (typeof updated.dryRunPrinter === 'boolean') {
    printerService.setDryRun(updated.dryRunPrinter);
  }
  if (updated.printerName) {
    printerService.setPrinterName(updated.printerName);
  }
  io.emit('admin:printerStatus', printerService.getStatus());
  res.json({ success: true, settings: updated, printer: printerService.getStatus() });
});

// Admin Test Print Endpoint
app.post('/api/admin/test-print', async (req, res) => {
  try {
    const samplePrint = path.resolve(__dirname, '../../public/templates/1.png');
    const result = await printerService.print(samplePrint, 1);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, message: err?.message || 'Gagal mengirim test print' });
  }
});

// Reset Paper Roll Counter Endpoint (Default 330 for HiTi P510S)
app.post('/api/admin/printer/reset-roll', (req, res) => {
  const count = parseInt(req.body?.count || '330', 10) || 330;
  printerService.resetPaperCounter(count);
  io.emit('admin:printerStatus', printerService.getStatus());
  res.json({ success: true, message: `Roll kertas berhasil direset ke ${count} lembar.`, printer: printerService.getStatus() });
});

// Select Active Printer Endpoint
app.post('/api/admin/printer/select', (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ success: false, error: 'Printer name is required' });
  printerService.setPrinterName(name);
  settingsManager.updateSettings({ printerName: name });
  io.emit('admin:printerStatus', printerService.getStatus());
  res.json({ success: true, printer: printerService.getStatus() });
});

// Camera Provider Switcher API
app.post('/api/camera/provider', async (req, res) => {
  try {
    const { provider } = req.body;
    if (!provider || !['mock', 'gphoto2', 'edsdk'].includes(provider)) {
      return res.status(400).json({ success: false, error: 'Invalid camera provider' });
    }
    const health = await cameraManager.setProvider(provider);
    settingsManager.updateSettings({ cameraProvider: provider });
    io.emit('camera:status', health);
    res.json({ success: true, health, provider });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Failed to switch camera provider' });
  }
});

// Transactions Ledger & Revenue API
app.get('/api/admin/transactions', (req, res) => {
  if (req.query.export === 'csv') {
    const txs = paymentManager.getAllTransactions();
    let csv = 'Order ID,Session ID,Amount,Provider,Status,Created At,Paid At\n';
    txs.forEach((t) => {
      csv += `"${t.orderId}","${t.sessionId}",${t.amount},"${t.provider}","${t.status}","${new Date(t.expiresAt - 5*60000).toISOString()}","${t.paidAt ? new Date(t.paidAt).toISOString() : ''}"\n`;
    });
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="photobooth_transactions.csv"');
    return res.send(csv);
  }

  res.json({
    success: true,
    transactions: paymentManager.getAllTransactions(),
    stats: paymentManager.getDailyRevenue(),
    daily: paymentManager.getDailyRevenue(),
  });
});

app.get('/api/admin/transactions/export-csv', (req, res) => {
  const txs = paymentManager.getAllTransactions();
  let csv = 'Order ID,Session ID,Amount,Provider,Status,Created At,Paid At\n';
  txs.forEach((t) => {
    csv += `"${t.orderId}","${t.sessionId}",${t.amount},"${t.provider}","${t.status}","${new Date(t.expiresAt - 5*60000).toISOString()}","${t.paidAt ? new Date(t.paidAt).toISOString() : ''}"\n`;
  });
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="photobooth_transactions.csv"');
  res.send(csv);
});

// Manual Check Payment Status Endpoint (for "CHECK TRANSACTION" button)
app.post('/api/payment/check-status', async (req, res) => {
  try {
    const current = paymentManager.getCurrentTransaction();
    const orderId = req.body?.orderId || current?.orderId;
    if (!current || !orderId) {
      return res.json({ success: false, message: 'Tidak ada transaksi aktif' });
    }
    const providerType = current.provider || 'midtrans';
    const provider = paymentManager.getProvider(providerType);
    const status = await provider.checkStatus(orderId);
    if (status === 'PAID') {
      paymentManager.settlePayment(orderId);
      return res.json({ success: true, status: 'PAID', message: 'Pembayaran berhasil dikonfirmasi!' });
    }
    res.json({ success: true, status: current.status, message: 'Menunggu pembayaran...' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Gagal memeriksa status' });
  }
});

// Payment Webhook Receiver (Midtrans, Xendit, Cloud Relay)
app.post('/api/payment/webhook', (req, res) => {
  console.log('[Webhook Received]:', req.body);
  const settled = paymentManager.handleWebhookNotification(req.body);
  res.json({ received: true, settled });
});

// Test Connection & Simulate Webhook Endpoint
app.post('/api/admin/test-webhook', (req, res) => {
  const current = paymentManager.getCurrentTransaction();
  if (current) {
    const settled = paymentManager.simulateSandboxSuccess();
    return res.json({ success: true, message: 'Simulated webhook processed', settled });
  }
  res.json({ success: true, message: 'Test ping OK' });
});

// 1-Click Midtrans Sandbox Payment Simulator Endpoint
app.post('/api/payment/simulate-midtrans-pay', async (req, res) => {
  try {
    const current = paymentManager.getCurrentTransaction();
    const qrCodeUrl = req.body?.qrCodeUrl || current?.qrCodeUrl;
    if (!qrCodeUrl) {
      return res.status(400).json({ success: false, error: 'Tidak ada transaksi QRIS aktif untuk disimulasikan.' });
    }
    const result = await paymentManager.simulateMidtransQrPayment(qrCodeUrl);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Gagal simulasi pembayaran Midtrans' });
  }
});

// Direct Test Midtrans API Key Endpoint
app.post('/api/admin/test-midtrans', async (req, res) => {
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
    res.status(400).json({
      success: false,
      error: err?.message || 'Gagal menghubungi Midtrans API',
    });
  }
});

// Template Management API
app.get('/api/templates', (req, res) => {
  const includeAll = req.query.all === 'true' || req.query.includeInactive === 'true';
  const allTemplates = TemplateInspectorService.getAllTemplates();
  if (includeAll) {
    return res.json(allTemplates);
  }
  // Default: Return only active templates for kiosk screen
  return res.json(allTemplates.filter((t) => t.isActive !== false));
});

// Template preview thumbnail/full PNG endpoint
app.get('/api/templates/:id/preview', (req, res) => {
  const { id } = req.params;
  const manifest = TemplateInspectorService.getManifest();
  const tpl = manifest[id];
  const filename = tpl?.filename || `${id}.png`;

  const candidatePaths = [
    path.resolve(publicDir, 'templates', filename),
    path.resolve(publicDir, filename),
    path.resolve(__dirname, '../../public/templates', filename),
    path.resolve(process.cwd(), 'public/templates', filename),
    path.resolve(publicDir, 'templates', `${id}.png`),
  ];

  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      return res.sendFile(p);
    }
  }

  res.status(404).json({ error: 'Template preview not found' });
});

// Upload New Template PNG (using raw base64 or file buffer)
app.post('/api/admin/templates/upload', express.json({ limit: '35mb' }), async (req, res) => {
  try {
    const { title, imageBase64, poseCount } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'Image data is required' });
    }

    const templateId = 'custom_' + Date.now();
    const tempPath = path.join(os.tmpdir(), `${templateId}.png`);
    const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
    fs.writeFileSync(tempPath, Buffer.from(cleanBase64, 'base64'));

    const meta = await TemplateInspectorService.processAndSaveTemplate(
      templateId,
      title,
      tempPath,
      typeof poseCount === 'number' ? poseCount : undefined
    );
    try { fs.unlinkSync(tempPath); } catch {}

    // Broadcast updated template list to any connected kiosks
    io.emit('templates:updated', TemplateInspectorService.getAllTemplates().filter(t => t.isActive !== false));

    res.json({ success: true, template: meta });
  } catch (err: any) {
    console.error('Template upload error:', err);
    res.status(500).json({ error: err?.message || 'Failed to process template' });
  }
});

app.post('/api/admin/templates/:id/toggle', express.json(), (req, res) => {
  const { id } = req.params;
  const manifest = TemplateInspectorService.getManifest();
  const tpl = manifest[id];
  if (!tpl) {
    return res.status(404).json({ success: false, error: 'Template tidak ditemukan' });
  }

  const newActive = typeof req.body?.isActive === 'boolean'
    ? req.body.isActive
    : (tpl.isActive === false ? true : false);

  const success = TemplateInspectorService.toggleTemplateActive(id, newActive);

  // Broadcast updated template list to any connected kiosks
  io.emit('templates:updated', TemplateInspectorService.getAllTemplates().filter(t => t.isActive !== false));

  res.json({ success, isActive: newActive });
});

app.delete('/api/admin/templates/:id', (req, res) => {
  const { id } = req.params;
  const success = TemplateInspectorService.deleteTemplate(id);

  // Broadcast updated template list to any connected kiosks
  io.emit('templates:updated', TemplateInspectorService.getAllTemplates().filter(t => t.isActive !== false));

  res.json({ success });
});

// Photo Sessions History API for Admin
app.get('/api/admin/photo-history', async (req, res) => {
  try {
    const sessionsDir = path.join(outputDir, 'sessions');
    if (!fs.existsSync(sessionsDir)) {
      return res.json({ success: true, sessions: [], total: 0 });
    }

    const entries = fs.readdirSync(sessionsDir, { withFileTypes: true });
    const sessionList: PhotoHistorySession[] = [];

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const sessionId = entry.name;
      const sessionPath = path.join(sessionsDir, sessionId);

      try {
        const stats = fs.statSync(sessionPath);
        const printPath = path.join(sessionPath, 'print_4x6_2up.jpg');
        const stripPath = path.join(sessionPath, 'print_4x6_2up_strip.jpg');
        const thumbPath = path.join(sessionPath, 'print_4x6_2up_thumb.jpg');
        const mp4Path = path.join(sessionPath, 'boomerang.mp4');
        const gifPath = path.join(sessionPath, 'boomerang.gif');

        const hasPrint = fs.existsSync(printPath);
        const hasStrip = fs.existsSync(stripPath);
        const stripLeftPath = path.join(sessionPath, 'print_4x6_2up_strip_left.jpg');
        const stripRightPath = path.join(sessionPath, 'print_4x6_2up_strip_right.jpg');
        const hasStripLeft = fs.existsSync(stripLeftPath);
        const hasStripRight = fs.existsSync(stripRightPath);
        const hasThumb = fs.existsSync(thumbPath);
        const hasBoomerang = fs.existsSync(mp4Path);

        const poses: string[] = [];
        for (let i = 1; i <= 8; i++) {
          const posePath = path.join(sessionPath, `pose_${i}.jpg`);
          if (fs.existsSync(posePath)) {
            poses.push(`/output/sessions/${sessionId}/pose_${i}.jpg`);
          }
        }

        // Only include sessions that have at least one media asset
        if (hasPrint || hasStrip || hasBoomerang || poses.length > 0) {
          sessionList.push({
            sessionId,
            createdAt: stats.mtimeMs || stats.birthtimeMs || Date.now(),
            hasPrint,
            hasStrip,
            printUrl: hasPrint ? `/output/sessions/${sessionId}/print_4x6_2up.jpg` : null,
            stripUrl: hasStrip ? `/output/sessions/${sessionId}/print_4x6_2up_strip.jpg` : null,
            stripLeftUrl: hasStripLeft ? `/output/sessions/${sessionId}/print_4x6_2up_strip_left.jpg` : (hasStrip ? `/output/sessions/${sessionId}/print_4x6_2up_strip.jpg` : null),
            stripRightUrl: hasStripRight ? `/output/sessions/${sessionId}/print_4x6_2up_strip_right.jpg` : null,
            thumbUrl: hasThumb
              ? `/output/sessions/${sessionId}/print_4x6_2up_thumb.jpg`
              : hasStrip
              ? `/output/sessions/${sessionId}/print_4x6_2up_strip.jpg`
              : hasPrint
              ? `/output/sessions/${sessionId}/print_4x6_2up.jpg`
              : poses[0] || null,
            hasBoomerang,
            boomerangMp4Url: hasBoomerang ? `/output/sessions/${sessionId}/boomerang.mp4` : null,
            boomerangGifUrl: fs.existsSync(gifPath) ? `/output/sessions/${sessionId}/boomerang.gif` : null,
            poses,
            poseCount: poses.length,
          });
        }
      } catch {
        // ignore unreadable session dirs
      }
    }

    // Sort by createdAt descending (newest first)
    sessionList.sort((a, b) => b.createdAt - a.createdAt);

    res.json({
      success: true,
      sessions: sessionList,
      total: sessionList.length,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Gagal memuat histori sesi foto' });
  }
});

// Admin Reprint Endpoint
app.post('/api/admin/reprint/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const copies = parseInt(req.body?.copies || '1', 10) || 1;
    const sessionPrintPath = path.join(outputDir, 'sessions', sessionId, 'print_4x6_2up.jpg');
    if (!fs.existsSync(sessionPrintPath)) {
      return res.status(404).json({ success: false, message: 'File cetak sesi (4x6 2-up) tidak ditemukan.' });
    }
    const printResult = await printerService.print(sessionPrintPath, copies);
    res.json(printResult);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'Gagal mengirim perintah cetak ulang' });
  }
});

// Mobile QR Code Landing Page for Guests
app.get('/share/:sessionId', async (req, res) => {
  const { sessionId } = req.params;
  const sessionDir = path.join(outputDir, 'sessions', sessionId);
  const printImgPath = path.join(sessionDir, 'print_4x6_2up.jpg');
  const stripLeftPath = path.join(sessionDir, 'print_4x6_2up_strip_left.jpg');
  const stripRightPath = path.join(sessionDir, 'print_4x6_2up_strip_right.jpg');
  const stripPath = path.join(sessionDir, 'print_4x6_2up_strip.jpg');

  // Auto-generate left and right strips on the fly if full 4R exists but strips don't
  if (fs.existsSync(printImgPath)) {
    if (!fs.existsSync(stripLeftPath) || !fs.existsSync(stripRightPath)) {
      try {
        const meta = await sharp(printImgPath).metadata();
        if (meta.width && meta.height) {
          const halfWidth = Math.floor(meta.width / 2);
          if (!fs.existsSync(stripLeftPath)) {
            await sharp(printImgPath)
              .extract({ left: 0, top: 0, width: halfWidth, height: meta.height })
              .jpeg({ quality: 92 })
              .toFile(stripLeftPath);
          }
          if (!fs.existsSync(stripRightPath)) {
            await sharp(printImgPath)
              .extract({ left: halfWidth, top: 0, width: meta.width - halfWidth, height: meta.height })
              .jpeg({ quality: 92 })
              .toFile(stripRightPath);
          }
          if (!fs.existsSync(stripPath) && fs.existsSync(stripLeftPath)) {
            try { fs.copyFileSync(stripLeftPath, stripPath); } catch {}
          }
        }
      } catch (err) {
        console.warn('[Share] Auto-strip generation error:', err);
      }
    }
  }

  const printImgUrl = `/output/sessions/${sessionId}/print_4x6_2up.jpg`;
  const stripLeftImgUrl = fs.existsSync(stripLeftPath)
    ? `/output/sessions/${sessionId}/print_4x6_2up_strip_left.jpg`
    : `/output/sessions/${sessionId}/print_4x6_2up_strip.jpg`;
  const stripRightImgUrl = fs.existsSync(stripRightPath)
    ? `/output/sessions/${sessionId}/print_4x6_2up_strip_right.jpg`
    : stripLeftImgUrl;
  const stripImgUrl = `/output/sessions/${sessionId}/print_4x6_2up_strip.jpg`;
  const boomerangMp4Url = `/output/sessions/${sessionId}/boomerang.mp4`;
  const boomerangGifUrl = `/output/sessions/${sessionId}/boomerang.gif`;

  // Check if individual poses exist & ensure web-optimized thumbnails exist
  const poses: { num: number; url: string; thumbUrl: string }[] = [];
  for (let i = 1; i <= 6; i++) {
    const pPath = path.join(sessionDir, `pose_${i}.jpg`);
    const thumbPath = path.join(sessionDir, `pose_${i}_thumb.jpg`);
    if (fs.existsSync(pPath)) {
      if (!fs.existsSync(thumbPath)) {
        try {
          await sharp(pPath)
            .rotate()
            .resize(800, null, { withoutEnlargement: true })
            .jpeg({ quality: 80 })
            .toFile(thumbPath);
        } catch {
          // fallback to raw
        }
      }
      poses.push({
        num: i,
        url: `/output/sessions/${sessionId}/pose_${i}.jpg`,
        thumbUrl: fs.existsSync(thumbPath)
          ? `/output/sessions/${sessionId}/pose_${i}_thumb.jpg`
          : `/output/sessions/${sessionId}/pose_${i}.jpg`,
      });
    }
  }

  const hasBoomerang = fs.existsSync(path.join(sessionDir, 'boomerang.mp4'));

  res.send(`
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Foto Photobooth Kamu</title>
      <script src="https://cdn.tailwindcss.com"></script>
      <link rel="preconnect" href="https://fonts.googleapis.com">
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@600;700;800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
      <style>
        body { font-family: 'Inter', sans-serif; }
        .font-display { font-family: 'Poppins', sans-serif; }
      </style>
    </head>
    <body class="bg-gray-950 text-white min-h-screen flex flex-col items-center p-4 sm:p-6 pb-16">
      <div class="max-w-md w-full flex flex-col items-center">
        <!-- Brand Header -->
        <div class="text-center my-4">
          <span class="text-xs uppercase tracking-widest text-pink-500 font-bold">Photobooth Digital Gallery</span>
          <h1 class="text-2xl font-display font-extrabold text-white mt-1">✨ Kenangan Seru Kamu!</h1>
          <p class="text-gray-400 text-xs mt-1">Pilih dan unduh foto strip (kiri / kanan), full 4R, boomerang, dan pose foto kamu.</p>
        </div>

        <!-- Section 1: Photo Strip Card with 3 Choices: Full 4R, Strip Kiri, Strip Kanan -->
        <div class="w-full bg-gray-900 border border-gray-800 rounded-3xl p-5 shadow-2xl flex flex-col items-center mb-6">
          <div class="flex items-center justify-between w-full mb-3">
            <span class="text-xs font-bold text-pink-400 uppercase tracking-wider">Hasil Desain Kolase</span>
            <span class="text-[10px] bg-pink-500/20 text-pink-300 px-2.5 py-1 rounded-full font-semibold">Siap Unduh & Cetak</span>
          </div>

          <!-- View Switcher Tabs: 3 Pilihan -->
          <div class="flex bg-gray-800/80 p-1 rounded-xl w-full mb-4 border border-gray-700/60 text-xs font-bold gap-1">
            <button id="btn-tab-full" onclick="switchStripView('full')" class="flex-1 py-2 px-1 rounded-lg transition-all bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-md text-center">
              🖼️ Full 4R
            </button>
            <button id="btn-tab-left" onclick="switchStripView('left')" class="flex-1 py-2 px-1 rounded-lg transition-all text-gray-400 hover:text-white text-center">
              👈 Strip Kiri
            </button>
            <button id="btn-tab-right" onclick="switchStripView('right')" class="flex-1 py-2 px-1 rounded-lg transition-all text-gray-400 hover:text-white text-center">
              👉 Strip Kanan
            </button>
          </div>
          
          <div class="bg-black/60 p-2 rounded-2xl border border-gray-800 w-full flex justify-center mb-4 min-h-[300px] items-center overflow-hidden">
            <img id="preview-strip-img" src="${printImgUrl}" alt="Photo Strip Preview" class="rounded-xl max-h-[52vh] object-contain shadow-2xl transition-all duration-300" onerror="this.src='${stripImgUrl}'" />
          </div>

          <div class="flex flex-col gap-2.5 w-full">
            <a id="btn-primary-download" href="${printImgUrl}" download="photobooth_full_4R.jpg" class="w-full py-3.5 bg-gradient-to-r from-rose-500 to-pink-600 rounded-xl font-bold text-center text-sm shadow-lg shadow-pink-500/20 active:scale-95 transition-all">
              📥 Unduh Full 4R (2 Sisi Lengkap)
            </a>
            
            <div class="grid grid-cols-2 gap-2 w-full pt-1">
              <a href="${stripLeftImgUrl}" download="photobooth_strip_kiri.jpg" class="py-2.5 px-2 bg-gray-800 hover:bg-gray-700 rounded-xl font-semibold text-center text-xs text-gray-300 border border-gray-700 active:scale-95 transition-all flex items-center justify-center gap-1.5 shadow">
                <span>👈 Unduh Strip Kiri</span>
              </a>
              <a href="${stripRightImgUrl}" download="photobooth_strip_kanan.jpg" class="py-2.5 px-2 bg-gray-800 hover:bg-gray-700 rounded-xl font-semibold text-center text-xs text-gray-300 border border-gray-700 active:scale-95 transition-all flex items-center justify-center gap-1.5 shadow">
                <span>👉 Unduh Strip Kanan</span>
              </a>
            </div>
          </div>
        </div>

        <!-- Section 2: Boomerang Video Card (if available) -->
        ${
          hasBoomerang
            ? `
        <div class="w-full bg-gray-900 border border-gray-800 rounded-3xl p-5 shadow-2xl flex flex-col items-center mb-6">
          <div class="flex items-center justify-between w-full mb-3">
            <span class="text-xs font-bold text-yellow-400 uppercase tracking-wider">🎬 Boomerang Video Loop</span>
            <span class="text-[10px] bg-yellow-500/20 text-yellow-300 px-2.5 py-1 rounded-full font-semibold">Instagram & TikTok Ready</span>
          </div>

          <div class="w-full rounded-2xl overflow-hidden bg-black aspect-[2/3] max-h-[45vh] flex justify-center mb-4 border border-gray-800">
            <video src="${boomerangMp4Url}" autoplay loop muted playsinline class="h-full w-full object-cover"></video>
          </div>

          <div class="grid grid-cols-2 gap-3 w-full">
            <a href="${boomerangMp4Url}" download="photobooth_boomerang.mp4" class="py-3 bg-gradient-to-r from-yellow-500 to-amber-600 rounded-xl font-bold text-center text-xs text-white shadow-lg active:scale-95 transition-all">
              🎥 Unduh MP4
            </a>
            <a href="${boomerangGifUrl}" download="photobooth_boomerang.gif" class="py-3 bg-gray-800 hover:bg-gray-700 rounded-xl font-bold text-center text-xs text-gray-300 border border-gray-700 active:scale-95 transition-all">
              🎞️ Unduh GIF
            </a>
          </div>
        </div>
        `
            : ''
        }

        <!-- Section 3: Individual Poses Gallery (Landscape Aspect Ratio + Fast Thumbnails) -->
        ${
          poses.length > 0
            ? `
        <div class="w-full bg-gray-900 border border-gray-800 rounded-3xl p-5 shadow-2xl flex flex-col mb-6">
          <div class="flex items-center justify-between w-full mb-3">
            <span class="text-xs font-bold text-cyan-400 uppercase tracking-wider">📸 Foto Individual Resolusi Tinggi</span>
            <span class="text-[10px] bg-cyan-500/20 text-cyan-300 px-2.5 py-1 rounded-full font-semibold">${poses.length} Pose</span>
          </div>
          <div class="grid grid-cols-2 gap-3">
            ${poses
              .map(
                (p) => `
              <div class="flex flex-col bg-gray-800/80 rounded-2xl p-2 border border-gray-700/60 shadow-lg">
                <div class="aspect-[3/2] rounded-xl overflow-hidden bg-black mb-2 relative flex items-center justify-center">
                  <img src="${p.thumbUrl}" alt="Pose ${p.num}" loading="lazy" class="w-full h-full object-cover" />
                  <span class="absolute top-1.5 left-1.5 bg-black/75 px-2 py-0.5 rounded-md text-[10px] font-bold text-white shadow">Pose ${p.num}</span>
                </div>
                <a href="${p.url}" download="photobooth_pose_${p.num}.jpg" class="py-2.5 bg-gray-700 hover:bg-gray-600 rounded-xl text-center text-xs font-bold text-white active:scale-95 transition-all shadow">
                  Unduh Pose ${p.num} (HD)
                </a>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
        `
            : ''
        }

        <footer class="text-center text-gray-500 text-xs mt-4">
          Powered by Professional DSLR Photobooth Engine
        </footer>
      </div>

      <script>
        const printUrl = '${printImgUrl}';
        const stripLeftUrl = '${stripLeftImgUrl}';
        const stripRightUrl = '${stripRightImgUrl}';

        function switchStripView(mode) {
          const img = document.getElementById('preview-strip-img');
          const btnFull = document.getElementById('btn-tab-full');
          const btnLeft = document.getElementById('btn-tab-left');
          const btnRight = document.getElementById('btn-tab-right');
          const btnPrimary = document.getElementById('btn-primary-download');
          if (!img || !btnFull || !btnLeft || !btnRight || !btnPrimary) return;

          const activeClass = 'flex-1 py-2 px-1 rounded-lg transition-all bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-md text-center';
          const inactiveClass = 'flex-1 py-2 px-1 rounded-lg transition-all text-gray-400 hover:text-white text-center';

          btnFull.className = inactiveClass;
          btnLeft.className = inactiveClass;
          btnRight.className = inactiveClass;

          if (mode === 'full') {
            img.src = printUrl;
            btnFull.className = activeClass;
            btnPrimary.href = printUrl;
            btnPrimary.download = 'photobooth_full_4R.jpg';
            btnPrimary.innerText = '📥 Unduh Full 4R (2 Sisi Lengkap)';
          } else if (mode === 'left') {
            img.src = stripLeftUrl;
            btnLeft.className = activeClass;
            btnPrimary.href = stripLeftUrl;
            btnPrimary.download = 'photobooth_strip_kiri.jpg';
            btnPrimary.innerText = '👈 Unduh Strip Kiri (2x6")';
          } else if (mode === 'right') {
            img.src = stripRightUrl;
            btnRight.className = activeClass;
            btnPrimary.href = stripRightUrl;
            btnPrimary.download = 'photobooth_strip_kanan.jpg';
            btnPrimary.innerText = '👉 Unduh Strip Kanan (2x6")';
          }
        }
      </script>
    </body>
    </html>
  `);
});

// Generate QR Code for active session
app.get('/api/qr/:sessionId', async (req, res) => {
  const { sessionId } = req.params;
  const localIp = getLocalIp();
  const shareUrl = `http://${localIp}:${PORT}/share/${sessionId}`;

  try {
    const qrDataUri = await qrcode.toDataURL(shareUrl, {
      margin: 1,
      width: 320,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    });
    res.json({ url: shareUrl, qrDataUri });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// Phase 3 & 4: PhotoEZ SaaS Auth, Licensing, Super-Admin & Cloud Retention APIs
// ==========================================
const saasManager = SaasManager.getInstance();
const cloudSyncWorker = CloudSyncWorker.getInstance();

function extractAuthUser(req: express.Request) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return null;
  const decoded = saasManager.verifyToken(token);
  if (!decoded) return null;
  return saasManager.getUserById(decoded.sub);
}

app.post('/api/v1/auth/register', (req, res) => {
  try {
    const { email, password, name, businessName } = req.body;
    const result = saasManager.register({ email, password, name, businessName });
    const overview = saasManager.getTenantOverview(result.user.id);
    res.json({ success: true, token: result.token, user: result.user, overview });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Registrasi gagal' });
  }
});

app.post('/api/v1/auth/login', (req, res) => {
  try {
    const { email, password } = req.body;
    const result = saasManager.login(email || '', password || '');
    const overview = saasManager.getTenantOverview(result.user.id);
    res.json({ success: true, token: result.token, user: result.user, overview });
  } catch (err: any) {
    res.status(401).json({ success: false, error: err?.message || 'Login gagal' });
  }
});

app.post('/api/v1/auth/logout', (_req, res) => {
  res.json({ success: true, message: 'Logged out successfully' });
});

app.get('/api/v1/auth/me', (req, res) => {
  const user = extractAuthUser(req);
  if (!user) {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
  const overview = saasManager.getTenantOverview(user.id);
  res.json({ success: true, user, overview });
});

// Local Kiosk License Guard & Pairing Endpoints
app.get('/api/v1/license/local', (_req, res) => {
  const status = saasManager.getLocalLicenseStatus();
  res.json({ success: true, ...status });
});

app.post('/api/v1/license/activate', (req, res) => {
  try {
    const { licenseKey, deviceName } = req.body;
    if (!licenseKey) {
      return res.status(400).json({ success: false, error: 'License Key wajib diisi.' });
    }
    const local = saasManager.activateLocalLicense(licenseKey, deviceName);
    io.emit('license:updated', saasManager.getLocalLicenseStatus());
    res.json({ success: true, license: local });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message || 'Aktivasi lisensi gagal' });
  }
});

app.post('/api/v1/license/unbind', (_req, res) => {
  saasManager.unbindLocalLicense();
  io.emit('license:updated', saasManager.getLocalLicenseStatus());
  res.json({ success: true });
});

app.post('/api/v1/license/heartbeat', (_req, res) => {
  const status = saasManager.getLocalLicenseStatus();
  res.json({ success: true, ...status });
});

// Tenant Self-Service License Management
app.get('/api/v1/tenant/licenses', (req, res) => {
  const user = extractAuthUser(req);
  if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });
  const overview = saasManager.getTenantOverview(user.id);
  res.json({ success: true, overview });
});

app.post('/api/v1/tenant/licenses/generate', (req, res) => {
  const user = extractAuthUser(req);
  if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });
  try {
    const license = saasManager.generateLicenseForUser(user.id);
    res.json({ success: true, license });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message });
  }
});

// Super Admin Master Controls (Owner / Developer Only)
app.get('/api/v1/superadmin/tenants', (req, res) => {
  const user = extractAuthUser(req);
  if (!user || user.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ success: false, error: 'Forbidden: Super Admin access required' });
  }
  const tenants = saasManager.getAllTenantsOverview();
  res.json({ success: true, tenants });
});

app.post('/api/v1/superadmin/tenants/:userId/subscription', (req, res) => {
  const user = extractAuthUser(req);
  if (!user || user.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }
  try {
    const { userId } = req.params;
    const overview = saasManager.updateTenantSubscription(userId, req.body);
    io.emit('license:updated', saasManager.getLocalLicenseStatus());
    res.json({ success: true, overview });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message });
  }
});

app.post('/api/v1/superadmin/tenants/:userId/freeze', (req, res) => {
  const user = extractAuthUser(req);
  if (!user || user.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }
  try {
    const { userId } = req.params;
    const { freeze } = req.body;
    const overview = saasManager.toggleFreezeSubscription(userId, !!freeze);
    io.emit('license:updated', saasManager.getLocalLicenseStatus());
    res.json({ success: true, overview });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message });
  }
});

app.post('/api/v1/superadmin/tenants/:userId/suspend', (req, res) => {
  const user = extractAuthUser(req);
  if (!user || user.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }
  try {
    const { userId } = req.params;
    const { suspend } = req.body;
    const overview = saasManager.suspendTenant(userId, !!suspend);
    io.emit('license:updated', saasManager.getLocalLicenseStatus());
    res.json({ success: true, overview });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message });
  }
});

app.post('/api/v1/superadmin/tenants/:userId/generate-key', (req, res) => {
  const user = extractAuthUser(req);
  if (!user || user.role !== 'SUPER_ADMIN') {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }
  try {
    const license = saasManager.generateLicenseForUser(req.params.userId);
    res.json({ success: true, license });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err?.message });
  }
});

// Epic 11 & 12: Storage Telemetry & 90-Day Retention Purge APIs
app.get('/api/v1/storage/health', (_req, res) => {
  const health = cloudSyncWorker.getStorageHealth();
  res.json({ success: true, health });
});

app.post('/api/v1/storage/purge-expired', (req, res) => {
  const dryRun = !!req.body?.dryRun;
  const result = cloudSyncWorker.purgeExpiredMedia(dryRun);
  res.json({ success: true, ...result });
});

app.get('/api/v1/sync/queue', (_req, res) => {
  res.json({ success: true, queue: cloudSyncWorker.getSyncQueue() });
});

// Dedicated Admin Route (Accessible from other devices on the same LAN/Wi-Fi)
app.get('/admin', (req, res) => {
  const indexHtml = path.resolve(__dirname, '../../dist/renderer/index.html');
  if (fs.existsSync(indexHtml)) {
    return res.sendFile(indexHtml);
  }
  res.redirect('/?admin=true');
});

// Single Page Application (SPA) routing fallback
app.use((req, res, next) => {
  if (req.method !== 'GET') {
    return next();
  }
  if (
    req.path.startsWith('/api') ||
    req.path.startsWith('/output') ||
    req.path.startsWith('/share') ||
    req.path.startsWith('/socket.io')
  ) {
    return next();
  }
  const indexHtml = path.resolve(__dirname, '../../dist/renderer/index.html');
  if (fs.existsSync(indexHtml)) {
    return res.sendFile(indexHtml);
  }
  next();
});

// Socket.io real-time connection
io.on('connection', (socket) => {
  console.log(`[Socket] Client connected: ${socket.id}`);

  // Send current state immediately upon connection
  socket.emit('session:state', {
    session: sessionManager.getCurrentSession(),
    state: sessionManager.getBoothState(),
    countdown: 0,
  });

  socket.on('session:start', async () => {
    await sessionManager.startNewSession();
  });

  socket.on('session:selectTemplate', (templateId: string) => {
    sessionManager.selectTemplate(templateId);
  });

  socket.on('session:readyLiveView', async () => {
    await sessionManager.proceedToLiveView();
  });

  socket.on('session:startCountdown', () => {
    sessionManager.startUserCountdown();
  });

  socket.on('session:retake', async () => {
    await sessionManager.retakeCurrentPose();
  });

  socket.on('session:acceptPose', async () => {
    await sessionManager.acceptPoseAndContinue();
  });

  socket.on('session:applyFilter', async (filter) => {
    await sessionManager.applyFilter(filter);
  });

  socket.on('session:print', async (data: { copies: number }) => {
    const result = await sessionManager.printCollage(data?.copies || 1);
    socket.emit('session:print_result', result);
  });

  socket.on('session:done', () => {
    sessionManager.resetToIdle();
  });

  // Payment triggers
  socket.on('payment:simulateSuccess', () => {
    paymentManager.simulateSandboxSuccess();
  });

  socket.on('payment:applyVoucher', async (code: string) => {
    await sessionManager.applyVoucherCode(code);
  });

  socket.on('admin:reprintSession', async (sessionId: string) => {
    const sessionPrintPath = path.resolve(__dirname, `../../output/sessions/${sessionId}/print_4x6_2up.jpg`);
    if (fs.existsSync(sessionPrintPath)) {
      const res = await printerService.print(sessionPrintPath, 1);
      socket.emit('admin:reprint_result', { sessionId, ...res });
    } else {
      socket.emit('admin:reprint_result', { sessionId, success: false, message: 'Print file not found' });
    }
  });

  // Admin triggers
  socket.on('admin:setCameraProvider', async (provider: 'mock' | 'gphoto2' | 'edsdk') => {
    try {
      const health = await cameraManager.setProvider(provider);
      settingsManager.updateSettings({ cameraProvider: provider });
      io.emit('camera:status', health);
      socket.emit('admin:cameraStatus', { provider, health });
    } catch (err: any) {
      socket.emit('admin:cameraStatus', { error: err?.message || 'Failed to switch camera provider' });
    }
  });

  socket.on('admin:testPrint', async () => {
    const samplePrint = path.resolve(__dirname, '../../public/templates/1.png');
    const res = await printerService.print(samplePrint, 1);
    socket.emit('admin:testPrint_result', res);
  });

  socket.on('admin:testShot', async () => {
    try {
      const testDir = path.resolve(__dirname, '../../output');
      fs.mkdirSync(testDir, { recursive: true });
      const testPath = path.join(testDir, 'test_shot.jpg');
      const res = await cameraManager.capturePhoto(testPath);
      socket.emit('admin:testShot_result', res);
    } catch (err: any) {
      socket.emit('admin:testShot_result', { error: err?.message || 'Capture failed' });
    }
  });

  socket.on('admin:setPrinterDryRun', (dryRun: boolean) => {
    printerService.setDryRun(dryRun);
    settingsManager.updateSettings({ dryRunPrinter: dryRun });
    io.emit('admin:printerStatus', printerService.getStatus());
  });

  socket.on('disconnect', () => {
    console.log(`[Socket] Client disconnected: ${socket.id}`);
  });
});

export function startServer(port = PORT): Promise<void> {
  return new Promise((resolve) => {
    server.listen(port, () => {
      console.log(`\n========================================`);
      console.log(`📸 Photobooth Server running on:`);
      console.log(`👉 Local:   http://localhost:${port}`);
      console.log(`👉 Network: http://${getLocalIp()}:${port}`);
      console.log(`👉 Admin:   http://${getLocalIp()}:${port}/admin`);
      console.log(`========================================\n`);
      cameraManager.initialize().then((health) => {
        console.log(`[Camera] Initialized: ${health.model} (Connected: ${health.connected})`);
      });
      // Pre-warm DNS & HTTPS connection pool to Midtrans Sandbox to eliminate first-touch latency
      fetch('https://api.sandbox.midtrans.com/v2/token', { method: 'HEAD' }).catch(() => {});
      resolve();
    });
  });
}

if (require.main === module) {
  startServer();
}
