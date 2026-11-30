# Panduan Deploy PhotoEZ (Web Admin + Landing Page & Desktop App Client)

Repository ini berisi **2 aplikasi** dalam satu codebase:
1. **Web Admin & Landing Page (Cloud Portal)** — berjalan di hosting Node.js (`src/cloud/server.ts`) dengan database MySQL.
2. **Desktop App Client (Kiosk Photobooth)** — berjalan di PC Client (Windows/macOS via Electron + server lokal `src/server/index.ts`).

---

## Bagian 1: Deploy Web Admin & Landing Page ke Hosting (Auto-Deploy Git)

### 1.1. Persiapan Database MySQL
1. Buat database MySQL baru di hosting (misal: `photoez_saas`).
2. Import skema tabel dari file `database/schema.sql` ke database tersebut (via phpMyAdmin, Adminer, atau CLI `mysql -u user -p photoez_saas < database/schema.sql`).
   > Catatan: Aplikasi juga mendukung fallback JSON (`config/saas_db.json`) jika MySQL belum terhubung, namun untuk produksi di hosting wajib menggunakan MySQL agar data persisten saat auto-deploy.

### 1.2. Environment Variables (`.env` / Panel Hosting)
Isi variabel lingkungan berikut di panel hosting (atau file `.env` di root server):
```env
NODE_ENV=production
CLOUD_MODE=true
PORT=4000
PHOTOEZ_JWT_SECRET=isi_dengan_string_acak_minimal_32_karakter

# Koneksi MySQL (pilih salah satu: MYSQL_* atau DATABASE_URL)
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=user_db_anda
MYSQL_PASSWORD=password_db_anda
MYSQL_DATABASE=photoez_saas
```

### 1.3. Konfigurasi Build & Start (Auto-Deploy Git)
Saat mengatur Auto-Deploy dari Git (cPanel, aaPanel, Coolify, Railway, Render, atau VPS):
- **Node.js Version**: Disarankan **Node.js 20 LTS** atau **22 LTS**.
- **Install Command**:
  ```bash
  npm install --include=dev
  ```
  *(Penting: flag `--include=dev` memastikan `vite`, `typescript`, dan `tailwindcss` ikut terpasang untuk proses build walaupun `NODE_ENV=production`).*
- **Build Command**:
  ```bash
  npm run build:cloud
  ```
  *(Atau `npm run build` — keduanya menjalankan `build:cloud-renderer` + `build:main` dan menghasilkan folder `dist/cloud-renderer` dan `dist/cloud/server.js`).*
- **Start Command**:
  ```bash
  npm run start:cloud
  ```
  *(Atau menggunakan `Procfile` yang sudah tersedia: `web: npm run start:cloud`, atau PM2 di VPS via `pm2 start ecosystem.config.cjs`).*

### 1.4. Verifikasi Setelah Deploy
1. Buka `https://domainanda.com/api/health`
   - Pastikan respon JSON: `{"ok": true, "database": "mysql", ...}`
2. Buka `https://domainanda.com/` untuk memastikan **Landing Page** dan aset gambar (`/shooote-assets/...`) tampil normal.
3. Buka `https://domainanda.com/login` atau `/register` untuk masuk ke **Web Admin Portal**.

### 1.5. Catatan Auto-Deploy & Folder Persisten
- Jangan menghapus folder `public/templates/` di server jika tenant sudah mengunggah template custom, atau pastikan volume/storage persisten diarahkan ke `public/templates/` dan `output/` bila menggunakan container (Docker/Coolify/Railway).

---

## Bagian 2: Build & Testing Desktop App Client (PC Client Kiosk)

### 2.1. Konfigurasi `.env` di PC Client
Salin `.env.example` menjadi `.env` di root folder proyek pada PC Client, lalu arahkan ke domain Web Admin yang sudah online:
```env
CLOUD_API_URL=https://domainanda.com
PUBLIC_SHARE_URL=https://domainanda.com
```
- `CLOUD_API_URL`: Dipakai Kiosk PC untuk verifikasi Lisensi & Device Key serta sinkronisasi sesi/transaksi/omset ke akun Tenant di Web Admin.
- `PUBLIC_SHARE_URL`: Dipakai untuk QR Code hasil foto agar tamu dapat mengunduh foto/boomerang.

### 2.2. Menjalankan Mode Testing di PC Client
Pastikan Node.js >= 20 sudah terpasang di PC Client, lalu jalankan:
```bash
npm install
npm run build:renderer
npm run build:main
npm start
```
Untuk mode development dengan hot-reload UI:
```bash
npm run dev
```

### 2.3. Build Installer Desktop Windows (`.exe`)
Untuk menghasilkan file installer `Setup-PhotoEZ-v1.0.0-x64.exe` (folder output `release/`):
```bash
npm run build:win
```
> **Catatan Windows Build**:
> - Jalankan `npm run build:win` di PC Windows (atau environment yang mendukung NSIS target) agar binary native `sharp` dan `ffmpeg-static` sesuai arsitektur Windows x64.
> - Setelah terpasang di PC Client, buka Kiosk, masukkan **License Key** yang dibuat dari dashboard Tenant di Web Admin untuk melakukan pairing perangkat.
