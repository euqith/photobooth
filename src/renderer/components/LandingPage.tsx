import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  LogIn,
  LogOut,
  UserPlus,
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
    a: 'PhotoEZ memiliki fitur 72-Hour Offline Grace Period. Selama lisensi valid saat terakhir terhubung, mesin Kiosk tetap dapat memotret, mencetak, dan membagikan QR secara aman tanpa terganggu internet.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  currentUser,
  onOpenAuth,
  onOpenAdmin,
  onLogout,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div
      className="min-h-screen bg-[#F5F6F7] text-[#2B2E33] selection:bg-[#2B2E33] selection:text-white overflow-x-hidden"
      style={{ fontFamily: "'Poppins', sans-serif" }}
    >
      {/* ================= HEADER NAVIGATION (Shooote Light Editorial) ================= */}
      <header className="sticky top-0 z-50 bg-[#F5F6F7]/90 backdrop-blur-md border-b border-black/5">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <PhotoEzLogo variant="dark" size="md" showTagline />

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#51575E]">
            <a href="#about" className="hover:text-[#111111] transition-colors">
              About
            </a>
            <a href="#portfolio" className="hover:text-[#111111] transition-colors">
              Works
            </a>
            <a href="#service" className="hover:text-[#111111] transition-colors">
              Services
            </a>
            <a href="#pricing" className="hover:text-[#111111] transition-colors">
              Pricing
            </a>
            <a href="#faq" className="hover:text-[#111111] transition-colors">
              Helpdesk
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {currentUser ? (
              <>
                <button
                  onClick={onOpenAdmin}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2B2E33] hover:bg-[#111111] text-white text-xs font-bold shadow-md transition-all cursor-pointer"
                >
                  <span>Dashboard Admin</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={onLogout}
                  className="p-2.5 rounded-full bg-white hover:bg-rose-50 text-[#51575E] hover:text-rose-600 border border-black/10 transition-all cursor-pointer"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => onOpenAuth('login')}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-[#2B2E33]/20 text-xs font-bold text-[#2B2E33] hover:bg-[#2B2E33] hover:text-white transition-all cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Masuk</span>
                </button>
                <button
                  onClick={() => onOpenAuth('register')}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#2B2E33] hover:bg-[#111111] text-white text-xs font-bold shadow-md transition-all cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Daftar</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ================= 1. HERO STATIC SECTION (Shooote Signature Hero) ================= */}
      <section className="relative pt-10 pb-0 overflow-hidden bg-[#F5F6F7]">
        <div className="max-w-7xl mx-auto px-6 relative">
          {/* Decorative Lines from Shooote */}
          <img
            src="/shooote-assets/line-1.svg"
            alt=""
            className="hidden lg:block absolute top-8 left-12 w-24 opacity-60 pointer-events-none"
          />
          <img
            src="/shooote-assets/line-2.svg"
            alt=""
            className="hidden lg:block absolute top-24 right-16 w-24 opacity-60 pointer-events-none"
          />
          <img
            src="/shooote-assets/line-3.svg"
            alt=""
            className="hidden lg:block absolute bottom-32 left-20 w-20 opacity-60 pointer-events-none"
          />
          <img
            src="/shooote-assets/line-4.svg"
            alt=""
            className="hidden lg:block absolute bottom-24 right-20 w-20 opacity-60 pointer-events-none"
          />

          <div className="flex flex-col items-center text-center relative z-10">
            <h1
              className="text-[110px] sm:text-[180px] lg:text-[260px] leading-[0.82] tracking-tight uppercase text-[#2B2E33] select-none"
              style={{ fontFamily: "'Bebas Neue', sans-serif" }}
            >
              PhotoEZ
            </h1>

            {/* Hero Portrait Overlay */}
            <div className="relative -mt-10 sm:-mt-20 lg:-mt-28 z-20 max-w-md sm:max-w-lg mx-auto">
              <img
                src="/shooote-assets/hero/image-1.png"
                alt="PhotoEZ DSLR Photobooth"
                className="w-full h-auto object-contain drop-shadow-2xl"
              />
            </div>

            {/* Quick CTA Bridge to Login & Register */}
            <div className="mt-6 mb-12 flex flex-wrap items-center justify-center gap-3 z-30">
              {currentUser ? (
                <button
                  onClick={onOpenAdmin}
                  className="px-8 py-4 rounded-full bg-[#2B2E33] hover:bg-[#111111] text-white font-bold text-sm flex items-center gap-2 shadow-xl transition-all cursor-pointer"
                >
                  <span>Buka Dashboard Admin</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <>
                  <button
                    onClick={() => onOpenAuth('register')}
                    className="px-8 py-4 rounded-full bg-[#2B2E33] hover:bg-[#111111] text-white font-bold text-sm flex items-center gap-2 shadow-xl transition-all cursor-pointer"
                  >
                    <span>Daftar &amp; Mulai Trial</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onOpenAuth('login')}
                    className="px-8 py-4 rounded-full bg-white hover:bg-gray-100 text-[#2B2E33] border border-black/15 font-bold text-sm flex items-center gap-2 shadow-sm transition-all cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Masuk Portal</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ================= 2. ABOUT EDITORIAL SECTION ================= */}
      <section id="about" className="py-20 bg-[#F5F6F7] border-t border-black/5">
        <div className="max-w-5xl mx-auto px-6 text-center">
          <h2
            className="text-3xl sm:text-5xl font-normal text-[#2B2E33] leading-snug"
            style={{ fontFamily: "'Newsreader', serif" }}
          >
            Kami membantu bisnis photobooth mengabadikan momen berharga, menghadirkan sistem{' '}
            <span className="italic text-[#22B573]">tethering DSLR, pembayaran QRIS</span>, dan kontrol
            lisensi SaaS yang autentik serta profesional.
          </h2>
        </div>
      </section>

      {/* ================= 3. PORTFOLIO SECTION: Works (4) ================= */}
      <section id="portfolio" className="py-20 bg-[#F5F6F7]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="mb-12">
            <h2
              className="text-6xl sm:text-7xl text-[#2B2E33] uppercase"
              style={{ fontFamily: "'Bebas Neue', sans-serif" }}
            >
              Works <span className="text-[#6D7177]">(4)</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Card 1 (4 cols) */}
            <div className="md:col-span-4 group relative rounded-3xl overflow-hidden bg-white shadow-sm border border-black/5">
              <div className="h-80 overflow-hidden">
                <img
                  src="/shooote-assets/portfolio/image-1.jpg"
                  alt="Eternal Vows"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
              </div>
              <span className="absolute top-4 left-4 px-3.5 py-1 rounded-full bg-white/90 backdrop-blur text-xs font-semibold text-[#2B2E33]">
                Weddings
              </span>
              <div className="p-6">
                <h3 className="text-xl font-bold text-[#2B2E33]">Eternal Vows</h3>
                <p className="text-xs text-[#6D7177] mt-1">Timeless wedding emotions &amp; instant 2-strip print.</p>
              </div>
            </div>

            {/* Card 2 (8 cols) */}
            <div className="md:col-span-8 group relative rounded-3xl overflow-hidden bg-white shadow-sm border border-black/5">
              <div className="h-80 overflow-hidden">
                <img
                  src="/shooote-assets/portfolio/image-2.jpg"
                  alt="Golden Hour"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
              </div>
              <span className="absolute top-4 left-4 px-3.5 py-1 rounded-full bg-white/90 backdrop-blur text-xs font-semibold text-[#2B2E33]">
                Portraits
              </span>
              <div className="p-6">
                <h3 className="text-xl font-bold text-[#2B2E33]">Golden Hour</h3>
                <p className="text-xs text-[#6D7177] mt-1">Warm, natural portrait moments with Canon EOS DSLR.</p>
              </div>
            </div>

            {/* Card 3 (8 cols) */}
            <div className="md:col-span-8 group relative rounded-3xl overflow-hidden bg-white shadow-sm border border-black/5">
              <div className="h-80 overflow-hidden">
                <img
                  src="/shooote-assets/portfolio/image-3.jpg"
                  alt="City Life"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
              </div>
              <span className="absolute top-4 left-4 px-3.5 py-1 rounded-full bg-white/90 backdrop-blur text-xs font-semibold text-[#2B2E33]">
                Lifestyle
              </span>
              <div className="p-6">
                <h3 className="text-xl font-bold text-[#2B2E33]">Self-Photo Studio</h3>
                <p className="text-xs text-[#6D7177] mt-1">Self-service QRIS checkout &amp; automatic printing.</p>
              </div>
            </div>

            {/* Card 4 (4 cols) */}
            <div className="md:col-span-4 group relative rounded-3xl overflow-hidden bg-white shadow-sm border border-black/5">
              <div className="h-80 overflow-hidden">
                <img
                  src="/shooote-assets/portfolio/image-4.jpg"
                  alt="Corporate Events"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
              </div>
              <span className="absolute top-4 left-4 px-3.5 py-1 rounded-full bg-white/90 backdrop-blur text-xs font-semibold text-[#2B2E33]">
                Corporate
              </span>
              <div className="p-6">
                <h3 className="text-xl font-bold text-[#2B2E33]">Gala &amp; Brand Events</h3>
                <p className="text-xs text-[#6D7177] mt-1">Custom frame overlays &amp; instant digital QR sharing.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= 4. SERVICE SECTION ("Capture Storytelling With Clients") ================= */}
      <section id="service" className="py-24 bg-[#2B2E33] text-white relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-14">
            <div>
              <span className="text-sm italic text-gray-300" style={{ fontFamily: "'Newsreader', serif" }}>
                Capture
              </span>
              <h2
                className="text-6xl sm:text-8xl uppercase leading-none mt-1"
                style={{ fontFamily: "'Bebas Neue', sans-serif" }}
              >
                Storytelling
              </h2>
            </div>

            <div className="flex items-center gap-6">
              <button
                onClick={() => onOpenAuth(currentUser ? 'login' : 'register')}
                className="inline-flex items-center gap-3 px-6 py-3 rounded-full bg-white text-[#2B2E33] hover:bg-[#22B573] hover:text-white font-bold text-xs transition-all cursor-pointer"
              >
                <img src="/shooote-assets/arrow.svg" alt="" className="w-4 h-4 invert-0" />
                <span>{currentUser ? 'Buka Dashboard' : 'Mulai Sekarang'}</span>
              </button>
              <div className="text-right">
                <span className="block text-xs text-gray-400 uppercase tracking-widest">With</span>
                <span
                  className="text-3xl uppercase"
                  style={{ fontFamily: "'Bebas Neue', sans-serif" }}
                >
                  PhotoEZ
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                img: '/shooote-assets/service/img-1.jpg',
                title: 'Event Photobooth',
                desc: 'Tethering DSLR ultra-stabil untuk event 6–12 jam nonstop.',
              },
              {
                img: '/shooote-assets/service/img-2.jpg',
                title: 'Auto Chroma-Key',
                desc: 'Deteksi slot hijau & overlay stiker otomatis 1333x1999 px.',
              },
              {
                img: '/shooote-assets/service/img-3.jpg',
                title: 'QRIS & Voucher',
                desc: 'Integrasi Midtrans QRIS dinamis serta kode promo fleksibel.',
              },
              {
                img: '/shooote-assets/service/img-4.jpg',
                title: 'SaaS Multi-Mesin',
                desc: 'Kelola License Key, durasi sewa, freeze, dan omzet di Cloud.',
              },
            ].map((srv, i) => (
              <div key={i} className="group rounded-2xl overflow-hidden bg-[#1F2226] border border-white/10">
                <div className="h-56 overflow-hidden">
                  <img
                    src={srv.img}
                    alt={srv.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="p-5">
                  <h3 className="text-lg font-bold text-white">{srv.title}</h3>
                  <p className="text-xs text-gray-400 mt-1.5 leading-relaxed">{srv.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= 5. WHY CHOOSE SECTION & MARQUEE ================= */}
      <section className="py-24 bg-[#F5F6F7] overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-8">
            <h2
              className="text-5xl sm:text-6xl text-[#2B2E33] uppercase"
              style={{ fontFamily: "'Bebas Neue', sans-serif" }}
            >
              Why PhotoEZ Stands Out
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {[
                {
                  icon: '/shooote-assets/why-choose/icon-1.svg',
                  bold: 'Creative',
                  rest: 'Templates & Filters',
                },
                {
                  icon: '/shooote-assets/why-choose/icon-2.svg',
                  bold: 'Professional',
                  rest: 'DSLR Quality',
                },
                {
                  icon: '/shooote-assets/why-choose/icon-3.svg',
                  bold: '72-Hour',
                  rest: 'Offline Grace Period',
                },
                {
                  icon: '/shooote-assets/why-choose/icon-4.svg',
                  bold: 'Instant',
                  rest: '4R Print & Boomerang',
                },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="p-6 rounded-2xl bg-white border border-black/5 shadow-sm flex items-center gap-4"
                >
                  <div className="w-12 h-12 rounded-xl bg-[#F5F6F7] flex items-center justify-center shrink-0">
                    <img src={item.icon} alt="" className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-medium text-[#2B2E33]">
                    <span className="font-bold text-[#22B573]">{item.bold}</span> {item.rest}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl overflow-hidden shadow-xl border border-black/5">
              <img
                src="/shooote-assets/why-choose/image-1.jpg"
                alt="Why Choose PhotoEZ"
                className="w-full h-96 object-cover"
              />
            </div>
          </div>
        </div>

        {/* Scrolling Marquee Text */}
        <div className="mt-20 border-y border-black/10 py-6 overflow-hidden whitespace-nowrap">
          <div className="inline-flex items-center gap-12 animate-pulse">
            {Array.from({ length: 6 }).map((_, idx) => (
              <span
                key={idx}
                className="text-5xl sm:text-6xl uppercase tracking-wide text-[#2B2E33]/20"
                style={{ fontFamily: "'Bebas Neue', sans-serif" }}
              >
                Available Worldwide &bull; PhotoEZ SaaS &bull;
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ================= 6. TESTIMONIALS ("Quotes") ================= */}
      <section className="py-20 bg-white border-t border-black/5">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center gap-4 mb-12">
            <img src="/shooote-assets/testimonial/shape.svg" alt="" className="w-10 h-10" />
            <h2
              className="text-5xl sm:text-6xl text-[#2B2E33] uppercase"
              style={{ fontFamily: "'Bebas Neue', sans-serif" }}
            >
              Quotes
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-3 rounded-2xl bg-[#F5F6F7] overflow-hidden border border-black/5">
              <img src="/shooote-assets/testimonial/image-1.jpg" alt="" className="w-full h-48 object-cover" />
              <div className="p-5">
                <p className="text-xs text-[#51575E] leading-relaxed">
                  &ldquo;Stabil dipakai event seharian penuh, QRIS langsung masuk otomatis.&rdquo;
                </p>
                <div className="mt-3 text-xs font-bold text-[#2B2E33]">Parker T.</div>
                <div className="text-[11px] text-[#6D7177]">Studio Owner</div>
              </div>
            </div>

            <div className="md:col-span-6 rounded-2xl bg-[#2B2E33] text-white overflow-hidden flex flex-col justify-between p-8">
              <img src="/shooote-assets/testimonial/shape-2.svg" alt="" className="w-8 h-8 opacity-70" />
              <h3
                className="text-2xl sm:text-3xl leading-snug my-6"
                style={{ fontFamily: "'Newsreader', serif" }}
              >
                &ldquo;PhotoEZ memudahkan kami menyewakan mesin photobooth ke klien dengan sistem License Key dan
                kontrol jarak jauh.&rdquo;
              </h3>
              <div className="flex items-center gap-3">
                <img
                  src="/shooote-assets/testimonial/image-2.jpg"
                  alt=""
                  className="w-10 h-10 rounded-full object-cover"
                />
                <div>
                  <div className="text-xs font-bold">Mark T.</div>
                  <div className="text-[11px] text-gray-400">Brand &amp; Vendor Owner</div>
                </div>
              </div>
            </div>

            <div className="md:col-span-3 rounded-2xl bg-[#F5F6F7] overflow-hidden border border-black/5">
              <img src="/shooote-assets/testimonial/image-3.jpg" alt="" className="w-full h-48 object-cover" />
              <div className="p-5">
                <p className="text-xs text-[#51575E] leading-relaxed">
                  &ldquo;Cetak 2-strip cepat dan hasil QR download langsung diterima tamu.&rdquo;
                </p>
                <div className="mt-3 text-xs font-bold text-[#2B2E33]">Daniel K.</div>
                <div className="text-[11px] text-[#6D7177]">Event Manager</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= 7. PRICING PLANS (Bridge to Register/Login) ================= */}
      <section id="pricing" className="py-24 bg-[#F5F6F7] border-t border-black/5">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs uppercase tracking-[0.2em] text-[#22B573] font-bold">
              Subscription Plans
            </span>
            <h2
              className="text-5xl sm:text-6xl text-[#2B2E33] uppercase mt-2"
              style={{ fontFamily: "'Bebas Neue', sans-serif" }}
            >
              Pilih Paket Sesuai Kebutuhan
            </h2>
            <p className="text-xs text-[#6D7177] mt-2">
              Daftar akun gratis untuk uji coba 3 hari, dapatkan License Key, dan hubungkan ke PC Photobooth Anda.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-3xl bg-white border border-black/10 p-8 flex flex-col justify-between shadow-sm">
              <div>
                <span className="text-xs font-bold uppercase text-[#6D7177]">Per-Event Pass</span>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-4xl font-black text-[#2B2E33]">Rp 150rb</span>
                  <span className="text-xs text-[#6D7177]">/ 3 hari</span>
                </div>
                <ul className="mt-6 space-y-3 text-xs text-[#51575E]">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> 1 Mesin Kiosk Aktif
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> Unlimited Sesi &amp; Cetak 4R
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> QRIS Dinamis &amp; Voucher
                  </li>
                </ul>
              </div>
              <button
                onClick={() => onOpenAuth('register')}
                className="mt-8 w-full py-3 rounded-full border border-[#2B2E33] text-[#2B2E33] hover:bg-[#2B2E33] hover:text-white font-bold text-xs transition-all cursor-pointer"
              >
                Daftar Paket Event
              </button>
            </div>

            <div className="rounded-3xl bg-[#2B2E33] text-white p-8 flex flex-col justify-between shadow-xl relative">
              <span className="absolute -top-3 right-6 px-3 py-1 rounded-full bg-[#22B573] text-white text-[10px] font-bold uppercase">
                Terpopuler
              </span>
              <div>
                <span className="text-xs font-bold uppercase text-[#22B573]">Bulanan Pro</span>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-4xl font-black">Rp 450rb</span>
                  <span className="text-xs text-gray-300">/ 30 hari</span>
                </div>
                <ul className="mt-6 space-y-3 text-xs text-gray-200">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> Hingga 3 Mesin Kiosk
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> Freeze / Pause Saat Low-Season
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> 72-Jam Offline Grace Mode
                  </li>
                </ul>
              </div>
              <button
                onClick={() => onOpenAuth('register')}
                className="mt-8 w-full py-3 rounded-full bg-[#22B573] hover:bg-[#15945A] text-white font-bold text-xs transition-all cursor-pointer"
              >
                Mulai Trial Gratis
              </button>
            </div>

            <div className="rounded-3xl bg-white border border-black/10 p-8 flex flex-col justify-between shadow-sm">
              <div>
                <span className="text-xs font-bold uppercase text-[#6D7177]">Enterprise Tahunan</span>
                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-4xl font-black text-[#2B2E33]">Rp 4.2jt</span>
                  <span className="text-xs text-[#6D7177]">/ tahun</span>
                </div>
                <ul className="mt-6 space-y-3 text-xs text-[#51575E]">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> Kuota 10 Mesin Kiosk
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> Custom Strip Templates
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#22B573]" /> Prioritas Support Teknis
                  </li>
                </ul>
              </div>
              <button
                onClick={() => onOpenAuth('register')}
                className="mt-8 w-full py-3 rounded-full border border-[#2B2E33] text-[#2B2E33] hover:bg-[#2B2E33] hover:text-white font-bold text-xs transition-all cursor-pointer"
              >
                Daftar Enterprise
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ================= 8. HELPDESK / FAQ SECTION ================= */}
      <section id="faq" className="py-20 bg-white border-t border-black/5">
        <div className="max-w-4xl mx-auto px-6">
          <h2
            className="text-5xl sm:text-6xl text-[#2B2E33] uppercase text-center mb-10"
            style={{ fontFamily: "'Bebas Neue', sans-serif" }}
          >
            Helpdesk
          </h2>

          <div className="space-y-3">
            {FAQS.map((item, idx) => (
              <div key={idx} className="rounded-2xl bg-[#F5F6F7] border border-black/5 overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full px-6 py-4 flex items-center justify-between text-left font-semibold text-sm text-[#2B2E33] hover:bg-black/5 transition-colors cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#6D7177] transition-transform ${
                      openFaq === idx ? 'rotate-180 text-[#22B573]' : ''
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="px-6 pb-5 text-xs text-[#51575E] leading-relaxed border-t border-black/5 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= 9. FOOTER ================= */}
      <footer className="bg-[#2B2E33] text-white py-12">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <PhotoEzLogo variant="light" size="sm" />
          <p className="text-xs text-gray-400">
            &copy; {new Date().getFullYear()} PhotoEZ — Professional DSLR Photobooth SaaS.
          </p>
          <div className="flex items-center gap-4 text-xs text-gray-300">
            <button onClick={() => onOpenAuth('login')} className="hover:text-white cursor-pointer">
              Masuk (Login)
            </button>
            <button onClick={() => onOpenAuth('register')} className="hover:text-white cursor-pointer">
              Daftar Akun
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
