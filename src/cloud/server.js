import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { createSaasRouter } from '../server/saas/saasRoutes';
import { SaasManager } from '../server/saas/saasManager';
process.env.CLOUD_MODE = 'true';
const app = express();
const PORT = Number(process.env.PORT || 4000);
app.use(cors());
app.use(express.json({ limit: '10mb' }));
// Health check endpoint for Hosting / Load Balancer
app.get('/api/health', async (_req, res) => {
    const saas = SaasManager.getInstance();
    await saas.ready();
    res.json({
        ok: true,
        app: 'PhotoEZ Cloud Portal',
        database: saas.isUsingMysql() ? 'mysql' : 'local_json_fallback',
        timestamp: Date.now(),
    });
});
// Mount SaaS Auth, Licensing, Super-Admin, Cloud Sync & Retention APIs
app.use('/api/v1', createSaasRouter());
// Serve static templates for Landing Page showcase
const templateDir = path.resolve(__dirname, '../../template');
if (fs.existsSync(templateDir)) {
    app.use('/template', express.static(templateDir));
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
    if (req.method !== 'GET')
        return next();
    if (req.path.startsWith('/api'))
        return next();
    const indexHtml = path.join(staticDir, 'index.html');
    if (fs.existsSync(indexHtml)) {
        return res.sendFile(indexHtml);
    }
    res.status(404).send('PhotoEZ Cloud Frontend not built yet. Run npm run build:cloud');
});
async function bootstrap() {
    const saas = SaasManager.getInstance();
    await saas.ready();
    app.listen(PORT, () => {
        console.log(`[PhotoEZ Cloud] Server running on port ${PORT}`);
        console.log(`[PhotoEZ Cloud] Database driver: ${saas.isUsingMysql() ? 'MySQL' : 'Local JSON Fallback'}`);
    });
}
bootstrap();
