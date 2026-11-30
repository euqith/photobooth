# PhotoEZ Hybrid Architecture: Laravel 11+ API Contract & Electron Refactoring Strategy

## 1. RBAC & Multi-Tenant Isolation Rules (Laravel Policies / Middleware)

| Role | Scope Akses | Pembatasan Ketat |
| :--- | :--- | :--- |
| **`super_admin`** | Kelola `tenants`, status langganan (`TRIAL`, `ACTIVE`, `PAUSED`, `SUSPENDED`, `EXPIRED`), kuota `max_devices`, & moderasi `photo_histories`. | **Dilarang** mengakses `transactions` (omset tenant), `booth_settings` (credential Midtrans/Xendit tenant), atau operasional kiosk tenant. |
| **`tenant`** | Kelola seluruh `devices`, `transactions`, `photo_histories`, `booth_settings`, & akun `operator` milik `tenant_id` sendiri. | Wajib di-scope dengan Global Scope / Policy `where('tenant_id', auth()->user()->tenant_id)`. |
| **`operator`** | Melihat `photo_histories` & status perangkat di booth milik `tenant_id` terkait, serta membuka layar Kiosk / Reprint. | Tidak dapat mengubah harga sesi, credential Midtrans/Xendit, atau menghapus lisensi. |

---

## 2. REST API Contract (Laravel 11+ + Sanctum)

Base URL: `https://domainanda.com/api/v1`  
Format Header Umum:
- `Accept: application/json`
- `Authorization: Bearer <device_sanctum_token>` *(untuk semua endpoint selain `/auth/device`)*

---

### 2.1. `POST /api/v1/auth/device`
Memverifikasi `license_key` terhadap `machine_fingerprint` PC Kiosk, mengecek status langganan `tenant`, melakukan binding perangkat jika belum terikat, dan mengembalikan Bearer token Sanctum beserta konfigurasi booth terbaru.

**Request (`application/json`):**
```json
{
  "license_key": "PEZ-8A92-44C1-90F2",
  "machine_fingerprint": "win32-x64-9c8b7a6d5e4f3a2b",
  "device_name": "Booth-Studio-01",
  "app_version": "1.0.0"
}
```

**Response `200 OK`:**
```json
{
  "success": true,
  "token": "1|laravel_sanctum_plain_text_token_here",
  "device": {
    "id": 12,
    "license_key": "PEZ-8A92-44C1-90F2",
    "device_name": "Booth-Studio-01",
    "bound_at": "2026-11-30T07:30:00Z"
  },
  "tenant": {
    "id": 4,
    "uuid": "550e8400-e29b-41d4-a716-446655440000",
    "business_name": "Lumina Photobooth",
    "subscription_status": "ACTIVE",
    "subscription_expires_at": "2027-01-30T23:59:59Z"
  },
  "booth_settings": {
    "payment": {
      "mode": "paid",
      "provider": "midtrans",
      "sessionPrice": 35000,
      "midtransServerKey": "SB-Mid-server-...",
      "midtransClientKey": "SB-Mid-client-..."
    }
  }
}
```

**Error Responses:**
- `401 Unauthorized` — `license_key` tidak ditemukan atau `is_active = false`.
- `403 Forbidden` — `machine_fingerprint` berbeda dengan perangkat yang sudah terikat, atau `subscription_status` (`EXPIRED` / `SUSPENDED` / `PAUSED`).

---

### 2.2. `POST /api/v1/transactions/create`
Mengirim catatan transaksi pembayaran (QRIS `PAID`, `VOUCHER`, atau `free`) dari PC Kiosk ke ledger MySQL di Laravel. Bersifat **idempoten** berdasarkan `order_id`.

**Headers:** `Authorization: Bearer <device_sanctum_token>`

**Request (`application/json`):**
```json
{
  "order_id": "PEZ-M1K9X-0042",
  "session_uid": "sess_1796023000123",
  "amount": 35000,
  "original_amount": 50000,
  "discount_amount": 15000,
  "voucher_code": "OPENING15K",
  "provider": "midtrans",
  "status": "PAID",
  "paid_at": "2026-11-30T14:32:10+07:00",
  "gateway_payload": {
    "transaction_id": "midtrans-tx-991823",
    "payment_type": "qris"
  }
}
```

**Response `201 Created` (atau `200 OK` jika sudah ada):**
```json
{
  "success": true,
  "transaction": {
    "id": 88,
    "tenant_id": 4,
    "device_id": 12,
    "order_id": "PEZ-M1K9X-0042",
    "status": "PAID",
    "amount": 35000
  }
}
```

---

### 2.3. `POST /api/v1/photos/upload`
Mengunggah hasil foto akhir yang **sudah di-composite oleh `sharp` di PC Lokal** (file cetak 4×6, single strip untuk QR share, dan opsional boomerang MP4) ke storage Hostinger (`storage/app/public/tenants/{tenant_id}/sessions/{session_uid}/`).

**Headers:**
- `Authorization: Bearer <device_sanctum_token>`
- `Content-Type: multipart/form-data`

**Form Fields:**
| Field | Tipe | Wajib | Keterangan |
| :--- | :--- | :---: | :--- |
| `session_uid` | `string` | Ya | ID unik sesi dari Electron (`sess_...`) |
| `order_id` | `string` | Tidak | Menghubungkan `photo_histories.transaction_id` |
| `template_id` | `string` | Ya | ID template yang dipakai |
| `strip_count` | `integer` | Ya | `1` (1 Strip 4×6) atau `2` (2 Strip 2×6) |
| `pose_count` | `integer` | Ya | Jumlah jepretan/pose (1–10) |
| `color_filter` | `string` | Ya | `original`, `bw`, `vintage`, atau `bright` |
| `print_file` | `file (jpg/png)` | Ya | Hasil composite penuh 4×6 (maks. 15 MB) |
| `strip_file` | `file (jpg/png)` | Tidak | Single strip 2×6 (atau full 4×6 untuk 1-strip) |
| `boomerang_file` | `file (mp4/gif)` | Tidak | Video/GIF boomerang (maks. 25 MB) |

**Response `201 Created`:**
```json
{
  "success": true,
  "photo_history": {
    "id": 215,
    "session_uid": "sess_1796023000123",
    "strip_count": 2,
    "pose_count": 3,
    "print_url": "https://domainanda.com/storage/tenants/4/sessions/sess_1796023000123/print_4x6.jpg",
    "strip_url": "https://domainanda.com/storage/tenants/4/sessions/sess_1796023000123/strip.jpg",
    "boomerang_url": "https://domainanda.com/storage/tenants/4/sessions/sess_1796023000123/boomerang.mp4",
    "public_share_url": "https://domainanda.com/share/sess_1796023000123"
  }
}
```

---

## 3. Local Electron Refactoring Strategy

### 3.1. Prinsip Pemisahan Beban (`sharp` & `ffmpeg` Tetap di PC Lokal)
- **`TemplateInspectorService`** (`src/server/template/templateInspector.ts`) dan **`TemplateCompositor`** (`src/server/template/compositor.ts`) **wajib tetap berjalan 100% lokal di Electron**.
- Alasannya: Hostinger Shared Hosting membatasi waktu eksekusi PHP (`max_execution_time` 30–60 detik), memori worker, dan tidak mengizinkan binary native `libvips`/`sharp` atau proses background berat. Dengan compositing & boomerang rendering dilakukan lokal di PC Photobooth, Laravel hanya menerima file JPEG/MP4 final yang ringan untuk disimpan dan dibagikan via QR Code.

### 3.2. Pemetaan Refactoring Network Calls di Electron

| File Electron Saat Ini | Call Lama (Node Cloud) | Target Baru (Laravel API) |
| :--- | :--- | :--- |
| `src/server/saas/saasManager.ts` | `POST ${CLOUD_API_URL}/api/v1/license/activate` & `POST .../license/verify` | Ganti ke `POST ${CLOUD_API_URL}/api/v1/auth/device` dengan `{ license_key, machine_fingerprint, device_name, app_version }`. Simpan `token` Sanctum di `config/license.json` dan refresh saat startup/heartbeat. |
| `src/server/sessionManager.ts` | `POST ${CLOUD_API_URL}/api/v1/sync/session` | Pisah menjadi 2 tahap:<br>1. Saat pembayaran/voucher sukses → `POST ${CLOUD_API_URL}/api/v1/transactions/create` (dengan header `Bearer <token>`).<br>2. Setelah `TemplateCompositor.compositePhotos()` & `BoomerangService` selesai → `POST ${CLOUD_API_URL}/api/v1/photos/upload` (`multipart/form-data`) dan gunakan `public_share_url` dari response untuk QR Code Kiosk. |
| `src/server/index.ts` | Pull/push `settings` ke `/api/admin/settings` | Arahkan ke `GET ${CLOUD_API_URL}/api/v1/device/settings` (atau ambil dari `booth_settings` pada response `POST /api/v1/auth/device`) menggunakan `Bearer <token>` perangkat. |

### 3.3. Offline-First Queue (Resilience)
- Jika internet di lokasi acara terputus saat sesi foto berlangsung, `sessionManager.ts` tetap menyimpan foto & transaksi di disk lokal (`output/sessions/<id>/`) agar printer tetap mencetak tanpa jeda, lalu mencatat antrean retry lokal (`pending_cloud_sync.json`) untuk di-upload ulang ke `/api/v1/transactions/create` dan `/api/v1/photos/upload` begitu koneksi kembali online.
