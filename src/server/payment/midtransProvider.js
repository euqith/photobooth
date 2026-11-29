import { SettingsManager } from '../config/settingsManager';
import qrcode from 'qrcode';
export class MidtransPaymentProvider {
    type = 'midtrans';
    getBaseUrl() {
        const settings = SettingsManager.getInstance().getSettings().payment;
        const key = (settings.midtransServerKey || process.env.MIDTRANS_SERVER_KEY || '').trim();
        // Auto-detect environment if key starts with SB- (Sandbox) or Mid- (Production)
        if (key.startsWith('SB-')) {
            return 'https://api.sandbox.midtrans.com';
        }
        if (key.startsWith('Mid-')) {
            return 'https://api.midtrans.com';
        }
        return settings.environment === 'production'
            ? 'https://api.midtrans.com'
            : 'https://api.sandbox.midtrans.com';
    }
    getAuthHeader() {
        const settings = SettingsManager.getInstance().getSettings().payment;
        const serverKey = (settings.midtransServerKey || process.env.MIDTRANS_SERVER_KEY || '').trim();
        if (!serverKey) {
            throw new Error('Midtrans Server Key belum diatur! Masukkan Server Key di tab Pembayaran & Webhook pada Admin Center.');
        }
        return 'Basic ' + Buffer.from(serverKey + ':').toString('base64');
    }
    async createQris(orderId, amount, sessionId) {
        const url = `${this.getBaseUrl()}/v2/charge`;
        const payload = {
            payment_type: 'qris',
            transaction_details: {
                order_id: orderId,
                gross_amount: Math.round(amount),
            },
            qris: {
                acquirer: 'gopay',
            },
            custom_field1: sessionId,
        };
        const res = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                Authorization: this.getAuthHeader(),
            },
            body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || (data.status_code && data.status_code !== '201')) {
            const errMsg = data.status_message ||
                (Array.isArray(data.validation_messages) ? data.validation_messages.join(', ') : '') ||
                `Midtrans API Error: ${res.status}`;
            throw new Error(errMsg);
        }
        const qrString = data.qr_string || '';
        const qrAction = data.actions?.find((a) => a.name === 'generate-qr-code') ||
            data.actions?.find((a) => a.name?.includes('qr-code')) ||
            data.actions?.[0];
        const midtransQrActionUrl = qrAction?.url ||
            (data.transaction_id ? `https://api.sandbox.midtrans.com/v2/qris/${data.transaction_id}/qr-code` : '');
        const qrImageUrl = qrString
            ? await qrcode.toDataURL(qrString, {
                margin: 2,
                width: 600,
                errorCorrectionLevel: 'M',
                color: { dark: '#000000', light: '#FFFFFF' },
            })
            : midtransQrActionUrl;
        return {
            orderId,
            sessionId,
            amount,
            qrString,
            qrImageUrl,
            qrCodeUrl: midtransQrActionUrl,
            expiresAt: Date.now() + 5 * 60 * 1000,
            status: 'PENDING',
            provider: 'midtrans',
        };
    }
    async checkStatus(orderId) {
        const url = `${this.getBaseUrl()}/v2/${orderId}/status`;
        try {
            const res = await fetch(url, {
                headers: {
                    Accept: 'application/json',
                    Authorization: this.getAuthHeader(),
                },
            });
            if (!res.ok)
                return 'PENDING';
            const data = await res.json();
            const txStatus = data.transaction_status;
            if (txStatus === 'settlement' || txStatus === 'capture') {
                return 'PAID';
            }
            if (txStatus === 'expire')
                return 'EXPIRED';
            if (txStatus === 'cancel' || txStatus === 'deny')
                return 'CANCELLED';
            return 'PENDING';
        }
        catch {
            return 'PENDING';
        }
    }
    async cancelQris(orderId) {
        const url = `${this.getBaseUrl()}/v2/${orderId}/cancel`;
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    Authorization: this.getAuthHeader(),
                },
            });
            return res.ok;
        }
        catch {
            return false;
        }
    }
}
