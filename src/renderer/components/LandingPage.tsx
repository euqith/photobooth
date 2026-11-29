import React, { useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  CreditCard,
  KeyRound,
  LogIn,
  LogOut,
  Monitor,
  Printer,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Zap,
} from 'lucide-react';
import { PhotoEzLogo } from './PhotoEzLogo';
import { UserAccount } from '../../shared/types';

interface LandingPageProps {
  currentUser: Omit<UserAccount, 'passwordHash'> | null;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenAdmin: () => void;
  onOpenKiosk: () => void;
  onLogout: () => void;
}

const FAQS = [
  {
    q: 'Apakah PhotoEZ mendukung kamera Canon DSLR tanpa lag?',
    a: 'Ya! PhotoEZ menggunakan arsitektur tethering khusus (Canon EDSDK di Windows dan gphoto2 di macOS) dengan Thermal EVF Guard untuk mencegah kamera overheat saat acara berlangsung 6–12 jam nonstop.',
  },
  {
    q: 'Bagaimana sistem pembayaran QRIS dan Voucher bekerja?',
    a: 'PhotoEZ terintegrasi langsung dengan Midtrans QRIS Dinamis. Setiap sesi menghasilkan kode QR unik yang terverifikasi otomatis, lengkap dengan dukungan kode voucher diskon atau bypass kasir tunai.',
  },
  {
    q: 'Bagaimana cara kerja License Key & Device Pairing pada PC Kiosk?',
    a: 'Setelah Anda mendaftar dan langganan diaktifkan oleh Administrator, Anda mendapatkan License Key unik (PEZ-LIC-XXXX). Masukkan key tersebut 1 kali pada PC Kiosk lokal untuk mengikat perangkat.',
  },
  {
    q: 'Bagaimana jika lokasi acara wedding memiliki sinyal internet buruk / offline?',
    a: 'PhotoEZ memiliki fitur 72-Hour Offline Grace Period. Selama lisensi valid saat terakhir terhubung, mesin Kiosk tetap dapat memotret, mencetak, dan membagikan QR Wi-Fi lokal tanpa terganggu internet.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  currentUser,
  onOpenAuth,
  onOpenAdmin,
  onOpenKiosk,
  onLogout,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div
      className="min-h-screen bg-[#0D0E12] text-white selection:bg-[#22B573] selection:text-white overflow-x-hidden"
      style={{ fontFamily: "'Poppins', sans-serif" }}
    >
      {/* ================= NAVIGATION HEADER (Shooote Inspired) ================= */}
      <header className="sticky top-0 z-50 bg-[#0D0E12]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <PhotoEzLogo variant="light" size="md" showTagline />

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-gray-300">
            <a href="#about" className="hover:text-[#22B573] transition-colors">
              Tentang
            </a>
            <a href="#works" className="hover:text-[#22B573] transition-colors">
              Fitur & Karya
            </a>
            <a href="#pricing" className="hover:text-[#22B573] transition-colors">
              Paket Langganan
            </a>
            <a href="#faq" className="hover:text-[#22B573] transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <button
              onClick={onOpenKiosk}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-full border border-white/20 text-xs font-semibold text-gray-200 hover:bg-white/10 transition-all cursor-pointer"
            >
              <Monitor className="w-3.5 h-3.5 text-[#22B573]" />
              <span>Buka Kiosk</span>
            </button>

            {currentUser ? (
              <>
                <button
                  onClick={onOpenAdmin}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#22B573] hover:bg-[#15945A] text-white text-xs font-bold shadow-lg shadow-emerald-500/25 transition-all cursor-pointer"
                >
                  <span>Dashboard Admin</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={onLogout}
                  className="p-2.5 rounded-full bg-white/5 hover:bg-rose-500/20 text-gray-300 hover:text-rose-400 border border-white/10 transition-all cursor-pointer"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => onOpenAuth('login')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold text-white hover:text-[#22B573] transition-colors cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Masuk</span>
                </button>
                <button
                  onClick={() => onOpenAuth('register')}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#22B573] hover:bg-[#15945A] text-white text-xs font-bold shadow-lg shadow-emerald-500/25 transition-all cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Daftar</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ================= HERO STATIC SECTION (Shooote Inspired) ================= */}
      <section className="relative pt-14 pb-24 lg:pt-20 lg:pb-32 overflow-hidden">
        {/* Subtle decorative lines inspired by Shooote hero */}
        <div className="absolute inset-0 pointer-events-none opacity-15">
          <div className="absolute top-12 left-10 w-64 h-px bg-gradient-to-r from-[#22B573] to-transparent" />
          <div className="absolute bottom-24 right-10 w-96 h-px bg-gradient-to-l from-[#22B573] to-transparent" />
          <div className="absolute -top-32 -right-32 w-[500px] h-[500px] rounded-full bg-[#22B573]/20 blur-[140px]" />
        </div>

        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-[#22B573] text-xs font-semibold tracking-wide">
              <Sparkles className="w-3.5 h-3.5" />
              <span>PhotoEZ v2.0 — Next-Gen Photobooth SaaS</span>
            </div>

            <h1
              className="text-6xl sm:text-7xl lg:text-[96px] leading-[0.92] tracking-tight uppercase text-white"
              style={{ fontFamily: "'Bebas Neue', sans-serif" }}
            >
              Shoot. Print.{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#22B573] to-teal-300">
                Monetize.
              </span>
            </h1>

            <p
              className="text-xl sm:text-2xl text-gray-300 leading-relaxed max-w-2xl italic"
              style={{ fontFamily: "'Newsreader', serif" }}
            >
              Platform software DSLR photobooth profesional dengan sistem pembayaran QRIS otomatis,
              cetak strip 4R instan, dan kendali lisensi SaaS multi-mesin.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-3">
              {currentUser ? (
                <button
                  onClick={onOpenAdmin}
                  className="px-7 py-4 rounded-full bg-[#22B573] hover:bg-[#15945A] text-white font-bold text-sm flex items-center gap-2.5 shadow-xl shadow-emerald-500/25 transition-all cursor-pointer active:scale-95"
                >
                  <span>Buka Dashboard Admin</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={() => onOpenAuth('register')}
                  className="px-7 py-4 rounded-full bg-[#22B573] hover:bg-[#15945A] text-white font-bold text-sm flex items-center gap-2.5 shadow-xl shadow-emerald-500/25 transition-all cursor-pointer active:scale-95"
                >
                  <span>Mulai Uji Coba Gratis</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}

              <button
                onClick={onOpenKiosk}
                className="px-7 py-4 rounded-full bg-white/5 hover:bg-white/10 border border-white/15 text-white font-semibold text-sm flex items-center gap-2.5 transition-all cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[#22B573]" />
                <span>Jalankan Layar Kiosk</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-6 pt-8 border-t border-white/10 max-w-lg">
              <div>
                <div className="text-3xl font-bold text-white" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
                  &lt; 40ms
                </div>
                <div className="text-xs text-gray-400">Live View Latency</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-[#22B573]" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
                  72 JAM
                </div>
                <div className="text-xs text-gray-400">Offline Grace Mode</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-white" style={{ fontFamily: "'Bebas Neue', sans-serif" }}>
                  2-STRIP
                </div>
                <div className="text-xs text-gray-400">Auto-Cut 4R Print</div>
              </div>
            </div>
          </div>

          {/* Right Hero Visual Collage */}
          <div className="lg:col-span-5 relative">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-4 mt-8">
                <div className="rounded-2xl overflow-hidden border border-white/15 bg-[#161820] p-2 shadow-2xl transform -rotate-2 hover:rotate-0 transition-transform duration-500">
                  <img
                    src="/template/1.png"
                    alt="Template Photobooth 1"
                    className="w-full h-64 object-cover rounded-xl"
                  />
                </div>
                <div className="rounded-2xl bg-[#161820] border border-white/10 p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#22B573]/20 text-[#22B573] flex items-center justify-center shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">Midtrans QRIS</div>
                    <div className="text-[11px] text-gray-400">Verifikasi Otomatis</div>
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#161820] border border-white/10 p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">Device Pairing Key</div>
                    <div className="text-[11px] text-gray-400">Hardware Bound</div>
                  </div>
                </div>
                <div className="rounded-2xl overflow-hidden border border-white/15 bg-[#161820] p-2 shadow-2xl transform rotate-2 hover:rotate-0 transition-transform duration-500">
                  <img
                    src="/template/4.png"
                    alt="Template Photobooth 4"
                    className="w-full h-72 object-cover rounded-xl"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= ABOUT EDITORIAL SECTION (Shooote Inspired) ================= */}
      <section id="about" className="py-20 bg-[#12141B] border-y border-white/5">
        <div className="max-w-5xl mx-auto px-6 text-center space-y-6">
          <span className="text-xs uppercase tracking-[0.25em] text-[#22B573] font-bold">
            Mengapa PhotoEZ
          </span>
          <h2
            className="text-3xl sm:text-5xl font-normal text-white leading-snug"
            style={{ fontFamily: "'Newsreader', serif" }}
          >
            Kami membantu pemilik usaha photobooth mengabadikan momen berharga — dengan kendali penuh
            atas <span className="italic text-[#22B573]">kamera DSLR, transaksi QRIS, cetak kilat</span>, dan
            manajemen penyewaan mesin dalam satu ekosistem.
          </h2>
        </div>
      </section>

      {/* ================= PORTFOLIO & FEATURES GRID (Shooote Inspired) ================= */}
      <section id="works" className="py-24 max-w-7xl mx-auto px-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12 gap-4">
          <div>
            <span className="text-xs uppercase tracking-[0.2em] text-[#22B573] font-bold">
              Kapabilitas Sistem
            </span>
            <h2
              className="text-5xl sm:text-6xl text-white mt-2"
              style={{ fontFamily: "'Bebas Neue', sans-serif" }}
            >
              Works &amp; Architecture <span className="text-[#22B573]">(4)</span>
            </h2>
          </div>
          <p className="text-sm text-gray-400 max-w-md">
            Dirancang khusus untuk PC Windows Touchscreen &amp; macOS dengan performa tinggi untuk event non-stop.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Card 1 (4 cols) */}
          <div className="md:col-span-5 group rounded-3xl bg-[#161820] border border-white/10 overflow-hidden hover:border-[#22B573]/50 transition-all">
            <div className="h-64 overflow-hidden relative bg-black">
              <img
                src="/template/12.png"
                alt="Chroma-Key Engine"
                className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-700"
              />
              <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-black/70 backdrop-blur text-xs font-semibold text-[#22B573] border border-[#22B573]/30">
                Template Engine
              </span>
            </div>
            <div className="p-6">
              <h3 className="text-xl font-bold text-white">Auto Chroma-Key &amp; Dual-Strip</h3>
              <p className="text-sm text-gray-400 mt-2">
                Deteksi slot hijau otomatis, dukung stiker menumpuk di depan foto, serta opsi cetak strip kiri/kanan.
              </p>
            </div>
          </div>

          {/* Card 2 (7 cols) */}
          <div className="md:col-span-7 group rounded-3xl bg-[#161820] border border-white/10 overflow-hidden hover:border-[#22B573]/50 transition-all">
            <div className="h-64 bg-gradient-to-br from-[#173a67] to-[#1d5b78] p-8 flex items-center justify-between relative overflow-hidden">
              <div className="max-w-sm z-10">
                <span className="px-3 py-1 rounded-full bg-white/15 text-white text-xs font-semibold">
                  Monetisasi Otomatis
                </span>
                <h3 className="text-2xl font-bold text-white mt-4">Midtrans QRIS &amp; Voucher</h3>
                <p className="text-sm text-blue-100 mt-2">
                  Terima pembayaran GoPay, OVO, DANA, ShopeePay, BCA, Mandiri, dan BNI secara instan tanpa kasir.
                </p>
              </div>
              <CreditCard className="w-32 h-32 text-white/15 shrink-0" />
            </div>
            <div className="p-6 flex items-center justify-between">
              <span className="text-xs text-gray-400">Verifikasi Polling + Webhook Real-Time</span>
              <span className="text-xs font-bold text-[#22B573]">Ready for Production</span>
            </div>
          </div>

          {/* Card 3 (7 cols) */}
          <div className="md:col-span-7 group rounded-3xl bg-[#161820] border border-white/10 p-8 flex flex-col justify-between hover:border-[#22B573]/50 transition-all">
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-2xl bg-[#22B573]/15 text-[#22B573] flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <span className="px-3 py-1 rounded-full bg-white/5 text-xs font-semibold text-gray-300">
                Multi-Tenant SaaS
              </span>
            </div>
            <div className="mt-8">
              <h3 className="text-2xl font-bold text-white">Device Pairing Key &amp; Remote Kill-Switch</h3>
              <p className="text-sm text-gray-400 mt-2 leading-relaxed">
                Owner/Developer dapat memantau seluruh penyewa (Tenant), mengatur durasi berlangganan (1 hari hingga
                Lifetime), membekukan (Freeze) masa aktif saat low-season, dan mengunci mesin secara jarak jauh.
              </p>
            </div>
          </div>

          {/* Card 4 (5 cols) */}
          <div className="md:col-span-5 group rounded-3xl bg-[#161820] border border-white/10 p-8 flex flex-col justify-between hover:border-[#22B573]/50 transition-all">
            <div className="flex items-start justify-between">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/15 text-blue-400 flex items-center justify-center">
                <Printer className="w-6 h-6" />
              </div>
              <span className="px-3 py-1 rounded-full bg-white/5 text-xs font-semibold text-gray-300">
                Silent Spooler
              </span>
            </div>
            <div className="mt-8">
              <h3 className="text-2xl font-bold text-white">Cetak 4R &amp; Boomerang QR</h3>
              <p className="text-sm text-gray-400 mt-2 leading-relaxed">
                Cetak langsung tanpa dialog pop-up OS dan hasilkan video Boomerang MP4/GIF yang dapat diunduh tamu via QR.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ================= PRICING / SUBSCRIPTION PLANS ================= */}
      <section id="pricing" className="py-24 bg-[#12141B] border-t border-white/5">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs uppercase tracking-[0.2em] text-[#22B573] font-bold">
              Paket Berlangganan
            </span>
            <h2
              className="text-5xl sm:text-6xl text-white mt-2"
              style={{ fontFamily: "'Bebas Neue', sans-serif" }}
            >
              Fleksibel Untuk Setiap Skala Bisnis
            </h2>
            <p className="text-sm text-gray-400 mt-3">
              Daftar akun sekarang untuk mendapatkan masa uji coba gratis, lalu hubungi Owner untuk aktivasi lisensi.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Plan 1 */}
            <div className="rounded-3xl bg-[#161820] border border-white/10 p-8 flex flex-col justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Per-Event Pass</span>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-4xl font-black text-white">Rp 150rb</span>
                  <span className="text-xs text-gray-400">/ 3 hari</span>
                </div>
                <p className="text-xs text-gray-400 mt-2">Cocok untuk acara wedding atau event akhir pekan.</p>
                <ul className="mt-6 space-y-3 text-sm text-gray-300">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> 1 Mesin Kiosk Aktif
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> Unlimited Sesi Foto &amp; Print
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> QRIS &amp; Voucher Terintegrasi
                  </li>
                </ul>
              </div>
              <button
                onClick={() => onOpenAuth('register')}
                className="mt-8 w-full py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-all cursor-pointer"
              >
                Pilih Paket Event
              </button>
            </div>

            {/* Plan 2 - Highlighted */}
            <div className="rounded-3xl bg-gradient-to-b from-[#1A2E26] to-[#161820] border-2 border-[#22B573] p-8 flex flex-col justify-between relative shadow-2xl shadow-emerald-500/10">
              <span className="absolute -top-3.5 right-6 px-3 py-1 rounded-full bg-[#22B573] text-white text-[10px] font-black uppercase tracking-wider">
                Paling Populer
              </span>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#22B573]">Vendor Bulanan Pro</span>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-4xl font-black text-white">Rp 450rb</span>
                  <span className="text-xs text-gray-400">/ 30 hari</span>
                </div>
                <p className="text-xs text-gray-300 mt-2">Untuk vendor photobooth rutin &amp; self-photo studio.</p>
                <ul className="mt-6 space-y-3 text-sm text-gray-200">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> Hingga 3 Mesin Kiosk
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> Fitur Freeze/Pause saat Low-Season
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> 72-Jam Offline Grace Period
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> Cloud Sync &amp; Analitik Omzet
                  </li>
                </ul>
              </div>
              <button
                onClick={() => onOpenAuth('register')}
                className="mt-8 w-full py-3.5 rounded-xl bg-[#22B573] hover:bg-[#15945A] text-white font-bold text-xs shadow-lg shadow-emerald-500/25 transition-all cursor-pointer"
              >
                Daftar &amp; Mulai Trial
              </button>
            </div>

            {/* Plan 3 */}
            <div className="rounded-3xl bg-[#161820] border border-white/10 p-8 flex flex-col justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Enterprise Tahunan</span>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-4xl font-black text-white">Rp 4.2jt</span>
                  <span className="text-xs text-gray-400">/ tahun</span>
                </div>
                <p className="text-xs text-gray-400 mt-2">Hemat 22% untuk manajemen armada photobooth besar.</p>
                <ul className="mt-6 space-y-3 text-sm text-gray-300">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> Kuota 10 Mesin Kiosk
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> Custom Branding &amp; Strip Template
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> Prioritas Support Teknis
                  </li>
                </ul>
              </div>
              <button
                onClick={() => onOpenAuth('register')}
                className="mt-8 w-full py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition-all cursor-pointer"
              >
                Hubungi / Daftar
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ================= FAQ SECTION ================= */}
      <section id="faq" className="py-24 max-w-4xl mx-auto px-6">
        <div className="text-center mb-12">
          <span className="text-xs uppercase tracking-[0.2em] text-[#22B573] font-bold">FAQ</span>
          <h2
            className="text-5xl text-white mt-2"
            style={{ fontFamily: "'Bebas Neue', sans-serif" }}
          >
            Pertanyaan Umum
          </h2>
        </div>

        <div className="space-y-3">
          {FAQS.map((item, idx) => (
            <div key={idx} className="rounded-2xl bg-[#161820] border border-white/10 overflow-hidden">
              <button
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full px-6 py-4 flex items-center justify-between text-left font-semibold text-sm text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-gray-400 transition-transform ${
                    openFaq === idx ? 'rotate-180 text-[#22B573]' : ''
                  }`}
                />
              </button>
              {openFaq === idx && (
                <div className="px-6 pb-5 text-sm text-gray-400 leading-relaxed border-t border-white/5 pt-3">
                  {item.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ================= FOOTER ================= */}
      <footer className="border-t border-white/10 py-10 bg-[#0A0B0E]">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <PhotoEzLogo variant="light" size="sm" />
          <p className="text-xs text-gray-500">
            &copy; {new Date().getFullYear()} PhotoEZ — Professional DSLR Photobooth SaaS. All rights reserved.
          </p>
          <div className="flex items-center gap-4 text-xs text-gray-400">
            <button onClick={() => onOpenAuth('login')} className="hover:text-white cursor-pointer">
              Portal Login
            </button>
            <button onClick={onOpenKiosk} className="hover:text-white cursor-pointer">
              Kiosk Mode
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
