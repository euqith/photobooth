import { MockCameraProvider } from './mockProvider';
import { MacGphotoProvider } from './macGphotoProvider';
/**
 * CameraManager
 * Singleton managing active camera provider with:
 * 1. Single-Flight Mutex to serialize USB commands
 * 2. Thermal EVF Guard to prevent sensor overheating
 * 3. Cross-platform provider selection
 */
export class CameraManager {
    static instance;
    provider;
    isBusy = false;
    evfTimeoutTimer = null;
    EVF_MAX_IDLE_MS = 60000; // 60s thermal auto-off
    constructor() {
        const forced = process.env.CAMERA_PROVIDER;
        if (forced === 'mock') {
            this.provider = new MockCameraProvider();
        }
        else if (process.platform === 'darwin') {
            // macOS Apple Silicon dev/test
            this.provider = new MacGphotoProvider();
        }
        else {
            // Windows or default fallback
            this.provider = new MockCameraProvider();
        }
    }
    static getInstance() {
        if (!CameraManager.instance) {
            CameraManager.instance = new CameraManager();
        }
        return CameraManager.instance;
    }
    async setProvider(type) {
        if (this.provider.name !== type) {
            await this.provider.dispose().catch(() => { });
            if (type === 'mock') {
                this.provider = new MockCameraProvider();
            }
            else if (type === 'gphoto2') {
                this.provider = new MacGphotoProvider();
            }
            else {
                this.provider = new MockCameraProvider();
            }
        }
        const health = await this.provider.initialize();
        return {
            ...health,
            provider: this.provider.name,
        };
    }
    async initialize() {
        try {
            const health = await this.provider.initialize();
            return {
                ...health,
                provider: this.provider.name,
            };
        }
        catch (err) {
            console.error('Camera init error:', err);
            return {
                connected: false,
                model: `${this.provider.name} error`,
                isLiveViewActive: false,
                lastError: err?.message || String(err),
                provider: this.provider.name,
            };
        }
    }
    async startLiveView(onFrame) {
        if (this.isBusy) {
            console.warn('Camera is busy, skipping startLiveView request');
            return;
        }
        this.resetEvfTimeout();
        await this.provider.startLiveView((frame) => {
            this.resetEvfTimeout();
            onFrame(frame);
        });
    }
    async stopLiveView() {
        this.clearEvfTimeout();
        await this.provider.stopLiveView();
    }
    resetEvfTimeout() {
        this.clearEvfTimeout();
        this.evfTimeoutTimer = setTimeout(async () => {
            console.log('Thermal EVF Guard triggered: Stopping Live View due to inactivity.');
            await this.stopLiveView();
        }, this.EVF_MAX_IDLE_MS);
    }
    clearEvfTimeout() {
        if (this.evfTimeoutTimer) {
            clearTimeout(this.evfTimeoutTimer);
            this.evfTimeoutTimer = null;
        }
    }
    async capturePhoto(targetPath) {
        if (this.isBusy) {
            throw new Error('Camera is currently busy with another operation.');
        }
        this.isBusy = true;
        this.clearEvfTimeout();
        try {
            // Ensure Live View is paused/drained before sending capture command
            await this.provider.stopLiveView();
            const result = await this.provider.capturePhoto(targetPath);
            return result;
        }
        finally {
            this.isBusy = false;
        }
    }
    async getHealth() {
        const health = await this.provider.getHealth();
        return {
            ...health,
            provider: this.provider.name,
        };
    }
    async resetConnection() {
        this.isBusy = false;
        this.clearEvfTimeout();
        await this.provider.resetConnection();
    }
}
