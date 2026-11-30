# Panduan Deploy PhotoEZ (Hostinger Web Hosting + Desktop App Client)

Repository ini berisi **2 aplikasi** dalam satu codebase:
1. **Web Admin & Landing Page (Cloud Portal)** — berjalan di **Hostinger Web Hosting (Node.js Web App)** melalui `dist/cloud/server.js`.
2. **Desktop App Client (Kiosk Photobooth)** — berjalan di **PC Client** (Windows/macOS via Electron + server lokal `src/server/index.ts`).

---

## Bagian 1: Deploy Web Admin & Landing Page di Hostinger Web Hosting (Auto-Deploy Git)

### 1.1. Buat Database MySQL di Hostinger hPanel
1. Masuk ke **hPanel Hostinger** → **Databases** → **Management**.
2. Buat database MySQL baru + user database (catat **Nama Database**, **Username**, dan **Password**).
3. Buka **phpMyAdmin** untuk database tersebut → pilih tab **Import** → upload file `database/schema.sql` dari repository ini → klik **Import**.

### 1.2. Setup Aplikasi Node.js & Auto-Deploy Git di Hostinger hPanel
1. Di hPanel, buka **Websites** → **Add Website** (atau kelola website Anda) → pilih **Node.js Web App** → hubungkan ke **GitHub Repository** ini.
2. Gunakan pengaturan berikut:
   - **Node.js Version**: **20.x** (atau **22.x**)
   - **Build Command**: `npm run build` *(otomatis menjalankan `build:cloud-renderer` + `build:main`)*
   - **Start Command**: `npm start` *(otomatis menjalankan `CLOUD_MODE=true node dist/cloud/server.js`)*
   - **Auto-Deploy**: Aktifkan agar setiap `git push` ke branch `main` otomatis build & restart aplikasi.

### 1.3. Environment Variables di Hostinger hPanel
Tambahkan variabel berikut pada menu **Environment Variables** di Node.js Web App Hostinger:

```env
NODE_ENV=production
CLOUD_MODE=true
ELECTRON_SKIP_BINARY_DOWNLOAD=1
PHOTOEZ_JWT_SECRET=ganti_dengan_secret_acak_minimal_32_karakter

# Koneksi MySQL Hostinger
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=u123456789_photoez
MYSQL_PASSWORD=password_mysql_anda
MYSQL_DATABASE=u123456789_photoez_db
```

> **Penting (`ELECTRON_SKIP_BINARY_DOWNLOAD=1`)**:
> Repository ini juga memiliki dependensi `electron` untuk build aplikasi desktop. Menambahkan `ELECTRON_SKIP_BINARY_DOWNLOAD=1` di Hostinger mencegah server shared hosting mengunduh binary Electron (~100 MB) saat `npm install`, sehingga proses auto-deploy jauh lebih cepat dan tidak kehabisan RAM/timeout.
>
> **Catatan `PORT`**: Jangan hardcode `PORT` jika Hostinger menyediakannya otomatis; server sudah membaca `process.env.PORT || 4000`.
>
> **Jika build gagal karena `devDependencies` tidak terinstall**: Setel install command di Hostinger menjadi `npm install --include=dev` (atau pastikan `NODE_ENV` tidak memblokir `devDependencies` saat tahap install).

### 1.4. Verifikasi Setelah Auto-Deploy
1. Cek `https://domainanda.com/api/health`
   - Pastikan respon: `{"ok": true, "app": "PhotoEZ Cloud Portal", "database": "mysql", ...}`
2. Cek `https://domainanda.com/` → Landing Page PhotoEZ dan semua gambar tampil normal.
3. Cek `https://domainanda.com/login` dan `/register` → Portal Web Admin Super Admin & Tenant siap digunakan.

---

## Bagian 2: Build & Testing Desktop App Client (PC Client Kiosk)

### 2.1. Konfigurasi `.env` di PC Client
Salin `.env.example` menjadi `.env` di root folder proyek pada PC Client, lalu arahkan ke domain Hostinger Anda:
```env
CLOUD_API_URL=https://domainanda.com
PUBLIC_SHARE_URL=https://domainanda.com
```
- `CLOUD_API_URL`: Dipakai Kiosk PC untuk verifikasi **License Key & Device Key** serta sinkronisasi sesi/transaksi/omset ke akun Tenant di Web Admin Hostinger.
- `PUBLIC_SHARE_URL`: Dipakai untuk QR Code agar tamu bisa mengunduh foto/boomerang.

### 2.2. Menjalankan Mode Testing di PC Client
Pastikan Node.js >= 20 sudah terpasang di PC Client, lalu jalankan:
```bash
npm install
npm run build:renderer
npm run build:main
npm run start:desktop
```
Untuk mode development dengan hot-reload UI:
```bash
npm run dev
```

### 2.3. Build Installer Desktop Windows (`.exe`)
Untuk menghasilkan installer `Setup-PhotoEZ-v1.0.0-x64.exe` di folder `release/`:
```bash
npm run build:win
```
> Jalankan `npm run build:win` di PC Windows agar binary native (`sharp` & `ffmpeg-static`) sesuai dengan Windows x64. Setelah terpasang, masukkan **License Key** yang dibuat dari dashboard Tenant di Web Admin Hostinger untuk pairing perangkat.
