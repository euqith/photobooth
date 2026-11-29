# Professional DSLR Photobooth — System Architecture & Project Plan

## 1. Executive Summary & Environment Matrix

Aplikasi **Professional DSLR Photobooth** ini dirancang sebagai **Local Desktop Web-App (Electron Kiosk + Node.js Backend)** yang menggabungkan fleksibilitas UI berbasis web modern dengan akses hardware tingkat rendah (kontrol kamera DSLR Canon via USB & pencetakan otomatis tanpa dialog / *silent printing*).

### Target Environments & Hardware Pipeline
| Stage | OS / CPU | Camera Hardware | Power / Peripherals | Primary Goal |
| :--- | :--- | :--- | :--- | :--- |
| **1. Development** | macOS (Apple Silicon M-Series) | Canon EOS 6D Mark I | Battery / AC Adapter, Local Mock/CUPS Printer | UI/UX development, DSLR tether & Live View integration, Image compositing engine |
| **2. Testing / QA** | macOS & Windows 10/11 | Canon EOS 6D Mark I | USB Tether Cable + Suppressor, Test Printer | Cross-platform HAL verification, stress-testing USB recovery & memory leak checks |
| **3. Production** | Windows 10/11 (PC AIO Touchscreen i5 Gen 6) | Canon EOS 70D | **Dummy Battery (AC-E6 / DR-E6)** + Dedicated Photo Printer (maybe DNP / HiTi / Canon / Epson)- for printer is still not confirmed | Fullscreen Kiosk Operation, High-throughput event stability (6–12 hours nonstop) |

---

## 2. Task 1: Competitor Analysis & Feature Mapping

Analisis mendalam terhadap tiga perangkat lunak photobooth standar industri (**dslrBooth**, **Darkroom Booth**, dan **Breeze Systems DSLR Remote Pro**) menjadi acuan arsitektur sistem ini.

### 2.1 Competitor Benchmark Matrix
| Capability | dslrBooth | Darkroom Booth | Breeze DSLR Remote Pro | Our Target Architecture |
| :--- | :--- | :--- | :--- | :--- |
| **UI Rendering** | Native WPF | Native Windows | Native / Custom Skins | **React + Tailwind CSS (60fps Hardware Accelerated in Electron Kiosk)** |
| **Template System** | Built-in Editor (Layering + Transparency) | Proprietary `.xbdr` templates | XML + PNG Overlay | **Auto Chroma-Key Green (`#00FF00`) Alpha Pre-processor + JSON Slot Detector** |
| **Live View Latency** | Low (~30fps EDSDK) | Low (~30fps EDSDK) | Ultra-Low (Direct EDSDK) | **< 40ms MJPEG Binary Stream over WebSocket / Custom Protocol** |
| **DSLR Reliability** | Good (Consumer-friendly) | High (Professional) | Industry Gold Standard | **Finite State Machine (FSM) Watchdog + Thermal EVF Guard + USB Auto-Reconnect** |
| **Silent Printing** | Windows Print Driver | Direct Windows Spooler / SDK | Windows Spooler | **Cross-platform Spooler CLI (`SumatraPDF` / GDI+ on Win, `lp` CUPS on macOS)** |

---

### 2.2 Standard Touchscreen Photobooth User Flow

```mermaid
stateDiagram-v2
    [*] --> AttractMode
    AttractMode: 1. Attract / Standby Screen
    AttractMode: Loops "Desain tanpa judul.mp4"\nDSLR Mirror DOWN (EVF Off / Cool Sensor)

    AttractMode --> TemplateSelection: User Taps "Touch to Start"
    TemplateSelection: 2. Template & Layout Selection
    TemplateSelection: Browse 20 Templates (2-pose, 3-pose, 4-pose)\nAuto- sets N shots based on selected template

    TemplateSelection --> LiveViewPrep: User Selects Template & Taps "Ready"
    LiveViewPrep: 3. Live View & Pose Preparation
    LiveViewPrep: Wake DSLR -> Start EVF Stream (Mirrored Horizontal)\nDisplay Pose Counter (e.g., Pose 1 of 3)

    LiveViewPrep --> CountdownCapture: Start Countdown (5..4..3..2..1)
    CountdownCapture: 4. Countdown & Burst Capture
    CountdownCapture: At T-1s: Trigger Autofocus / Lock Exposure\nAt T-0s: White Screen Flash + Shutter Release + Audio Cue\nBurst extra mini-frames for GIF/Boomerang

    CountdownCapture --> QuickReview: High-Res JPEG Downloaded via USB
    QuickReview: 5. Shot Review & Optional Retake
    QuickReview: 3-second preview of captured photo\nOptional "Retake Last Pose" button (Max 1x per pose)

    QuickReview --> LiveViewPrep: More Poses Remaining (Pose < N)
    QuickReview --> ProcessingScreen: All Poses Captured (Pose == N)

    ProcessingScreen: 6. Compositing & Loading Screen
    ProcessingScreen: Plays "Desain tanpa judul (1).mp4"\nStop DSLR EVF immediately (cool down sensor)\nSharp composites photos into Chroma-Key template + generates GIF/MP4

    ProcessingScreen --> PrintShareScreen: Render Complete (< 2.5s)
    PrintShareScreen: 7. Preview, Print & Digital Sharing
    PrintShareScreen: Auto/Manual Silent Print (4R / 2-strip cut)\nDisplay Offline/Cloud QR Code for Smartphone Download

    PrintShareScreen --> AttractMode: Done Tapped or 30s Idle Timeout
```

#### Rincian 7 Tahap User Flow:
1. **Attract / Standby Screen (`IDLE` State)**:
   - Memutar video loop penuh layar dari [`template/Desain tanpa judul.mp4`](file:///Users/euxia/Project/Node/photobooth/template/Desain%20tanpa%20judul.mp4) dengan tombol CTA interaktif ("Tap Anywhere to Start").
   - Kamera DSLR berada dalam mode *Standby* (Live View / EVF mati, cermin turun) untuk menjaga suhu sensor tetap dingin.
   - Terdapat *Hidden Operator Hotspot* (mis. tap 5x di pojok kiri atas + PIN) untuk membuka Admin Dashboard.
2. **Template Selection (`SELECT_TEMPLATE` State)**:
   - Pengguna memilih dari 20 desain template yang tersedia di folder [`template/`](file:///Users/euxia/Project/Node/photobooth/template).
   - UI mengelompokkan atau menampilkan indikator jumlah pose secara otomatis berdasarkan template:
     - **2-Pose Layout**: [`18.png`](file:///Users/euxia/Project/Node/photobooth/template/18.png)
     - **3-Pose Layout**: [`1.png`](file:///Users/euxia/Project/Node/photobooth/template/1.png), [`2.png`](file:///Users/euxia/Project/Node/photobooth/template/2.png), [`3.png`](file:///Users/euxia/Project/Node/photobooth/template/3.png), [`5.png`](file:///Users/euxia/Project/Node/photobooth/template/5.png), [`6.png`](file:///Users/euxia/Project/Node/photobooth/template/6.png), [`7.png`](file:///Users/euxia/Project/Node/photobooth/template/7.png), [`8.png`](file:///Users/euxia/Project/Node/photobooth/template/8.png), [`9.png`](file:///Users/euxia/Project/Node/photobooth/template/9.png), [`10.png`](file:///Users/euxia/Project/Node/photobooth/template/10.png), [`11.png`](file:///Users/euxia/Project/Node/photobooth/template/11.png), [`12.png`](file:///Users/euxia/Project/Node/photobooth/template/12.png), [`13.png`](file:///Users/euxia/Project/Node/photobooth/template/13.png), [`14.png`](file:///Users/euxia/Project/Node/photobooth/template/14.png), [`16.png`](file:///Users/euxia/Project/Node/photobooth/template/16.png), [`17.png`](file:///Users/euxia/Project/Node/photobooth/template/17.png)
     - **4-Pose Layout**: [`4.png`](file:///Users/euxia/Project/Node/photobooth/template/4.png), [`15.png`](file:///Users/euxia/Project/Node/photobooth/template/15.png), [`19.png`](file:///Users/euxia/Project/Node/photobooth/template/19.png), [`20.png`](file:///Users/euxia/Project/Node/photobooth/template/20.png)
3. **Live View & Countdown (`LIVEVIEW_COUNTDOWN` State)**:
   - Kamera mengaktifkan Live View (`EVF`). Stream video ditampilkan secara *horizontally mirrored* (`scaleX(-1)`) agar natural seperti cermin, dengan *framing guide* sesuai proporsi slot foto pada template yang dipilih.
   - Hitung mundur visual & suara (5-4-3-2-1). Selama 2 detik terakhir, backend menangkap *burst frame* dari Live View untuk bahan Boomerang/GIF.
4. **Photo Capture (`CAPTURING` State)**:
   - Saat angka `0`, layar menampilkan *White Screen Flash* penuh (membantu pencahayaan wajah) bersamaan dengan perintah shutter DSLR.
   - File JPEG resolusi tinggi langsung diunduh dari buffer RAM kamera ke PC via USB (tanpa wajib memenuhi SD Card) dalam waktu < 1.2 detik.
5. **Shot Review & Optional Retake (`REVIEW_SHOT` State)**:
   - Menampilkan hasil jepretan selama 3 detik. Jika fitur *Retake* diaktifkan di Admin, pengguna punya waktu 3 detik untuk menekan tombol "Ulangi Foto Ini" sebelum lanjut ke pose berikutnya.
6. **Processing & Layouting (`PROCESSING` State)**:
   - Segera setelah pose terakhir diambil, **Live View DSLR dimatikan** agar sensor kamera dingin.
   - Layar memutar animasi loading [`template/Desain tanpa judul (1).mp4`](file:///Users/euxia/Project/Node/photobooth/template/Desain%20tanpa%20judul%20(1).mp4).
   - Di latar belakang, Image Processing Engine menggabungkan foto ke semua slot kiri & kanan (duplikat 2-up strip pada kanvas `1333x1999`), menerapkan filter (Original, B&W, Vintage, Bright), serta membuat video Boomerang MP4/GIF.
7. **Print & QR Digital Sharing (`PRINT_AND_SHARE` State)**:
   - Menampilkan hasil akhir kolase foto dan preview Boomerang.
   - Mengirim perintah **Silent Print** ke Windows Print Spooler (1 lembar 4R = 2 strip foto 2x6 inci).
   - Menampilkan **QR Code** untuk unduh digital instan (mendukung mode *Local Wi-Fi Hotspot* tanpa internet maupun *Cloud Sync* saat ada internet).

---

### 2.3 Must-Have Features & Analysis of Existing `template/` Assets

#### Temuan Penting pada Aset `template/` (`1.png` – `20.png`):
Berdasarkan inspeksi teknis terhadap ke-20 file PNG di folder [`template/`](file:///Users/euxia/Project/Node/photobooth/template):
1. **Dimensi & Format**: Semua file berukuran **`1333 x 1999` piksel** (rasio aspek `2:3` / ukuran cetak kertas foto **4R / 4x6 inci pada ~333 DPI**) dengan format **2-Up Duplicate Strip** (kolom kiri dan kolom kanan identik, dirancang untuk dipotong tengah menjadi 2 strip foto `2x6 inci`).
2. **Tanpa Alpha Channel (`hasAlpha: no`) — Chroma-Key Green Slots**:
   - Seluruh 20 template adalah RGB PNG tanpa transparansi (`hasAlpha: no`), di mana area slot foto ditandai dengan warna **Chroma-Key Green** (baik hijau solid `#00FF00` seperti pada [`1.png`](file:///Users/euxia/Project/Node/photobooth/template/1.png), [`2.png`](file:///Users/euxia/Project/Node/photobooth/template/2.png), [`6.png`](file:///Users/euxia/Project/Node/photobooth/template/6.png), [`7.png`](file:///Users/euxia/Project/Node/photobooth/template/7.png) maupun hijau bertekstur watercolor pada [`10.png`](file:///Users/euxia/Project/Node/photobooth/template/10.png)–[`20.png`](file:///Users/euxia/Project/Node/photobooth/template/20.png)).
   - **Non-Rectangular & Overlapping Stickers**: Beberapa template memiliki bentuk slot non-persegi panjang (mis. bentuk bunga/cloud, kotak, dan oval dengan stiker bintang menumpuk di atas slot pada [`6.png`](file:///Users/euxia/Project/Node/photobooth/template/6.png), bentuk bingkai oval/renda pada [`12.png`](file:///Users/euxia/Project/Node/photobooth/template/12.png) & [`18.png`](file:///Users/euxia/Project/Node/photobooth/template/18.png), serta stiker pita/ceri/bintang yang menjorok ke dalam area foto pada [`4.png`](file:///Users/euxia/Project/Node/photobooth/template/4.png), [`5.png`](file:///Users/euxia/Project/Node/photobooth/template/5.png), [`9.png`](file:///Users/euxia/Project/Node/photobooth/template/9.png), [`14.png`](file:///Users/euxia/Project/Node/photobooth/template/14.png), [`15.png`](file:///Users/euxia/Project/Node/photobooth/template/15.png)).
   - **Anomali Template [`8.png`](file:///Users/euxia/Project/Node/photobooth/template/8.png)**: Pada `8.png`, terdapat kotak hijau besar di layer depan yang menutupi area tengah template. Pre-processor template kita akan mendeteksi dan memperbaiki atau menandai `8.png` di Template Manager.

#### Solusi Teknis: Automated Chroma-Key Template Pre-Processor
Agar stiker/ornamen yang menumpuk di atas frame hijau tetap berada **di depan foto** dan bentuk oval/bunga terpotong rapi:
- Sistem menyertakan **Chroma-Key Pre-Processor (`sharp` + HSV Flood/Connected-Component Scanner)** yang dijalankan saat startup/import template:
  1. Memindai piksel dengan dominansi warna hijau ($G > 150$, $G - R > 60$, $G - B > 60$) dan mengubahnya menjadi **Alpha Transparan (`alpha = 0`)** dengan *edge feathering / anti-aliasing* 1.5px agar pinggiran stiker dan bingkai oval halus tanpa *green fringe*.
  2. Melakukan *Connected-Component Labeling (Blob Detection)* pada area transparan untuk menemukan **Bounding Box `(x, y, width, height)`** setiap slot foto di kolom kiri (`L1..Ln`) dan kolom kanan (`R1..Rn`), lalu menyimpannya ke `templates.manifest.json`.
  3. Saat sesi pemotretan selesai, foto ke-$i$ di-*crop* (`cover` center-crop) sesuai ukuran slot `Li` dan `Ri`, diletakkan di **Layer Bawah**, lalu gambar template yang sudah ber-alpha transparan ditumpuk di **Layer Atas**. Hasilnya: bentuk oval, bunga, maupun stiker ceri/bintang otomatis memotong dan menutupi foto dengan sempurna!

---

### 2.4 Best Practices for DSLR State Management (Preventing Crashes in Long Events)

Pada event berdurasi 6–12 jam nonstop menggunakan **Canon EOS 6D Mark I** dan **Canon EOS 70D**, penyebab utama kamera *hang/freeze* (`Err 20`, `Err 70`, `Err 80`, atau *USB Busy lockup*) adalah panas berlebih (*thermal shutdown*) akibat Live View menyala terus-menerus dan konflik antrean perintah PTP USB.

1. **Strict EVF (Live View) Thermal Duty-Cycling**:
   - **JANGAN PERNAH** menyalakan Live View DSLR saat berada di layar Attract/Standby, Template Selection, Processing, atau Print/Share.
   - Live View hanya diaktifkan saat masuk ke `LIVEVIEW_COUNTDOWN` dan **wajib langsung dimatikan (`StopEvf`)** tepat setelah pose terakhir selesai diambil. Ini memangkas waktu nyala sensor hingga 70% dan mencegah *thermal shutdown* pada Canon 70D.
2. **Serialized Command Queue & Single-Flight Mutex**:
   - Protokol USB PTP Canon tidak *thread-safe*. Jika aplikasi meminta frame Live View (`EdsDownloadEvfImage`) pada milidetik yang sama saat mengirim `TakePicture`, kamera akan mengalami *Bus Lockup* (harus cabut baterai).
   - Solusi: Bungkus seluruh akses kamera dalam **Single-Thread Serialized Command Queue**. Sebelum `TakePicture` dipanggil, loop polling `EvfFrame` **wajib di-pause dan di-await** hingga frame terakhir selesai di-drain.
3. **Autofocus (AF) Fail-Safe & Manual Focus Lock**:
   - Pada Canon 6D / 70D, jika lensa berada di mode `AF` dan gagal mengunci fokus (mis. tamu terlalu dekat atau backdrop gelap), perintah `TakePicture` akan *stuck* (`DEVICE_BUSY`).
   - Best Practice: Gunakan **Manual Focus (`MF`)** pada lensa yang sudah dikalibrasi ke jarak sofa/backdrop photobooth dengan aperture `f/5.6 – f/8` (Depth of Field tebal), ATAU konfigurasi SDK untuk mengirim perintah `PressShutterButton(Completely_NonAF)` jika AF timeout setelah 800ms.
4. **Direct-to-PC RAM Transfer (`SaveTo.Host`)**:
   - Set properti kamera `kEdsPropID_SaveTo = kEdsSaveTo_Host` (atau `Both` jika ingin backup SD Card). Mengunduh langsung dari buffer RAM kamera ke PC lebih cepat ~40% dan mencegah kegagalan akibat SD Card penuh atau corrupt di tengah acara.
5. **Hardware & OS Power Management Hardening (Windows AIO i5 Gen 6)**:
   - Matikan **Windows USB Selective Suspend** via script provisioning PowerShell agar port USB tidak memutus koneksi Canon 70D saat idle.
   - Nonaktifkan fitur **Auto Power Off** di menu internal kamera Canon 6D & 70D (set ke `Disable`), karena Canon 70D menggunakan *Dummy Battery* AC adapter.
   - Pasang **Watchdog Auto-Recovery**: Jika command kamera timeout > 4 detik, backend otomatis melakukan soft-reset sesi USB (`EdsCloseSession` -> `USB Port Cycle` -> `EdsOpenSession`) tanpa merestart layar UI Electron.

---

## 3. Task 2: System Architecture Proposal

### 3.1 High-Level Architecture Diagram

```mermaid
flowchart TB
    subgraph Electron["Electron Desktop App (Kiosk Mode - i5 Gen 6 / macOS)"]
        subgraph Renderer["Renderer Process (React + Tailwind CSS + Vite)"]
            UI_Attract["Attract Video Loop\n(Desain tanpa judul.mp4)"]
            UI_Template["Template Selector\n(20 Layouts: 2/3/4 Poses)"]
            UI_Live["Live View Canvas (60fps)\n+ Countdown & White Flash"]
            UI_Process["Processing Video Loop\n(Desain tanpa judul (1).mp4)"]
            UI_Share["Print & QR Share Screen"]
            UI_Admin["Hidden Admin Panel\n(PIN Protected)"]
        end

        subgraph Main["Main / Backend Process (Node.js + Express + Socket.io)"]
            FSM["Session State Machine\n& Watchdog Service"]
            WS["Socket.io + Binary MJPEG\nStream Server"]
            IMG["Image Compositing Engine\n(sharp + Chroma-Key Masker + fluent-ffmpeg)"]
            QR["Local Wi-Fi Gallery &\nCloud Sync QR Server"]
            DB["Local Storage & Config\n(better-sqlite3 / JSON)"]

            subgraph HAL["Hardware Abstraction Layer (Cross-Platform)"]
                CamAdapter["ICameraProvider Interface"]
                PrintAdapter["IPrinterProvider Interface"]
            end
        end
    end

    subgraph Drivers["OS Native Drivers & Binaries"]
        MacCam["macOS Dev/Test:\ngphoto2 CLI Daemon / libgphoto2\n(kills ptpcamerad first)"]
        WinCam["Windows Test/Prod:\nCanon EDSDK v13.18 C++ Addon\n(@dimensional/napi-canon-cameras / Worker)"]
        MockCam["Mock/Webcam Provider\n(UI Dev without DSLR)"]

        MacPrint["macOS Dev:\nCUPS 'lp' CLI Spooler"]
        WinPrint["Windows Prod:\nSilent Spooler (SumatraPDF CLI /\n Native Win32 Print Ticket)"]
    end

    subgraph Hardware["Physical Hardware"]
        DSLR["Canon EOS 6D Mk I (Dev/Test)\nCanon EOS 70D + Dummy Battery (Prod)"]
        Printer["Dedicated Photo Printer\n(4R / 2-Strip Cut Mode)"]
        Guests["Guest Smartphones\n(Scan QR via Local Hotspot / Cloud)"]
    end

    Renderer <-->|"Socket.io Events &\nBinary EVF Frames"| WS
    WS <--> FSM
    FSM --> IMG
    FSM --> QR
    FSM --> DB
    FSM --> CamAdapter
    FSM --> PrintAdapter

    CamAdapter --> MacCam
    CamAdapter --> WinCam
    CamAdapter --> MockCam

    PrintAdapter --> MacPrint
    PrintAdapter --> WinPrint

    MacCam & WinCam <-->|"USB 2.0 PTP Tether"| DSLR
    MacPrint & WinPrint -->|"Silent Raw Spool"| Printer
    QR -.->|"HTTP Over Wi-Fi"| Guests
```

---

### 3.2 Cross-Platform DSLR Bridging Strategy (macOS Dev vs Windows Prod)

Salah satu tantangan terbesar dalam arsitektur DSLR Node.js lintas platform adalah:
- **Canon EDSDK resmi** memiliki performa terbaik di **Windows** (`EDSDK.dll` x64), tetapi di **macOS Apple Silicon (`arm64`)** sering mengalami kendala *driver claim conflict* dengan daemon bawaan macOS (`ptpcamerad`) dan keterbatasan dukungan kamera DSLR EOS lawas (seperti 6D Mark I yang rilis 2012) pada framework macOS arm64 terbaru.
- Sebaliknya, **`libgphoto2` / `gphoto2`** sangat stabil dan matang di **macOS (Apple Silicon via Homebrew)** untuk Canon EOS 6D Mark I, namun di **Windows** `gphoto2` membutuhkan penggantian driver USB kamera menggunakan *Zadig (`WinUSB`)* yang merusak kompatibilitas driver standar Canon Windows.

#### Solusi Arsitektur: Unified `ICameraProvider` dengan Platform-Native Drivers + Dedicated Worker Thread

Kita mengimplementasikan pola **Strategy / Adapter (`ICameraProvider`)** yang dijalankan di dalam **`worker_threads` terpisah** (agar blocking I/O USB tidak pernah membekukan UI Electron atau event loop Express):

```typescript
export interface ICameraProvider {
  initialize(): Promise<CameraInfo>;
  startLiveView(onFrame: (jpegBuffer: Buffer) => void): Promise<void>;
  stopLiveView(): Promise<void>;
  capturePhoto(targetPath: string): Promise<CaptureResult>;
  getHealthStatus(): Promise<CameraHealth>;
  resetConnection(): Promise<void>;
  dispose(): Promise<void>;
}
```

1. **Windows Provider (Testing & Production — Canon 6D Mk I & Canon 70D)**:
   - **Recommended Module**: Native Canon **EDSDK (v13.18.40+ Windows x64)** melalui N-API binding (`@dimensional/napi-canon-cameras`) atau lightweight C#/C++ EDSDK sidecar bridge.
   - **Keunggulan**: Menggunakan driver WIA/PTP resmi Canon Windows tanpa perlu modifikasi Zadig. Mendukung *Live View (`EvfOutputDevice.PC`)* pada 25–30 FPS dan *Fast RAM Capture (`SaveTo.Host`)* langsung ke memori PC.
2. **macOS Apple Silicon Provider (Development & Testing — Canon 6D Mk I)**:
   - **Recommended Module**: **`gphoto2` Persistent Shell Mode (`gphoto2 --shell`)** via `child_process.spawn` + binary stream parser (diinstal via `brew install gphoto2`).
   - **Auto-Kill macOS PTP Daemon**: Saat inisialisasi di macOS, provider otomatis menjalankan `killall -9 ptpcamerad PTPCamera 2>/dev/null` agar macOS Photos/ImageCapture melepas *exclusive USB lock* terhadap Canon 6D Mark I.
   - **Live View Streaming di macOS**: Menggunakan loop `capture-preview` di dalam persistent shell `gphoto2` atau `gphoto2 --capture-movie --stdout` yang di-pipe langsung ke MJPEG boundary parser dengan kecepatan ~20–25 FPS.
3. **Mock / Webcam Fallback Provider (Rapid UI Dev)**:
   - Mengizinkan developer menguji seluruh alur UI, hitung mundur, komposisi template, dan silent printing menggunakan webcam MacBook atau file gambar dummy saat kamera DSLR sedang tidak dicolok.

---

### 3.3 Cross-Platform Silent Printing Architecture

Untuk memenuhi kebutuhan **Silent Printing tanpa dialog OS** serta mendukung **pemotongan kertas otomatis (2x6 inch Dual-Strip Cut pada kertas 4R/4x6)**:

#### Mengapa Tidak Menggunakan `webContents.print({ silent: true })` Bawaan Electron?
Fungsi `webContents.print` milik Electron di Windows sering mengabaikan *custom paper size / printer driver properties* (seperti opsi *"2x6*2 Cut"* pada printer DNP DS-RX1HS, HiTi P525L, atau Shinko/Citizen) dan memiliki bug scaling margin DPI.

#### Solusi Arsitektur: `IPrinterProvider` Direct OS Spooler
1. **Windows (Testing & Production)**:
   - **Recommended Stack**: Bundled **`SumatraPDF.exe` CLI** (atau **`pdf-to-printer`** yang membungkusnya) dikombinasikan dengan **PowerShell PrintTicket / DevMode Profile Helper**.
   - **Cara Kerja**:
     - Hasil komposisi foto (`1333x1999` JPEG/PNG 300+ DPI) dibungkus menjadi halaman PDF ukuran presisi `4x6 inch` (`borderless, zero-margin`) menggunakan `pdf-lib` (proses in-memory < 30ms) atau dicetak langsung sebagai raw image via `SumatraPDF.exe -print-to "PRINTER_NAME" -print-settings "noscale,portrait,paper=4x6" -silent output.jpg`.
     - Untuk mengaktifkan fitur **Auto 2-Strip Cut (2x6 inch)** pada printer sublimasi (DNP / HiTi): Kita membuat dua *Printer Queue* di Windows Control Panel yang menunjuk ke port USB printer fisik yang sama—satu bernama `Photobooth_4x6_Full` dan satu lagi `Photobooth_2x6_Cut` (dengan *Printing Preferences -> 2x6 Cut* diaktifkan). Aplikasi Node.js cukup memilih nama queue `Photobooth_2x6_Cut` secara otomatis!
2. **macOS (Development & Testing)**:
   - Menggunakan perintah native CUPS **`lp -d <Printer_Name> -o media=4x6 -o fit-to-page <file.jpg>`** melalui `child_process.execFile`.
3. **Dry-Run / Virtual Printer Mode**:
   - Mode simulasi di Admin Panel yang menyimpan file siap cetak ke folder `output/print_spool/` lengkap dengan log waktu antrean untuk pengujian tanpa menghabiskan kertas foto & ribbon.

---

### 3.4 Recommended Node.js Modules & Tech Stack

| Layer | Package / Tool | Purpose & Justification |
| :--- | :--- | :--- |
| **Desktop Shell** | `electron` (v33+), `electron-builder` | Kiosk mode (`kiosk: true`, `alwaysOnTop: true`), auto-launch, Windows NSIS installer packaging |
| **Frontend UI** | `react`, `typescript`, `tailwindcss`, `framer-motion`, `zustand` | Animasi layar sentuh 60fps, state management reaktif, styling modern responsif |
| **Backend & IPC** | `express`, `socket.io`, `socket.io-client` | REST API lokal untuk download foto via QR & real-time WebSocket untuk sinkronisasi state/Live View |
| **DSLR Control (Win)** | `@dimensional/napi-canon-cameras` (Canon EDSDK) | Native C++ N-API wrapper untuk Canon EDSDK (EOS 6D Mk I & EOS 70D) di Windows x64 |
| **DSLR Control (Mac)** | `gphoto2` CLI via `execa` / `child_process` | Persistent shell wrapper untuk `gphoto2` di macOS Apple Silicon + `ptpcamerad` killer |
| **Image Compositing** | `sharp` | High-speed C++ `libvips` image engine. Memproses Chroma-Key masking, resize, filter, dan komposisi `1333x1999` dalam < 250ms (10x lebih cepat dari Canvas/Jimp pada CPU i5 Gen 6) |
| **GIF / Boomerang** | `fluent-ffmpeg` + `ffmpeg-static` | Mengubah burst frame menjadi video Boomerang `.mp4` dan `.gif` untuk diunduh tamu via QR |
| **Silent Printing** | `pdf-to-printer` (SumatraPDF) + `lp` (CUPS) | Silent printing ke Windows Print Spooler dan macOS CUPS tanpa dialog pop-up |
| **QR & Local Database** | `qrcode`, `better-sqlite3`, `chokidar` | Pembuatan QR code instan, pencatatan transaksi/sesi foto offline, dan folder watcher untuk hot-reload template |

---

## 4. Template Grid & Video Assets Integration Plan

Seluruh aset di folder [`template/`](file:///Users/euxia/Project/Node/photobooth/template) telah dipetakan ke dalam pipeline aplikasi:

### 4.1 Video Assets (`.mp4`)
1. **[`template/Desain tanpa judul.mp4`](file:///Users/euxia/Project/Node/photobooth/template/Desain%20tanpa%20judul.mp4) (~7.4 MB)**:
   - Digunakan sebagai **Attract Screen / Splash Screen Idle Loop**.
   - Diputar menggunakan tag `<video autoPlay loop muted playsInline>` dengan akselerasi hardware GPU dan overlay tombol transparan *"TOUCH TO START"*.
2. **[`template/Desain tanpa judul (1).mp4`](file:///Users/euxia/Project/Node/photobooth/template/Desain%20tanpa%20judul%20(1).mp4) (~7.4 MB)**:
   - Digunakan sebagai **Processing / Compositing Loading Screen** setelah pose terakhir selesai dipotret sementara backend `sharp` & `ffmpeg` merender cetakan foto dan Boomerang, serta saat kamera DSLR mematikan Live View untuk pendinginan sensor.

### 4.2 Photo Collage Templates (`1.png` – `20.png`)
Seluruh 20 template memiliki ukuran **`1333 x 1999` px** (2-Up Strip Layout) dan diklasifikasikan sebagai berikut:

| Template File | Theme / Title | Pose Count | Slot Shape & Layering Details |
| :--- | :--- | :---: | :--- |
| [`1.png`](file:///Users/euxia/Project/Node/photobooth/template/1.png) | Angonjiwo Cinema Ticket | **3 Poses** (x2 strips) | Rounded rectangle green slots (`#00FF00`) |
| [`2.png`](file:///Users/euxia/Project/Node/photobooth/template/2.png) | Our Memories Newspaper | **3 Poses** (x2 strips) | Sharp rectangle green slots with thin black border |
| [`3.png`](file:///Users/euxia/Project/Node/photobooth/template/3.png) | Angonjiwo Red Curtain Stage | **3 Poses** (x2 strips) | Rounded marquee light frames |
| [`4.png`](file:///Users/euxia/Project/Node/photobooth/template/4.png) | Caught on Film (Denim/Pink) | **4 Poses** (x2 strips) | Rectangular slots with **overlapping star & kaomoji stickers** |
| [`5.png`](file:///Users/euxia/Project/Node/photobooth/template/5.png) | Angonjiwo Vinyl Denim | **3 Poses** (x2 strips) | Square/rect slots with **overlapping text, vinyl, and `?!` badges** |
| [`6.png`](file:///Users/euxia/Project/Node/photobooth/template/6.png) | Scallop / Rect / Oval Collage | **3 Poses** (x2 strips) | **Mixed shapes** (1 Flower/Cloud, 1 Square, 1 Oval) + overlapping blue bursts |
| [`7.png`](file:///Users/euxia/Project/Node/photobooth/template/7.png) | Angonjiwo Classic Navy Blue | **3 Poses** (x2 strips) | Clean square green slots |
| [`8.png`](file:///Users/euxia/Project/Node/photobooth/template/8.png) | W Snap Shot Notebook | **3 Poses** (x2 strips) | *Note: Needs pre-processor layer cleanup (large center green overlay present)* |
| [`9.png`](file:///Users/euxia/Project/Node/photobooth/template/9.png) | Angonjiwo Boarding Pass (SBY-SMR) | **3 Poses** (x2 strips) | Rectangular slots with **overlapping airplane & lightning stickers** |
| [`10.png`](file:///Users/euxia/Project/Node/photobooth/template/10.png) | Happy Birthday Black & Gold | **3 Poses** (x2 strips) | Textured green rectangular slots |
| [`11.png`](file:///Users/euxia/Project/Node/photobooth/template/11.png) | Beautiful Memories Maroon | **3 Poses** (x2 strips) | Textured green square slots with quote separator |
| [`12.png`](file:///Users/euxia/Project/Node/photobooth/template/12.png) | Angonjiwo Green Mosaic Tile | **3 Poses** (x2 strips) | **Horizontal Oval slots** with drop-shadow edges |
| [`13.png`](file:///Users/euxia/Project/Node/photobooth/template/13.png) | Archive Memory Barcode | **3 Poses** (x2 strips) | Textured green slots with **overlapping white floral bursts** |
| [`14.png`](file:///Users/euxia/Project/Node/photobooth/template/14.png) | My Fav Person (Cherry & Bow) | **3 Poses** (x2 strips) | Textured green slots with **overlapping 3D ribbon, stars & cherries** |
| [`15.png`](file:///Users/euxia/Project/Node/photobooth/template/15.png) | Together Best Friend Scrapbook | **4 Poses** (x2 strips) | Textured green slots with **overlapping hot-air balloon & hand stickers** |
| [`16.png`](file:///Users/euxia/Project/Node/photobooth/template/16.png) | Photobooth / Memories To Keep | **3 Poses** (x2 strips) | Clean ticket-style rectangular slots |
| [`17.png`](file:///Users/euxia/Project/Node/photobooth/template/17.png) | Memories Postage Stamp | **3 Poses** (x2 strips) | Stamp frames with **overlapping cherry, heart & ribbon stickers** |
| [`18.png`](file:///Users/euxia/Project/Node/photobooth/template/18.png) | Together Forever Lace Frame | **2 Poses** (x2 strips) | **Vertical Oval lace frames** |
| [`19.png`](file:///Users/euxia/Project/Node/photobooth/template/19.png) | Angonjiwo Maroon Doodle | **4 Poses** (x2 strips) | Textured green slots with **overlapping white doodle strokes** |
| [`20.png`](file:///Users/euxia/Project/Node/photobooth/template/20.png) | Arrived Memories Ticket | **4 Poses** (x2 strips) | Rounded rectangular film-strip slots |

---

## 5. Agile Roadmap: Epics, User Stories, and Tasks (Synced to GitHub)

Seluruh rencana kerja dibagi ke dalam **6 Milestone / Epic**, **18 User Stories**, dan **55+ Actionable Tasks**:

### Epic 1: Project Foundation & Electron Kiosk Architecture
- **Story 1.1**: Monorepo / Electron + React + Node.js Backend Scaffolding
  - Setup Electron Forge / electron-builder dengan Vite, React, TypeScript, dan Tailwind CSS.
  - Setup embedded Express + Socket.io server di dalam Electron Main Process / background service.
  - Konfigurasi SQLite (`better-sqlite3`) dan file konfigurasi environment (`dev`, `test`, `prod`).
- **Story 1.2**: Kiosk Mode, Security & Touchscreen Hardening (Windows AIO i5 Gen 6)
  - Kunci window Electron (`kiosk: true`, `fullscreen: true`, disable pinch-to-zoom, disable context menu & swipe navigation).
  - Buat protokol custom `media://` untuk memuat video `.mp4` dan hasil foto lokal dengan aman tanpa melanggar CSP.
  - Tambahkan Global Crash Handler dan auto-restart recovery pada Main Process.

### Epic 2: Cross-Platform DSLR Hardware Abstraction Layer (HAL)
- **Story 2.1**: Core `ICameraProvider` Interface, Worker Thread & Finite State Machine (FSM)
  - Implementasi FSM (`IDLE`, `LIVEVIEW`, `COUNTDOWN`, `CAPTURING`, `PROCESSING`, `ERROR_RECOVERY`).
  - Implementasi Serialized Command Queue (Single-Flight Mutex) untuk mencegah tabrakan perintah Live View vs Shutter.
  - Implementasi Thermal Guard (otomatis mematikan Live View saat meninggalkan layar pemotretan).
- **Story 2.2**: macOS Development Driver (`gphoto2` Adapter untuk Canon EOS 6D Mark I)
  - Otomatisasi `killall -9 ptpcamerad` sebelum mengklaim USB Canon 6D Mark I di macOS Apple Silicon.
  - Implementasi persistent shell `gphoto2` untuk Live View MJPEG streaming dan high-res JPEG capture.
- **Story 2.3**: Windows Production Driver (Canon EDSDK Adapter untuk Canon EOS 6D Mk I & 70D)
  - Integrasi Canon EDSDK v13.18+ (`@dimensional/napi-canon-cameras` / native worker) untuk Windows x64.
  - Konfigurasi `kEdsPropID_SaveTo = Host`, `EvfOutputDevice = PC`, dan `NonAF` shutter fallback.
  - Implementasi USB Watchdog auto-reconnect & script penonaktifan Windows USB Selective Suspend.
- **Story 2.4**: Mock / Webcam Camera Provider
  - Sediakan simulator kamera berbasis Webcam / gambar statis untuk pengembangan UI tanpa kamera fisik.

### Epic 3: Automated Chroma-Key Template Pre-Processor & Compositing Engine
- **Story 3.1**: Chroma-Key Green (`#00FF00`) Alpha Masking & Slot Auto-Detection
  - Buat script & modul pre-processor (`sharp`) yang memindai warna hijau pada `template/1.png`–`20.png`, mengubah area hijau menjadi alpha transparan dengan *edge anti-aliasing*, dan mengekstrak koordinat bounding box tiap slot foto (`templates.manifest.json`).
  - Tangani kasus khusus template non-persegi (`6.png`, `12.png`, `18.png`), stiker bertumpuk (`4.png`, `5.png`, `9.png`, `14.png`, `15.png`, `17.png`, `19.png`), dan perbaikan layer `8.png`.
- **Story 3.2**: High-Speed Multi-Layer Photo Collage Compositor (`sharp`)
  - Implementasikan pipeline komposisi 2-layer: Layer 1 (Background + Cropped User Photos untuk strip kiri & kanan) + Layer 2 (Alpha-Masked Template Overlay).
  - Tambahkan pilihan filter warna (Original, B&W Mono, Warm Vintage, High-Key Bright) dengan waktu render total < 1.5 detik pada Intel Core i5 Gen 6.
- **Story 3.3**: Boomerang & Animated GIF Generator (`ffmpeg`)
  - Rekam burst frame selama countdown dan render menjadi file `.mp4` Boomerang (forward + reverse loop) dan `.gif` secara paralel.

### Epic 4: Touchscreen User Interface & Interactive Experience
- **Story 4.1**: Attract Screen & Video Splash Integration
  - Integrasikan [`template/Desain tanpa judul.mp4`](file:///Users/euxia/Project/Node/photobooth/template/Desain%20tanpa%20judul.mp4) sebagai layar Attract interaktif dengan animasi CTA sentuh.
- **Story 4.2**: Interactive Template Carousel & Filter Selector
  - Tampilkan katalog ke-20 template dengan filter kategori (2 Pose, 3 Pose, 4 Pose) dan preview layout secara real-time.
- **Story 4.3**: 60fps Live View Canvas, Countdown, Flash & Retake Flow
  - Render binary MJPEG stream dari WebSocket ke HTML5 `<canvas>` dengan horizontal mirror, overlay panduan frame sesuai bentuk slot template, animasi hitung mundur + audio efek, white screen flash, serta fitur *Retake Last Pose*.
- **Story 4.4**: Processing Screen (`Desain tanpa judul (1).mp4`) & Final Result Screen
  - Putar [`template/Desain tanpa judul (1).mp4`](file:///Users/euxia/Project/Node/photobooth/template/Desain%20tanpa%20judul%20(1).mp4) selama proses komposisi gambar berlangsung, lalu tampilkan layar hasil akhir dengan tombol Print, pemilihan jumlah copy, dan QR Code.

### Epic 5: Silent Printing & Offline/Cloud QR Sharing
- **Story 5.1**: Cross-Platform Silent Print Spooler (`IPrinterProvider`)
  - Implementasi silent print di Windows via `SumatraPDF` / `pdf-to-printer` dan di macOS via CUPS `lp`, lengkap dengan dukungan antrean *2x6 Dual-Strip Auto-Cut* dan *4x6 Full*.
  - Implementasi Print Queue Manager dengan retry otomatis, penghitung sisa kertas/cetakan, dan mode Dry-Run.
- **Story 5.2**: Local Wi-Fi QR Code Server & Optional Cloud Sync
  - Buat HTTP endpoint lokal (`http://<local-ip>:4000/s/<session-id>`) yang menyajikan halaman mobile-friendly berisi foto strip, foto individual, dan video Boomerang, serta pembuatan QR Code instan.
  - Tambahkan background uploader opsional (S3 / Cloudflare R2 / Google Drive / Webhook) saat koneksi internet tersedia.

### Epic 6: Operator Admin Dashboard, Telemetry & Production Deployment
- **Story 6.1**: PIN-Protected Hidden Admin Dashboard
  - Buat akses rahasia (tap 5x pojok layar + PIN) untuk mengatur kamera (shutter, ISO, aperture, fokus test), memilih printer & limit copy, mengelola template aktif, melihat galeri sesi sebelumnya (re-print), dan mengunduh laporan sesi.
- **Story 6.2**: Production Packaging & Windows i5 Gen 6 Provisioning
  - Konfigurasi `electron-builder` untuk menghasilkan installer Windows x64 dan macOS arm64.
  - Buat script PowerShell provisioning untuk PC Windows Production (mematikan USB Selective Suspend, Windows Sleep, Touch Edge Swipe, dan mengatur Auto-Start aplikasi saat boot).

---

## 6. Phase 2: Payment Gateway Integration (Commercial Self-Service Kiosk Mode)

Pada **Phase 2**, aplikasi bertransformasi menjadi **Commercial Self-Service Kiosk** (mesin photobooth mandiri berbayar). Pengguna melakukan pembayaran non-tunai mandiri dengan memindai **Dynamic QRIS** (standar pembayaran QR nasional Indonesia via GoPay, OVO, DANA, ShopeePay, BCA Mobile, Livin' Mandiri, dll.) sebelum sesi pemotretan dimulai.

---

### 6.1 Self-Service Commercial User Flow

1. **Touch to Start & Package/Template Selection**:
   - Pengguna menyentuh layar *Attract Screen* dan memilih paket/desain kolase foto (beserta jumlah cetak/copy jika bervariasi).
   - **Pre-Flight Hardware Gate**: Sebelum membuat tagihan pembayaran, backend otomatis memverifikasi status kesehatan kamera DSLR (`Connected & Ready`) dan printer. Jika kamera terputus atau kertas habis, sistem menahan transaksi agar pelanggan **tidak pernah terdebet saat alat bermasalah**.
2. **Transaction Request & Dynamic QRIS Generation**:
   - Frontend Electron meminta pembuatan transaksi (`socket.emit('payment:create', { templateId, amount })`).
   - Backend Node.js memanggil API Payment Gateway (**Midtrans Core API — GoPay/QRIS** atau **Xendit QR Codes API**) untuk men-generate string QRIS dinamis unik beserta `transactionId` / `orderId` dan waktu kedaluwarsa (5 menit).
3. **QRIS Payment Screen & 5-Minute Countdown**:
   - Layar menampilkan QR Code QRIS dinamis berukuran besar dan kontras tinggi, nominal harga (mis. `Rp 35.000`), instruksi cara bayar, dan *countdown timer* `05:00`.
   - Selama menunggu pembayaran, **DSLR tetap dalam kondisi Standby (Live View OFF, cermin turun, sensor dingin)**.
4. **Real-Time Payment Verification**:
   - Begitu pelanggan menyelesaikan pembayaran di aplikasi m-banking/e-wallet, sistem mendeteksi status `SETTLEMENT` / `PAID` secara otomatis dalam hitungan detik.
5. **Automatic Transition to DSLR Live View**:
   - Layar menampilkan animasi sukses pembayaran (*"Pembayaran Berhasil! Bersiaplah..."*) selama 1.5 detik.
   - Backend membangunkan kamera DSLR (`startLiveView`), mengangkat cermin, dan otomatis masuk ke layar **Live View & Pose Capture**.

---

### 6.2 Task 1: Architecture Solution for Payment Verification Behind Local NAT

#### Masalah Teknis Utama (NAT / No Public IP Constraint)
Mesin photobooth berjalan di atas PC Windows lokal yang terhubung ke internet melalui Wi-Fi venue, router 4G/5G MiFi, atau tethering seluler. PC lokal berada di balik **NAT (Network Address Translation) / Firewall** dan **tidak memiliki IP Publik statis**. Akibatnya, server Payment Gateway (Midtrans / Xendit) di internet **tidak dapat mengirim HTTP POST Webhook secara langsung** ke `http://localhost:4000` di mesin photobooth.

---

#### Perbandingan Mendalam: Approach A (HTTP Polling) vs Approach B (Cloud Relay)

| Kriteria Evaluasi | Approach A: Direct HTTP Polling | Approach B: Cloud Webhook Relay (Firebase / Supabase) |
| :--- | :--- | :--- |
| **Cara Kerja** | Backend Node.js lokal memanggil endpoint `GET /v2/{order_id}/status` (Midtrans) atau `GET /qr_codes/{id}` (Xendit) setiap **3 detik** selama layar QRIS aktif (maksimal 5 menit). | Payment Gateway mengirim HTTP Webhook ke Cloud Function / Firebase; aplikasi lokal membuka koneksi outbound WebSocket/监听器 ke Firebase Realtime DB (`onValue`) untuk menerima push state. |
| **Kompleksitas Infrastruktur** | **Sangat Rendah (Zero Cloud Infra)**. Hanya butuh `MIDTRANS_SERVER_KEY` di `.env` lokal. Tidak perlu mengelola akun/server cloud tambahan. | **Menengah–Tinggi**. Membutuhkan deployment Cloud Function (endpoint penerima webhook), database Firebase/Supabase, manajemen aturan keamanan (Security Rules), dan rotasi token. |
| **Latensi Deteksi Bayar** | **1.5 – 3.0 detik** rata-rata (tergantung siklus interval polling 3 detik). Sangat dapat diterima untuk pengalaman kiosk fisik. | **< 0.5 detik (Real-Time Push)**. Begitu webhook diterima cloud, event langsung ter-push ke Electron via WebSocket yang sudah terbuka. |
| **Pemakaian Bandwidth & Rate Limit** | Sangat ringan. Hanya polling saat ada user di layar QRIS: 1 request / 3 detik = maks 100 request per sesi 5 menit (jauh di bawah rate limit Midtrans/Xendit yang mengizinkan ratusan req/detik). | Sangat hemat bandwidth; koneksi WebSocket idle dan hanya mengirim payload JSON kecil (< 1 KB) saat status transaksi berubah. |
| **Titik Kegagalan (Single Point of Failure)** | Hanya bergantung pada: `Koneksi Internet Lokal <-> API Payment Gateway`. | Bergantung pada 3 pihak: `API Payment Gateway -> Cloud Function -> Firebase Realtime DB -> Koneksi Lokal`. Jika Cloud Function cold-start lambat atau webhook retry tertunda, kiosk ikut menunggu. |
| **Skalabilitas Multi-Booth (Fleet Management)** | Kurang ideal jika memiliki > 50 mesin yang ingin dipantau terpusat secara real-time di cloud. | **Sangat Ideal untuk Fleet Management** (dashboard pusat pemilik bisnis dapat melihat omzet seluruh cabang secara real-time di Firebase). |

---

#### Rekomendasi Arsitektur Terbaik: **Hybrid Verification Engine (Primary HTTP Polling + Optional Cloud Relay Hook)**

Untuk mesin photobooth komersial di lapangan, **Approach A (Intelligent HTTP Polling dengan Adaptive Interval 2.5–3 detik)** adalah fondasi wajib yang paling tangguh (*battle-tested*), yang dipadukan dengan arsitektur *pluggable* untuk **Approach B (Cloud Relay)** jika operator mengaktifkan sinkronisasi cloud:

```mermaid
sequenceDiagram
    autonumber
    actor Guest as Guest (Touchscreen & Phone)
    participant UI as Electron React UI
    participant Node as Local Node.js Backend (behind NAT)
    participant DSLR as Canon DSLR (USB)
    participant PG as Payment Gateway API (Midtrans/Xendit)
    participant Cloud as Optional Cloud Relay (Firebase RTDB)

    Guest->>UI: 1. Pilih Template & Klik "Bayar via QRIS"
    UI->>Node: 2. socket.emit('payment:create', { templateId })
    Node->>DSLR: 3. Pre-Flight Check: Verify Camera Connected & EVF is OFF
    DSLR-->>Node: Camera Ready (Standby / Cool Sensor)
    Node->>PG: 4. POST /v2/charge (payment_type: "qris", amount: 35000)
    PG-->>Node: 5. Return QRIS String / Image URL & order_id (Expires in 5m)
    Node-->>UI: 6. Broadcast state: 'AWAITING_PAYMENT' + QRIS Data

    Note over DSLR: DSLR remains in STANDBY (Mirror Down / EVF OFF)\nZero thermal heat generated while guest opens banking app

    Guest->>PG: 7. Scan QRIS & Authorize Payment on Smartphone

    par Approach A: Local Adaptive HTTP Polling (Every 2.5s)
        loop Every 2.5s while state == AWAITING_PAYMENT
            Node->>PG: GET /v2/{order_id}/status
            PG-->>Node: transaction_status: "settlement"
        end
    and Approach B: Optional Cloud Webhook Relay (Real-Time Push)
        PG->>Cloud: Webhook POST (transaction_status: "settlement")
        Cloud-->>Node: Firebase onValue() / WebSocket Push (< 500ms)
    end

    Note over Node: First confirmation wins (Idempotent Mutex Lock)\nStop Poller & Record Paid Transaction in Local SQLite/JSON

    Node->>UI: 8. Broadcast 'PAYMENT_SUCCESS'
    Node->>DSLR: 9. Wake Up Camera -> Start Live View (EVF ON)
    DSLR-->>UI: 10. Stream Live View Frames & Show "AMBIL FOTO" Button
```

#### Mengapa Strategi Ini Paling Unggul?
1. **Zero-Config Reliability (Approach A Built-In)**: Mesin photobooth langsung siap beroperasi di lokasi acara mana pun hanya dengan koneksi internet standar dan API Key Midtrans/Xendit—tanpa risiko webhook gagal masuk karena NAT/Firewall dan tanpa ketergantungan pada server perantara.
2. **Adaptive Polling & Idempotent Lock**:
   - Polling hanya berjalan selama state `AWAITING_PAYMENT` aktif (interval 2.5 detik) dan **langsung dihentikan (`clearInterval`)** begitu status menjadi `PAID`, `EXPIRED` (5 menit), atau `CANCELLED`.
   - Jika Cloud Relay (Firebase) diaktifkan, mana pun yang lebih dulu melaporkan status `PAID` (Push dari Firebase atau Poll dari HTTP) akan memicu *Idempotent Lock* sehingga sesi foto hanya dimulai tepat satu kali.
3. **3 Mode Operasi Fleksibel di Admin Dashboard**:
   - **Free / Event Mode (B2B Wedding/Corporate)**: Lewati layar pembayaran (langsung pilih template -> foto).
   - **Paid QRIS Mode — Sandbox Simulator**: Menampilkan QRIS simulasi lengkap dengan tombol *"Simulasi Bayar Sukses"* di layar untuk keperluan *testing* developer/operator tanpa memotong saldo uang asli.
   - **Paid QRIS Mode — Production (Midtrans / Xendit Live)**: Terhubung ke akun merchant produksi dengan verifikasi QRIS nyata + fitur **Kode Voucher / PIN Operator Bypass** (jika tamu membayar tunai ke penjaga booth).

---

### 6.3 Task 2: State Management & DSLR Hardware Thermal Safety Flow

#### Prinsip Utama Keamanan Hardware Selama Menunggu Pembayaran
Proses pembayaran QRIS memakan waktu rata-rata **30 detik hingga 3 menit** (tamu membuka HP, mencari sinyal, login aplikasi bank, memindai QR, memasukkan PIN). Selain itu, banyak pengguna yang hanya melihat-lihat layar harga lalu pergi tanpa membayar (hingga *timeout* 5 menit).
- **Aturan Mutlak**: Jika kamera Canon 6D / 70D menyalakan Live View selama masa tunggu pembayaran 5 menit tersebut, sensor CMOS akan mengalami **overheating parah**, menguras baterai/memanaskan regulator *dummy battery*, dan memicu error shutter di tengah acara.
- Oleh karena itu, **Live View DSLR WAJIB MATI (`EVF OFF`, Cermin Turun)** selama seluruh siklus pemilihan template dan pembayaran.

---

#### Diagram State Machine & Transisi Hardware DSLR

```mermaid
stateDiagram-v2
    [*] --> IDLE

    state "1. IDLE (Attract Screen)" as IDLE
    IDLE: UI: Video Loop AttractScreen
    IDLE: DSLR: STANDBY (Mirror DOWN, EVF OFF, Output=Off)

    state "2. SELECT_TEMPLATE (Package & Layout)" as SELECT_TEMPLATE
    SELECT_TEMPLATE: UI: Pilih Template (2/3/4 Pose) & Paket Harga
    SELECT_TEMPLATE: DSLR: STANDBY (Mirror DOWN, EVF OFF)

    state "3. AWAITING_PAYMENT (QRIS Screen)" as AWAITING_PAYMENT
    AWAITING_PAYMENT: UI: Tampilkan Dynamic QRIS + Timer 05:00
    AWAITING_PAYMENT: Backend: Start 2.5s Status Poller / Cloud Listener
    AWAITING_PAYMENT: DSLR: STRICT STANDBY (Mirror DOWN, EVF OFF - Cool Sensor)

    state "4. PAYMENT_SUCCESS (Transition)" as PAYMENT_SUCCESS
    PAYMENT_SUCCESS: UI: Animasi "Pembayaran Berhasil!" (1.5s)
    PAYMENT_SUCCESS: Backend: Stop Poller, Log Receipt
    PAYMENT_SUCCESS: DSLR: Send Wake-Up & Pre-Check USB Readiness

    state "5. LIVEVIEW_PREP & CAPTURE" as LIVEVIEW
    LIVEVIEW: UI: Live View Stream + Tombol "AMBIL FOTO" + Countdown
    LIVEVIEW: DSLR: ACTIVE (Mirror UP, EVF Streaming -> High-Res Shutter)

    state "6. PROCESSING & RESULT_SHARE" as RESULT
    RESULT: UI: Loading Video -> Cetak 4R & QR Download Foto
    RESULT: DSLR: COOLDOWN STANDBY (Force EVF OFF Immediately After Last Pose)

    IDLE --> SELECT_TEMPLATE: User Taps Start
    SELECT_TEMPLATE --> IDLE: Cancel / 60s Idle Timeout
    SELECT_TEMPLATE --> AWAITING_PAYMENT: Paid Mode Enabled -> Generate QRIS
    SELECT_TEMPLATE --> LIVEVIEW: Free Event Mode -> Skip Payment

    AWAITING_PAYMENT --> IDLE: Cancel / 5-Min QRIS Expired (Void API Call)\n[DSLR Never Woke Up = 0% Thermal Wear]
    AWAITING_PAYMENT --> PAYMENT_SUCCESS: Webhook / Poll returns SETTLEMENT (or Voucher Bypass)
    PAYMENT_SUCCESS --> LIVEVIEW: Auto Wake DSLR & Start EVF Stream
    LIVEVIEW --> RESULT: All N Poses Captured -> Drop Mirror Immediately
    RESULT --> IDLE: Done / 60s Timeout
```

---

#### Detail Logika & Protokol Transisi Hardware (`[Idle] -> [Wait QRIS] -> [Payment Success] -> [Wake Camera]`)

| Tahap State | Status Kamera DSLR (Canon 6D / 70D) | Aksi Backend (`SessionManager` & `CameraManager`) | Proteksi Kegagalan (*Fail-Safe Guard*) |
| :--- | :--- | :--- | :--- |
| **1. `IDLE` & `SELECT_TEMPLATE`** | **Mirror DOWN**, `viewfinder=0`, `output=Off`. Suhu sensor dingin. | Memastikan tidak ada proses `gphoto2` atau `EDSDK Evf` yang berjalan di latar belakang. | Jika sesi sebelumnya baru selesai, kamera sedang dalam fase *cooldown*. |
| **2. Pre-Payment Hardware Check** | **Mirror DOWN** (Standby). | Sebelum memanggil API Midtrans/Xendit, jalankan `cameraManager.getHealth()`. Pastikan USB kamera terdeteksi dan printer tidak dalam kondisi error fatal. | **Mencegah Kerugian Konsumen**: Jika kamera mati/kabel lepas, tolak pembuatan QRIS dan tampilkan peringatan *"Alat SedangPerawatan - Hubungi Operator"*. |
| **3. `AWAITING_PAYMENT` (Maks 5 Menit)** | **Mirror DOWN** (Strict Standby). **Dilarang menyalakan Live View.** | Membuat transaksi QRIS, menyalakan timer mundur 300 detik, dan menjalankan loop verifikasi pembayaran setiap 2.5 detik. | Jika waktu 5 menit habis atau user menekan *Batal*, panggil API `cancelTransaction()`, hentikan poller, dan kembali ke `IDLE`. Kamera sama sekali tidak terpakai (0% beban termal). |
| **4. `PAYMENT_SUCCESS` Trigger** | Transisi dari **Standby -> Wake Up**. | 1. Kunci status transaksi (`PAID`) dengan mutex idempoten.<br>2. Hentikan timer expire & poller.<br>3. Pancarkan event `payment:verified` ke UI. | Jika terjadi duplikasi sinyal (mis. polling dan webhook datang bersamaan), mutex memastikan kamera hanya dibangunkan **1 kali**. |
| **5. `LIVEVIEW_PREP` (Wake Camera & Start Live View)** | **Mirror UP**, `viewfinder=1`, stream MJPEG 20–30 FPS aktif. | 1. Jalankan `killMacPtpDaemons()` / `EdsOpenSession()`.<br>2. Mulai `cameraManager.startLiveView()`.<br>3. Tampilkan panduan frame & tombol **"AMBIL FOTO"**. | **Auto-Retry Wake Up**: Jika kamera tertidur (*deep sleep*) dan gagal merespons dalam 2 detik saat dibangunkan pasca-bayar, backend otomatis melakukan 1x USB soft-reset dan mencoba ulang `startLiveView()`. Jika tetap gagal, sistem mengeluarkan **Kode Voucher Re-Take Gratis** di layar agar uang pelanggan tidak hangus. |

---

### 6.4 Comprehensive Admin Control Center Architecture (Payment/Webhook Config, Template Grid Uploader & Operations)

Untuk mendukung operasional mandiri tanpa perlu menyentuh kode atau terminal (`.env` / CLI), **Operator Admin Dashboard** (diakses melalui *Hidden Hotspot* tap 5x + PIN) dirancang ulang menjadi **4 Tab Manajemen Terpadu**:

```mermaid
flowchart LR
    Admin["PIN-Protected Admin Dashboard\n(Tap 5x Corner + Operator PIN)"]

    subgraph Tab1["1. Payment Gateway & Webhook Settings"]
        P_Mode["Mode Operasi:\nFree Event vs Paid Self-Service QRIS"]
        P_Prov["Provider & Credentials:\nSandbox / Midtrans / Xendit\n(Server Key, Client Key, Merchant ID)"]
        P_Hook["Webhook & NAT Verification:\nHTTP Polling Interval (2.5s) +\nCloud Webhook Relay URL & Secret +\n1-Click API & Webhook Test"]
        P_Price["Pricing & Voucher:\nHarga Sesi (Rp), Harga Extra Print,\nGenerator Kode Voucher & Cash PIN"]
    end

    subgraph Tab2["2. Template Grid & Media Manager"]
        T_Up["Live Template Grid Uploader (.png):\nDrag & Drop 1333x1999 4R Design"]
        T_Auto["On-the-Fly Chroma-Key Engine:\nAuto Green (#00FF00) to Alpha +\nAuto Bounding-Box Slot Detector"]
        T_Preview["Visual Slot Inspector:\nPreview Detected L1..Ln & R1..Rn Slots,\nAuto Pose Count & Landscape/Portrait Ratio"]
        T_Catalog["Catalog & Video Manager:\nEnable/Disable/Delete Templates,\nUpload Custom Attract/Loading .mp4"]
    end

    subgraph Tab3["3. Transactions, Gallery & Re-Print"]
        G_Rev["Revenue Analytics:\nOmzet Hari Ini (Rp), Total Sesi Paid,\nVoucher Terpakai & Export CSV"]
        G_Hist["Session & Payment History:\nStatus (PAID/EXPIRED), Preview Foto,\nTombol Re-Print & Pop-up Ulang QR"]
    end

    subgraph Tab4["4. Hardware & Kiosk System"]
        H_Cam["DSLR Diagnostics:\nProvider (EDSDK/gphoto2/Mock),\nTest Shot, Force Mirror Down & USB Reset"]
        H_Prn["Silent Printer Spooler:\nPilih Printer Queue (2x6 Cut / 4x6),\nReset Paper Counter & Dry-Run Mode"]
        H_Sys["System & Security:\nUbah PIN Admin, Durasi Timer,\nExit Fullscreen Kiosk / Restart"]
    end

    Admin --> Tab1
    Admin --> Tab2
    Admin --> Tab3
    Admin --> Tab4
```

---

#### Rincian Fitur Halaman Admin Baru:

##### 1. Tab Payment Gateway, Webhook & Pricing Configuration
Seluruh konfigurasi pembayaran disimpan secara persisten di `config/settings.json` (dengan enkripsi lokal untuk API Secret) dan langsung berlaku secara *hot-reload* tanpa merestart aplikasi:
- **Operation Mode & Pricing**:
  - Toggle instan: **`Free Event Mode`** (untuk sewa acara pernikahan/korporat tanpa bayar per sesi) vs **`Paid Self-Service Kiosk Mode`** (wajib scan QRIS sebelum foto).
  - Pengaturan nominal: **Harga Paket Utama** (mis. `Rp 35.000`), **Harga Tambahan Cetak per Lembar** (mis. `Rp 10.000`), dan **Durasi Timeout QRIS** (default `300 detik / 5 menit`).
- **Payment Gateway Credentials (`Midtrans` / `Xendit` / `Sandbox Simulator`)**:
  - Pilihan Environment: `Sandbox (Testing)` atau `Production (Live)`.
  - Input terproteksi (Show/Hide): `Server Key / Secret Key`, `Client Key`, dan `Merchant ID`.
- **Webhook & NAT Verification Settings**:
  - Pilihan metode verifikasi:
    1. **`Adaptive HTTP Polling (Default - Tanpa Setup Cloud)`**: Mengatur interval polling (default `2500 ms`).
    2. **`Hybrid Cloud Webhook Relay + Polling Fallback`**:
       - Input **Cloud Relay URL** (mis. URL Firebase Realtime Database / Cloudflare Worker / Custom Webhook Relay) dan **Webhook Verification Token / Secret**.
       - **Webhook URL & Signature Helper**: Menampilkan URL endpoint webhook yang siap di-*copy-paste* ke dashboard Midtrans (`Payment Notification URL`) atau Xendit (`Callback URL`) beserta verifikasi tanda tangan kriptografis (`SHA-512` untuk Midtrans / `x-callback-token` untuk Xendit).
       - Tombol **"Test Koneksi API & Simulasi Webhook"**: Memvalidasi apakah `Server Key` valid dan melakukan ping uji coba ke Payment Gateway maupun Cloud Relay.
- **Voucher & Cash Bypass Manager**:
  - Membuat kode voucher sekali pakai atau kuota tertentu (mis. `VIPGUEST`, `CASH01`) sehingga operator/kasir tetap bisa melayani tamu yang membayar uang tunai di lokasi.

##### 2. Tab Template Grid Uploader & Automated Slot Inspector
Memungkinkan desainer atau operator menambahkan desain frame kolase foto baru kapan saja langsung dari layar Admin:
- **Upload Template Baru (`.png`)**:
  - Mendukung unggah file PNG berukuran `1333 x 1999` piksel (baik yang menggunakan warna **Chroma-Key Green `#00FF00`** pada kotak slot foto, maupun PNG yang sudah memiliki lubang transparan / *alpha channel*).
- **Real-Time Chroma-Key Pre-Processor & Slot Auto-Detection**:
  - Begitu file diunggah via endpoint `POST /api/admin/templates/upload`, backend langsung menjalankan pipeline `sharp` secara *on-the-fly*:
    1. Menghapus piksel hijau Chroma-Key menjadi alpha transparan dengan *edge anti-aliasing* (dilengkapi slider *Green Tolerance* jika desain menggunakan hijau bertekstur).
    2. Mendeteksi koordinat bounding box seluruh slot di strip kiri (`L1..Ln`) dan strip kanan (`R1..Rn`).
    3. Menghitung secara otomatis **Jumlah Pose** (mis. 2 Pose, 3 Pose, 4 Pose) serta **Orientasi Rasio Slot** (`Landscape`, `Portrait`, atau `Persegi`).
- **Interactive Visual Slot Inspector**:
  - Sebelum disimpan ke katalog aktif, Admin menampilkan *Live Preview* dari template yang baru diunggah lengkap dengan garis kotak deteksi slot (`Slot 1: 576x420 - Landscape`) dan simulasi contoh foto di dalamnya, sehingga operator yakin 100% posisi potongan foto dan stiker overlay sudah presisi.
- **Catalog & Video Loop Management**:
  - Mengubah nama/judul template, mengaktifkan/menonaktifkan template tertentu dari halaman depan tamu (`isActive` toggle), menghapus template lama, serta mengunggah video `.mp4` baru untuk *Attract Screen* dan *Processing Screen*.

##### 3. Tab Transaction Ledger, Session Gallery & Re-Print
- **Dashboard Pendapatan Harian**: Menampilkan kartu ringkasan Omzet Hari Ini (`Rp`), Jumlah Transaksi QRIS Sukses, Jumlah Pemakaian Voucher, dan tombol **Export CSV Laporan Keuangan**.
- **Riwayat Sesi & Cetak Ulang Instan (*Re-Print* & *Re-Share*)**:
  - Daftar seluruh sesi pemotretan beserta thumbnail hasil kolase dan status pembayaran (`PAID`, `VOUCHER`, `FREE`, `EXPIRED`).
  - Tombol **`[🖨️ Cetak Ulang / Re-Print]`** jika kertas printer sempat macet, serta tombol **`[📱 Tampilkan QR Download]`** jika tamu lupa memindai QR Code mereka setelah sesi berakhir.

---

### 6.5 Phase 2 Agile Roadmap: Epics, User Stories, and Tasks (Synced to GitHub)

Untuk mengeksekusi **Phase 2** beserta **Comprehensive Admin Control Center**, ditambahkan **3 Epic Baru (Epic 7, Epic 8, & Epic 9)** beserta **9 User Stories** ke dalam backlog project:

#### Epic 7: Dynamic QRIS Payment Gateway Engine & Hybrid Verification (NAT-Traversal)
- **Story 7.1**: Payment Gateway Abstraction Layer (`IPaymentProvider`: Midtrans, Xendit & Mock Sandbox)
  - Buat interface `IPaymentProvider` dengan metode `createQrisTransaction(orderId, amount, metadata)`, `checkTransactionStatus(orderId)`, dan `cancelTransaction(orderId)`.
  - Implementasikan **Midtrans Core API QRIS Provider** (`/v2/charge` dengan `payment_type: 'qris'`) dan **Xendit QRIS Provider**.
  - Implementasikan **Sandbox / Mock QRIS Provider** yang menghasilkan QR Code lokal instan dan menyediakan endpoint simulasi bayar (`POST /api/payment/simulate-pay`) untuk pengujian tanpa biaya.
- **Story 7.2**: Hybrid NAT-Traversal Payment Verification Engine (Adaptive HTTP Poller + Optional Cloud Relay)
  - Implementasikan **Adaptive HTTP Polling Worker** di Node.js yang mengecek status transaksi setiap 2.5 detik hanya selama state `AWAITING_PAYMENT` aktif, lengkap dengan *exponential backoff* saat koneksi internet fluktuatif.
  - Sediakan hook opsional **Cloud Webhook Relay Listener** (SSE / Firebase Realtime Database WebSocket client) yang dapat diaktifkan via Admin Panel untuk sinkronisasi instan multi-cabang.
  - Terapkan **Idempotent Payment Settlement Lock** agar konfirmasi ganda tidak pernah memicu sesi ganda.
- **Story 7.3**: Pre-Payment Hardware Health Gate & Local Transaction Ledger
  - Tambahkan *Pre-Flight Check* sebelum membuat QRIS: pastikan kamera DSLR berstatus `Connected` dan printer siap.
  - Simpan seluruh log transaksi (`orderId`, `sessionId`, `amount`, `provider`, `status`: `PENDING` | `PAID` | `EXPIRED` | `CANCELLED` | `REFUND_VOUCHER`, `paidAt`) ke penyimpanan lokal untuk audit kasir/operator.

#### Epic 8: Self-Service Payment UI & Thermal-Safe DSLR FSM Integration
- **Story 8.1**: Touchscreen QRIS Payment Screen, 5-Minute Expiry Timer & Voucher Bypass
  - Bangun komponen `PaymentQrisScreen.tsx` yang menampilkan gambar QRIS dinamis, nominal harga Rupiah, logo dukungan pembayaran (QRIS / GoPay / OVO / DANA / BCA / Mandiri), *progress bar* waktu mundur 5 menit, dan tombol Batal.
  - Tambahkan fitur input **Kode Voucher / PIN Bypass Operator** bagi tamu VIP atau pembayaran tunai di tempat.
  - Tambahkan tombol **"Simulasi Bayar Berhasil (Dev/Sandbox)"** yang hanya muncul saat mode `SANDBOX` aktif.
- **Story 8.2**: Thermal-Safe Payment-to-LiveView FSM Integration
  - Perbarui `SessionManager` FSM untuk menyisipkan state `AWAITING_PAYMENT` dan `PAYMENT_SUCCESS` di antara `SELECT_TEMPLATE` dan `LIVEVIEW_PREP`.
  - Pastikan Live View DSLR tetap **MATI (`EVF OFF`)** selama di layar `AWAITING_PAYMENT`, dan hanya menyala otomatis tepat setelah event `PAYMENT_SUCCESS` tervalidasi.
  - Implementasikan *Wake-Up Auto-Retry & Fail-Safe Voucher Generator* apabila kamera gagal bangun setelah pembayaran berhasil.
- **Story 8.3**: Commercial Admin Settings (Free vs Paid Mode, Pricing & Revenue Report)
  - Tambahkan panel kontrol mode komersial: toggle antara **Free Event Mode** vs **Paid Self-Service Kiosk Mode**, pengaturan harga per sesi, serta laporan transaksi harian.

#### Epic 9: Admin Control Center — Webhook/Payment Configurator, Live Template Grid Uploader & Session Manager
- **Story 9.1**: Admin Payment Gateway, Webhook Relay & Voucher Configuration UI
  - Bangun tab **Payment & Webhook Settings** di `AdminDashboard.tsx` untuk mengatur API Key (`Midtrans` / `Xendit` / `Sandbox`), mode verifikasi (`HTTP Polling` vs `Cloud Webhook Relay`), URL/Token Webhook Relay, interval polling, serta tombol **"Test Connection & Simulate Webhook"**.
  - Sediakan **Voucher & Cash Bypass Generator** untuk membuat dan mengelola kode voucher di tempat.
  - Simpan konfigurasi secara aman dan persisten di `config/settings.json` dengan *hot-reload* tanpa restart server.
- **Story 9.2**: Live Template Grid Uploader & Automated Chroma-Key Slot Inspector
  - Buat endpoint `POST /api/admin/templates/upload` dan UI **Template Grid Uploader** di Admin Dashboard untuk mengunggah file desain `.png` baru.
  - Jalankan *On-the-Fly Chroma-Key Green (`#00FF00`) Alpha Masking & Connected-Component Slot Detection* saat gambar diunggah, lalu tampilkan **Visual Slot Inspector** (menampilkan bounding box tiap slot, jumlah pose otomatis, dan orientasi `Landscape`/`Portrait`).
  - Tambahkan fitur aktif/nonaktifkan template, ubah judul, hapus template, serta unggah video `.mp4` custom untuk layar Attract & Processing.
- **Story 9.3**: Admin Session Gallery, Financial Ledger Export & 1-Click Re-Print / Re-QR
  - Bangun tab **Transactions & Session Gallery** di Admin Dashboard yang menampilkan riwayat sesi foto beserta status pembayarannya.
  - Sediakan tombol **1-Click Re-Print** (cetak ulang sesi sebelumnya) dan **Show QR Download** (menampilkan kembali QR Code sesi sebelumnya), serta ekspor laporan transaksi ke CSV.

---

## 7. Phase 3: Hybrid Architecture (Native Kiosk & Cloud Admin) & 3-Month Retention Policy

Pada **Phase 3**, sistem photobooth ditingkatkan menjadi **Arsitektur Hybrid (Edge Kiosk + Public Cloud Admin)**. Sistem penangkapan gambar dan pencetakan fisik tetap berjalan 100% andal di PC lokal Windows, sementara Dashboard Admin, analitik keuangan, galeri foto online, dan riwayat transaksi dimigrasikan ke **Public Cloud Web Hosting** agar dapat diakses kapan saja dari luar jaringan lokal (tanpa perlu port-forwarding atau VPN).

```mermaid
flowchart TB
    subgraph LocalKiosk["Local Edge Photobooth (Windows AIO i5 Gen 6 / Touchscreen)"]
        KioskUI["Native Electron Kiosk UI\n(Frameless, Fullscreen, Browserless)"]
        LocalBackend["Local Node.js Engine\n(DSLR Control, Printing, Compositing)"]
        LocalDB["Local SQLite / JSON Cache\n(Ledger & Media Buffer)"]
        SyncWorker["Async Background Sync Worker\n(Retry Queue + Exponential Backoff)"]
        
        KioskUI <--> LocalBackend
        LocalBackend --> LocalDB
        LocalDB --> SyncWorker
    end

    subgraph Internet["Public Internet (Encrypted HTTPS / TLS 1.3)"]
        JWTAuth["Bearer JWT / API-Key Auth"]
    end

    subgraph CloudInfrastructure["Public Cloud Infrastructure (VPS / Cloud Run / Railway / Fly.io)"]
        CloudAPI["Headless Cloud Backend API\n(Node.js / Express / Fastify)"]
        CloudDB["PostgreSQL / SQLite Cloud DB\n(Sessions, Transactions, Analytics)"]
        ObjectStorage["Cloud Object Storage (S3 / Cloud Storage / Cloudflare R2)\n(Full 4R Prints, Strips, Boomerangs, Poses)"]
        RetentionCron["3-Month Retention Worker\n(Daily Purge: age > 90 days)"]
        CloudAdminUI["Modern Revamped Admin Dashboard\n(Upcoming Web Template)"]
        
        CloudAPI <--> CloudDB
        CloudAPI <--> ObjectStorage
        RetentionCron --> CloudDB
        RetentionCron --> ObjectStorage
        CloudAdminUI <--> CloudAPI
    end

    SyncWorker -- "POST /api/v1/sync/session (Async)" --> JWTAuth --> CloudAPI
```

---

### 7.1 Native Kiosk Experience (Browserless Desktop Hardening)

Meskipun antarmuka photobooth dibangun dengan teknologi web (React, Vite, Tailwind CSS), aplikasi di sisi pengguna akhir **sama sekali tidak boleh menyerupai browser web**. Pengguna tidak boleh melihat URL, address bar, scroll bar bawaan browser, menu klik kanan, atau jalan pintas keyboard.

#### Konfigurasi Electron Main Process (`src/main/main.ts`):
```typescript
import { app, BrowserWindow, Menu, globalShortcut } from 'electron';
import path from 'path';

let mainWindow: BrowserWindow | null = null;

function createKioskWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1920,
    height: 1080,
    kiosk: true,                    // Mengunci ke mode Kiosk OS (True Fullscreen)
    fullscreen: true,               // Menutupi seluruh layar termasuk Windows Taskbar
    frame: false,                   // Menghilangkan border jendela dan tombol minimize/close
    autoHideMenuBar: true,          // Menyembunyikan menu bar bawaan Electron
    alwaysOnTop: process.env.NODE_ENV === 'production', // Prioritas layar utama
    resizable: false,
    movable: false,
    backgroundColor: '#080B11',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      devTools: process.env.NODE_ENV !== 'production', // Nonaktifkan devtools di produksi
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  // 1. Matikan Context Menu (Klik Kanan)
  win.webContents.on('context-menu', (e) => {
    e.preventDefault();
  });

  // 2. Blokir Navigasi Tidak Sah & URL Eksternal
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('http://localhost') && !url.startsWith('file://')) {
      e.preventDefault();
    }
  });

  // 3. Matikan Menu Bar Bawaan
  Menu.setApplicationMenu(null);

  // 4. Cegah Shortcut Keyboard Berbahaya (F5, F11, Ctrl+R, Ctrl+W, Ctrl+Shift+I)
  win.webContents.on('before-input-event', (event, input) => {
    const isControlOrCmd = input.control || input.meta;
    const blockedKeys = ['f5', 'f11', 'r', 'w', 'i', 'u'];
    
    if (
      (input.key.toLowerCase() === 'f5') ||
      (input.key.toLowerCase() === 'f11') ||
      (isControlOrCmd && blockedKeys.includes(input.key.toLowerCase()))
    ) {
      event.preventDefault();
    }
  });

  return win;
}
```

---

### 7.2 Cloud-Hosted Admin Dashboard & Asynchronous Background Sync

#### Alur Sinkronisasi Data (Edge Kiosk -> Cloud):
1. **Zero-Latency Capture**: Saat tamu selesai berfoto dan kolase selesai di-*render*, kiosk **tidak menunggu** upload cloud selesai untuk melanjutkan sesi berikutnya. Tamu langsung dilayani cetak fisik dan QR lokal.
2. **Asynchronous Background Worker**:
   - Event `session:completed` memicu worker latar belakang di Node.js lokal.
   - Sesi foto dimasukkan ke antrean lokal (`pending_sync_queue`).
   - File gambar (`print_4x6_2up.jpg`, `strip_left.jpg`, `strip_right.jpg`, `boomerang.mp4`) dikompresi ringan dan diunggah via HTTPS POST Multipart / Presigned S3 URL ke Cloud Backend bersama catatan transaksi keuangan.
3. **Resilience & Offline Buffer**:
   - Jika koneksi internet di lokasi acara terputus atau lambat, worker menyimpan status sesi di cache lokal SQLite/JSON.
   - Menggunakan mekanisme *Exponential Backoff Retry* (30s, 1m, 5m, 15m) hingga koneksi kembali stabil tanpa pernah kehilangan data foto maupun omzet keuangan.

---

### 7.3 Kebijakan Retensi Data Cloud (3-Month Rule)

Untuk mencegah media penyimpanan server cloud penuh membengkak (*disk exhaustion* / biaya penyimpanan tinggi), diterapkan **Kebijakan Retensi 90 Hari (3 Bulan)**:

#### Logika Eksekusi Lifecycle Worker:
1. **Jadwal Eksekusi**: Worker berjalan terjadwal setiap dini hari pukul **03:00 AM** melalui Cron job server atau Node-Schedule:
   ```typescript
   // Cron Syntax: Setiap hari pukul 03:00 pagi
   cron.schedule('0 3 * * *', async () => {
     const ninetyDaysAgo = Date.now() - (90 * 24 * 60 * 60 * 1000);
     await purgeExpiredSessions(ninetyDaysAgo);
   });
   ```
2. **Pembersihan Fisik Aset Media**:
   - Memindai database cloud untuk seluruh sesi foto dengan `createdAt < ninetyDaysAgo`.
   - Menghapus file fisik foto HD, strip kolase, dan video boomerang dari direktori penyimpanan atau S3/R2 Bucket.
3. **Perlindungan Data Finansial (Audit Compliance)**:
   - Data agregat transaksi keuangan (nominal, tanggal, status pembayaran, kode voucher) **tetap dipertahankan (soft-delete / anonymized media path)** agar laporan omzet tahunan kasir tetap 100% akurat untuk pembukuan akuntansi.

---

### 7.4 Protokol Kesiapan Template Admin UI Baru (Standby Implementation)

> [!NOTE]
> Sesuai instruksi pengguna: **Frontend kode Admin UI belum dieksekusi** karena masih dalam tahap kurasi/pencarian template web yang cocok. Namun, arsitektur backend cloud dan kontrak API telah disiapkan agar ketika template web siap, antarmuka dapat langsung dihubungkan (*plug-and-play*).

#### Kontrak API Cloud Backend yang Disiapkan:
* `GET /api/v1/sessions?page=1&limit=20&startDate=...&endDate=...` (Riwayat foto & strip)
* `GET /api/v1/sessions/:id` (Detail aset foto HD, strip kiri/kanan, boomerang)
* `GET /api/v1/analytics/summary` (Total omzet, sesi sukses, penggunaan voucher, kertas tersisa)
* `GET /api/v1/analytics/charts?period=daily` (Data grafik pendapatan & jam ramai event)
* `POST /api/v1/sync/session` (Endpoint penerima data sinkronisasi dari Edge Kiosk)
* `GET /api/v1/storage/health` (Telemetry kapasitas penyimpanan & status retensi 3 bulan)

---

### 7.5 Multi-Tenant SaaS Licensing, Device Pairing Key & Super-Admin Subscription Management

Sistem photobooth ini mendukung model bisnis **SaaS (Software-as-a-Service) & Multi-Tenant Licensing**, memungkinkan **Owner/Developer (Anda sendiri)** bertindak sebagai **Super Admin** yang memiliki kendali penuh atas hak akses, masa aktif langganan, dan aktivasi mesin photobooth milik para klien/penyewa (Tenant).

```mermaid
sequenceDiagram
    autonumber
    actor Tenant as Tenant / Vendor Photobooth
    actor SuperAdmin as Super Admin (Owner / Dev)
    participant Cloud as Cloud SaaS Portal
    participant Kiosk as Local Photobooth App (Windows PC)

    Note over Tenant,Cloud: 1. Registrasi Akun Tenant
    Tenant->>Cloud: Register (Email, Nama Bisnis, Password)
    Cloud-->>Tenant: Akun Terdaftar (Status: TRIAL / PENDING)

    Note over SuperAdmin,Cloud: 2. Kontrol Berlangganan oleh Super Admin (Owner)
    SuperAdmin->>Cloud: Akses Master Dashboard Super Admin
    SuperAdmin->>Cloud: Verifikasi Pembayaran & Set Status (ACTIVE / EXPIRED / SUSPENDED)
    SuperAdmin->>Cloud: Tentukan Paket (Misal: 1 Bulan, 1 Tahun, Kuota 2 Mesin)
    Cloud-->>Tenant: Notifikasi Akun Aktif + Generate Device License Key

    Note over Kiosk,Cloud: 3. Pairing Mesin Kiosk Lokal
    Tenant->>Kiosk: Buka Setup Awal Mesin Photobooth
    Tenant->>Kiosk: Masukkan License Key (PB-LIC-XXXX-YYYY)
    Kiosk->>Cloud: POST /api/v1/license/activate (License Key + Machine Fingerprint)
    Cloud-->>Kiosk: Token Aktivasi Valid (Status: ACTIVE, Expired: 2026-12-31)
    Kiosk->>Kiosk: Simpan License Token ke config/license.json

    Note over Kiosk,Cloud: 4. Heartbeat Rutin & Perlindungan Event Offline
    Kiosk->>Cloud: Heartbeat Cek Status Langganan (1x / 24 Jam)
    alt Langganan Masih Aktif
        Cloud-->>Kiosk: Status OK (Lanjutkan Operasional Kiosk)
    else Langganan Dihentikan / Habis oleh Super Admin
        Cloud-->>Kiosk: Status EXPIRED / SUSPENDED
        Kiosk->>Kiosk: Kunci Layar Kiosk ("Masa Langganan Berakhir. Hubungi Administrator")
    else Internet Offline di Lokasi Acara
        Kiosk->>Kiosk: Grace Period Aktif (Toleransi 72 Jam Offline agar Event Tidak Terganggu)
    end
```

#### Komponen Utama SaaS Licensing & Subscription:

1. **Autentikasi Pengguna Multi-Tenant (Login & Register)**:
   * **Tenant Portal**: Halaman registrasi dan login mandiri bagi pemilik bisnis photobooth / Event Organizer (`/login`, `/register`).
   * **Role-Based Access Control (RBAC)**:
     * `SUPER_ADMIN`: Hak akses mutlak milik Owner/Developer untuk mengelola seluruh tenant, mengatur langganan, suspend akun, dan memantau analitik global seluruh mesin.
     * `TENANT_ADMIN`: Hak akses terbatas pada akun masing-masing (melihat galeri foto sendiri, analitik omzet sendiri, dan menyalin License Key mesin milik mereka).

2. **Device Pairing & License Key (`PB-LIC-XXXX-YYYY`)**:
   * Setiap tenant yang berlangganan aktif diberikan **License Key unik** yang dapat digenerate dari dashboard cloud.
   * Pada saat mesin PC Windows lokal pertama kali dijalankan, teknisi memasukkan License Key tersebut pada dialog setup awal.
   * Mesin lokal merekam *Hardware Fingerprint* (kombinasi CPU Serial, Motherboard UUID, & MAC Address) dan mendaftarkannya ke Cloud (`POST /api/v1/license/activate`). Ini mencegah pembajakan atau 1 license key disalin ke puluhan mesin tanpa izin.

3. **Panel Kontrol Langganan & Durasi Super Admin (Owner / Developer Portal)**:
   * **Master Tenant List**: Menampilkan seluruh user/vendor yang terdaftar beserta status lisensi dan histori pembayaran.
   * **Pengaturan Durasi Fleksibel (Preset & Custom Date Picker)**:
     * **Preset Durasi**:
       * *Per-Event*: 1 Hari (24 Jam) atau 3 Hari (Weekend Wedding/Event).
       * *Mingguan*: 7 Hari.
       * *Bulanan*: 1 Bulan (30 Hari), 3 Bulan (Quarterly), 6 Bulan (Semi-Annual).
       * *Tahunan*: 1 Tahun (365 Hari).
       * *Lifetime / Permanent*: Akses permanen tanpa tanggal kedaluwarsa.
     * **Custom DateTime Picker**: Super Admin bebas memilih tanggal dan jam jatuh tempo (*Expiry Timestamp*) secara presisi sesuai perjanjian sewa.
     * **Tombol Quick-Extend (1-Klik Perpanjang)**: Opsi cepat menambah durasi: `+1 Hari`, `+7 Hari`, `+30 Hari`, `+90 Hari`, `+365 Hari` tanpa perlu mengetik ulang tanggal.
   * **Fitur Pause / Freeze Subscription (Penangguhan Masa Aktif)**:
     * Jika tenant sedang dalam periode *low-season* (misal 1 bulan tidak ada jadwal sewa booth), Super Admin dapat mengaktifkan status **`PAUSED` (Freeze)**.
     * Sisa hari masa aktif dibekukan sementara, dan dapat di-*Resume* kembali ketika tenant mulai menyewakan booth tanpa kehilangan hari yang sudah dibayarkan.
   * **Kalkulasi Sisa Waktu & Alert Kedaluwarsa**:
     * Perhitungan otomatis sisa hari/jam secara *real-time* dengan indikator visual: `🟢 Aktif (30 Hari)`, `🟡 Segera Berakhir (3 Hari)`, `🔴 Kedaluwarsa`.
     * Pengiriman notifikasi peringatan otomatis ke tenant pada H-7 dan H-1 sebelum masa langganan habis.
   * **Subscription Status Switcher**:
     * Status yang dapat diatur oleh Super Admin: `TRIAL`, `ACTIVE`, `EXPIRED`, `SUSPENDED`, `PAUSED`.
     * Kuota Mesin Aktif: Menentukan berapa unit mesin kiosk yang boleh terhubung bersamaan (misal: 1 mesin, 3 mesin, atau tak terbatas).
   * **Remote Kill-Switch**: Jika klien belum melunasi biaya sewa atau membatalkan kontrak, Super Admin dapat menekan tombol **"Suspend Tenant"** yang secara otomatis mengunci seluruh mesin kiosk milik tenant tersebut secara *real-time*.

4. **Kiosk License Guard & Offline Grace Period (Jaminan Kelancaran Acara)**:
   * Aplikasi lokal memverifikasi status lisensi ke cloud secara berkala saat internet tersedia.
   * **Offline Grace Period (Toleransi 72 Jam)**: Jika photobooth sedang berada di gedung pernikahan dengan sinyal buruk atau tanpa internet, mesin **TIDAK AKAN** tiba-tiba terkunci di tengah acara selama masa sewa masih valid saat terakhir terhubung ke server. Mesin memberikan toleransi offline hingga 72 jam sebelum mewajibkan *heartbeat ping* ulang.
   * Jika masa langganan habis atau disuspend secara definitif, kiosk menampilkan layar elegan: *"Sistem Terkunci: Masa Berlangganan Software Telah Selesai. Silakan Hubungi Administrator untuk Perpanjangan Lisensi"*.

---

## 8. Phase 4: Production Deployment & Windows Packaging (Self-Contained Installer)

Pada **Phase 4**, aplikasi dikemas menjadi **Single Standalone Installer (`.exe`) via NSIS / `electron-builder`** untuk dideploy ke PC All-In-One (AIO) Windows milik klien dengan kriteria: **Klien non-teknis tidak perlu menginstall Node.js, Python, Git, maupun mengutak-atik Environment Variables (Zero-Config Client Deployment)**.

```mermaid
flowchart LR
    Dev["Developer Source Code\n(React + Node.js + Drivers)"] --> Packager["electron-builder\n(NSIS Packaging Engine)"]
    
    subgraph BundledPayload["Self-Contained Executable Payload"]
        EmbeddedNode["Bundled Node.js & Electron Runtime"]
        NativeBinaries["Native Win32 Binaries:\n- Sharp libvips win32-x64\n- FFmpeg.exe & FFprobe.exe\n- SumatraPDF.exe (Silent Spooler)\n- EDSDK.dll & Canon PTP Driver"]
        AppAssets["Compiled Assets & Default Templates"]
    end
    
    Packager --> BundledPayload --> SingleInstaller["Setup-Photobooth-v1.0.0.exe\n(1-Click Double-Click Install for Client)"]
```

### 8.1 Strategi Packaging Mandiri (Zero-Dependency Guarantee)

1. **Embedded Node.js & Native Drivers**:
   - `electron-builder` membundel seluruh runtime V8 dan Node.js ke dalam package `.exe`. Klien tidak memerlukan instalasi runtime eksternal.
   - Pustaka native gambar (`sharp`) wajib mengikutsertakan binary `win32-x64` pre-built (`@img/sharp-win32-x64`).
   - Binary pendukung Windows diletakkan di folder `resources/bin/`:
     - `SumatraPDF.exe` (untuk silent printing tanpa dialog driver).
     - `ffmpeg.exe` (untuk encoding Boomerang MP4 & GIF).
     - `EDSDK.dll` & `EdsImage.dll` (driver Canon SDK resmi).
2. **Instalasi 1-Klik via NSIS**:
   - Pengaturan NSIS installer menghasilkan 1 file `Setup-Photobooth-v1.0.0.exe`.
   - Mengatur desktop shortcut, start menu entry, dan opsi *Auto-launch on Windows Boot* untuk operasional mesin kiosk.
3. **Cross-Compilation (Build dari macOS ke Windows)**:
   - Konfigurasi script build mendukung kompilasi dari macOS menggunakan Wine / Docker atau native GitHub Actions CI/CD pipeline yang menghasilkan rilis installer Windows secara otomatis.

---

## 9. Phase 3 & 4 Agile Roadmap: Epics, User Stories, and Tasks

Untuk mengeksekusi Phase 3 dan 4 secara terstruktur tanpa mendahului desain UI yang sedang dicari, didefinisikan **4 Epic Baru (Epic 10, Epic 11, Epic 12, & Epic 13)** beserta **8 User Stories**:

### Epic 10: Native Kiosk Hardening & Browserless Desktop Lockdown
* **Story 10.1: True Frameless Fullscreen Kiosk Mode & OS Shortcut Lockdown**
  * Konfigurasikan Electron `BrowserWindow` dengan `kiosk: true`, `fullscreen: true`, `frame: false`, dan `autoHideMenuBar: true`.
  * Blokir seluruh shortcut browser berbahaya (`F5`, `Ctrl+R`, `Ctrl+W`, `Ctrl+Shift+I`, `Alt+F4`, `F11`) dan cegah context menu klik kanan.
  * Sediakan *Hidden Operator Gesture* (tap 5x pojok kiri atas + PIN) untuk memunculkan panel maintenance darurat bagi teknisi.
* **Story 10.2: Single-Instance Lock, Hardware Acceleration & Watchdog Recovery**
  * Terapkan `app.requestSingleInstanceLock()` agar aplikasi tidak pernah terbuka ganda jika tombol start ditekan berulang kali.
  * Aktifkan flag akselerasi hardware GPU Chromium (`--enable-gpu-rasterization`, `--ignore-gpu-blocklist`) untuk menjamin transisi video 60fps tanpa lag pada prosesor i5 Gen 6.
  * Pasang watchdog listener untuk menangkap uncaught exception dan merefresh renderer tanpa menutup aplikasi utama.

### Epic 11: Cloud-Hosted Admin Gateway & Asynchronous Media/Ledger Sync
* **Story 11.1: Secure Background Cloud Sync Engine with Offline Buffer**
  * Bangun background worker di Node.js lokal yang mendengarkan event selesainya sesi pemotretan.
  * Rancang queue upload asinkron (menggunakan SQLite / JSON buffer lokal) dengan mekanisme retry bertahap (*exponential backoff*) agar upload foto dan laporan transaksi ke server cloud tidak mengganggu kelancaran pemotretan sesi berikutnya.
  * Terapkan autentikasi aman Bearer Token / API-Key pada setiap paket sinkronisasi data ke cloud.
* **Story 11.2: Decoupled Headless Cloud API Contracts for Upcoming Web Template**
  * Bangun arsitektur backend cloud mandiri yang menyediakan endpoint RESTful:
    * `GET /api/v1/sessions` (filter tanggal, paginasi, pencarian ID sesi).
    * `GET /api/v1/analytics/summary` (metrik pendapatan kotor, omzet harian, voucher terpakai).
    * `POST /api/v1/sync/session` (gateway penerima payload dari mesin kiosk lokal).
  * Siapkan format data JSON yang siap dikonsumsi langsung oleh template web admin baru ketika template tersebut ditentukan oleh pengguna.

### Epic 12: Automated Cloud Storage Retention Policy (3-Month Data Lifecycle)
* **Story 12.1: Automated 90-Day Media Purge Engine (Daily Cron Worker)**
  * Rancang background worker terjadwal (menjalankan cron setiap pukul 03:00 pagi) yang mendeteksi data media yang berusia lebih dari 90 hari.
  * Eksekusi penghapusan fisik file foto HD, strip cetak, dan video boomerang dari direktori penyimpanan server cloud.
  * Terapkan mekanisme *Soft-Delete / Ledger Preservation* agar rekapitulasi nominal pendapatan dan histori transaksi akuntansi kasir tetap utuh selamanya.
* **Story 12.2: Storage Quota Telemetry & Manual Purge Safety Utility**
  * Sediakan API telemetri kapasitas penyimpanan (`GET /api/v1/storage/health`) untuk memantau sisa ruang disk di cloud hosting.
  * Buat endpoint *Emergency Manual Purge* dengan dry-run preview sebelum penghapusan dieksekusi.

### Epic 13: Self-Contained Windows Production Packaging (`electron-builder` + NSIS)
* **Story 13.1: Standalone All-In-One NSIS Windows Installer Configuration**
  * Konfigurasikan `electron-builder` untuk target `win32-x64` dengan installer NSIS mandiri.
  * Bundel seluruh runtime Node.js, binary `sharp` win32, `ffmpeg.exe`, `SumatraPDF.exe`, dan DLL driver Canon agar klien tidak perlu melakukan instalasi manual software pendukung apapun.
  * Sertakan konfigurasi desktop icon, uninstaller bersih, dan registrasi start-menu.
* **Story 13.2: Cross-Platform Build Pipeline & Windows Auto-Start Provisioning**
  * Buat script `package.json` (`npm run build:win`, `npm run dist:win`) beserta panduan kompilasi silang (cross-compile) dari macOS atau via GitHub Actions CI/CD.
  * Konfigurasikan opsi auto-start saat Windows booting agar mesin photobooth langsung siap melayani tamu secara otomatis begitu PC AIO dinyalakan.

### Epic 14: Multi-Tenant SaaS Authentication, Device Pairing Key & Super-Admin Subscription Management
* **Story 14.1: Multi-Tenant Authentication & Role-Based Access Control (RBAC)**
  * Bangun sistem registrasi dan login tenant (`/api/v1/auth/register`, `/api/v1/auth/login`) menggunakan hash kata sandi aman (bcrypt) dan JWT Bearer token authentication.
  * Terapkan pemisahan peran (*role isolation*): `SUPER_ADMIN` (Owner/Developer dengan akses master seluruh sistem) dan `TENANT_ADMIN` (Penyewa dengan akses terbatas pada data dan kiosk miliknya sendiri).
* **Story 14.2: Device Pairing Protocol & Machine Hardware Fingerprint Binding**
  * Buat generator License Key kriptografis berformat unik (`PB-LIC-XXXX-YYYY-ZZZZ`) yang diterbitkan oleh server cloud untuk setiap tenant.
  * Sediakan antarmuka aktivasi awal di aplikasi desktop kiosk lokal untuk memasukkan License Key yang tersimpan di `config/license.json`.
  * Ikat License Key dengan *Hardware Fingerprint* (kombinasi CPU Serial, Motherboard UUID, & MAC Address) saat aktivasi pertama (`POST /api/v1/license/activate`) guna mencegah penyalinan lisensi ilegal ke perangkat tak berizin.
* **Story 14.3: Super-Admin Master Subscription Engine, Duration Presets & Freeze Module**
  * Bangun modul pengelolaan tenant khusus Super Admin (Owner/Developer) untuk melihat seluruh daftar penyewa dan mengatur durasi berlangganan secara dinamis:
    * Preset durasi: Per-Event (1–3 Hari), Mingguan (7 Hari), Bulanan (1/3/6 Bulan), Tahunan (1 Tahun), Lifetime, dan Custom DateTime Picker.
    * Tombol 1-klik perpanjang durasi (`+1 Hari`, `+7 Hari`, `+30 Hari`, `+90 Hari`, `+365 Hari`).
    * Fitur Subscription Freeze/Pause & Resume (membekukan sisa hari saat tenant sedang tidak ada event).
    * Status switcher (`ACTIVE`, `TRIAL`, `EXPIRED`, `SUSPENDED`, `PAUSED`), kuota unit mesin, perhitungan sisa hari/jam, serta remote kill-switch.
  * Implementasikan fitur *Remote Kill-Switch / Immediate Suspension* untuk mencabut izin akses mesin photobooth secara real-time apabila masa sewa tidak diperpanjang.
* **Story 14.4: Local Kiosk License Guard & 72-Hour Offline Grace Period Watchdog**
  * Bangun watchdog guard di Node.js lokal yang memvalidasi masa aktif lisensi saat startup aplikasi dan melakukan verifikasi heartbeat harian ke cloud server.
  * Terapkan protokol *72-Hour Offline Grace Period* agar jika terjadi kendala koneksi internet di lokasi acara pernikahan/event, mesin photobooth tetap dapat beroperasi normal tanpa mengganggu tamu.
  * Sediakan layar penguncian aman (*License Lock Screen*) yang otomatis muncul saat lisensi terbukti kedaluwarsa atau disuspend secara permanen oleh Super Admin.


