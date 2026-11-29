import express from 'express';
import { SaasManager } from './saasManager';
import { CloudSyncWorker } from './cloudSyncWorker';
export function createSaasRouter(onLicenseChanged) {
    const router = express.Router();
    const saasManager = SaasManager.getInstance();
    const cloudSyncWorker = CloudSyncWorker.getInstance();
    async function extractAuthUser(req) {
        const authHeader = req.headers.authorization || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
        if (!token)
            return null;
        const decoded = saasManager.verifyToken(token);
        if (!decoded)
            return null;
        return await saasManager.getUserById(decoded.sub);
    }
    router.post('/auth/register', async (req, res) => {
        try {
            const { email, password, name, businessName } = req.body;
            const result = await saasManager.register({ email, password, name, businessName });
            const overview = await saasManager.getTenantOverview(result.user.id);
            res.json({ success: true, token: result.token, user: result.user, overview });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err?.message || 'Registrasi gagal' });
        }
    });
    router.post('/auth/login', async (req, res) => {
        try {
            const { email, password } = req.body;
            const result = await saasManager.login(email || '', password || '');
            const overview = await saasManager.getTenantOverview(result.user.id);
            res.json({ success: true, token: result.token, user: result.user, overview });
        }
        catch (err) {
            res.status(401).json({ success: false, error: err?.message || 'Login gagal' });
        }
    });
    router.post('/auth/logout', (_req, res) => {
        res.json({ success: true, message: 'Logged out successfully' });
    });
    router.get('/auth/me', async (req, res) => {
        const user = await extractAuthUser(req);
        if (!user)
            return res.status(401).json({ success: false, error: 'Unauthorized' });
        const overview = await saasManager.getTenantOverview(user.id);
        res.json({ success: true, user, overview });
    });
    // Local Kiosk License Guard & Pairing Endpoints
    router.get('/license/local', async (_req, res) => {
        const status = await saasManager.getLocalLicenseStatus();
        res.json({ success: true, ...status });
    });
    router.post('/license/activate', async (req, res) => {
        try {
            const { licenseKey, deviceName, machineFingerprint } = req.body;
            if (!licenseKey) {
                return res.status(400).json({ success: false, error: 'License Key wajib diisi.' });
            }
            const local = await saasManager.activateLocalLicense(licenseKey, deviceName, machineFingerprint);
            const status = await saasManager.getLocalLicenseStatus();
            onLicenseChanged?.(status);
            res.json({ success: true, license: local });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err?.message || 'Aktivasi lisensi gagal' });
        }
    });
    router.post('/license/verify', async (req, res) => {
        try {
            const { licenseKey, machineFingerprint } = req.body;
            const license = await saasManager.verifyRemoteLicense(licenseKey || '', machineFingerprint || '');
            res.json({ success: true, license });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err?.message || 'Verifikasi gagal' });
        }
    });
    router.post('/license/unbind', async (_req, res) => {
        await saasManager.unbindLocalLicense();
        const status = await saasManager.getLocalLicenseStatus();
        onLicenseChanged?.(status);
        res.json({ success: true });
    });
    router.post('/license/heartbeat', async (_req, res) => {
        const status = await saasManager.getLocalLicenseStatus();
        res.json({ success: true, ...status });
    });
    // Tenant Self-Service License Management
    router.get('/tenant/licenses', async (req, res) => {
        const user = await extractAuthUser(req);
        if (!user)
            return res.status(401).json({ success: false, error: 'Unauthorized' });
        const overview = await saasManager.getTenantOverview(user.id);
        res.json({ success: true, overview });
    });
    router.post('/tenant/licenses/generate', async (req, res) => {
        const user = await extractAuthUser(req);
        if (!user)
            return res.status(401).json({ success: false, error: 'Unauthorized' });
        try {
            const license = await saasManager.generateLicenseForUser(user.id);
            res.json({ success: true, license });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err?.message });
        }
    });
    // Super Admin Master Controls (Owner / Developer Only)
    router.get('/superadmin/tenants', async (req, res) => {
        const user = await extractAuthUser(req);
        if (!user || user.role !== 'SUPER_ADMIN') {
            return res.status(403).json({ success: false, error: 'Forbidden: Super Admin access required' });
        }
        const tenants = await saasManager.getAllTenantsOverview();
        res.json({ success: true, tenants, databaseDriver: saasManager.isUsingMysql() ? 'mysql' : 'local_json' });
    });
    router.post('/superadmin/tenants/:userId/subscription', async (req, res) => {
        const user = await extractAuthUser(req);
        if (!user || user.role !== 'SUPER_ADMIN') {
            return res.status(403).json({ success: false, error: 'Forbidden' });
        }
        try {
            const overview = await saasManager.updateTenantSubscription(req.params.userId, req.body);
            const status = await saasManager.getLocalLicenseStatus();
            onLicenseChanged?.(status);
            res.json({ success: true, overview });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err?.message });
        }
    });
    router.post('/superadmin/tenants/:userId/freeze', async (req, res) => {
        const user = await extractAuthUser(req);
        if (!user || user.role !== 'SUPER_ADMIN') {
            return res.status(403).json({ success: false, error: 'Forbidden' });
        }
        try {
            const overview = await saasManager.toggleFreezeSubscription(req.params.userId, !!req.body.freeze);
            const status = await saasManager.getLocalLicenseStatus();
            onLicenseChanged?.(status);
            res.json({ success: true, overview });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err?.message });
        }
    });
    router.post('/superadmin/tenants/:userId/suspend', async (req, res) => {
        const user = await extractAuthUser(req);
        if (!user || user.role !== 'SUPER_ADMIN') {
            return res.status(403).json({ success: false, error: 'Forbidden' });
        }
        try {
            const overview = await saasManager.suspendTenant(req.params.userId, !!req.body.suspend);
            const status = await saasManager.getLocalLicenseStatus();
            onLicenseChanged?.(status);
            res.json({ success: true, overview });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err?.message });
        }
    });
    router.post('/superadmin/tenants/:userId/generate-key', async (req, res) => {
        const user = await extractAuthUser(req);
        if (!user || user.role !== 'SUPER_ADMIN') {
            return res.status(403).json({ success: false, error: 'Forbidden' });
        }
        try {
            const license = await saasManager.generateLicenseForUser(req.params.userId);
            res.json({ success: true, license });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err?.message });
        }
    });
    // Cloud Sync Receiver & Storage Retention APIs
    router.post('/sync/session', async (req, res) => {
        try {
            const result = await saasManager.saveSyncedSession(req.body);
            res.json({ success: true, ...result });
        }
        catch (err) {
            res.status(400).json({ success: false, error: err?.message });
        }
    });
    router.get('/storage/health', (_req, res) => {
        const health = cloudSyncWorker.getStorageHealth();
        res.json({ success: true, health });
    });
    router.post('/storage/purge-expired', (req, res) => {
        const dryRun = !!req.body?.dryRun;
        const result = cloudSyncWorker.purgeExpiredMedia(dryRun);
        res.json({ success: true, ...result });
    });
    router.get('/sync/queue', (_req, res) => {
        res.json({ success: true, queue: cloudSyncWorker.getSyncQueue() });
    });
    return router;
}
