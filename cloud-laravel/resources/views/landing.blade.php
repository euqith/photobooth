<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>PhotoEZ — DSLR Photobooth SaaS Platform</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    body { font-family: 'Inter', sans-serif; background-color: #F4F4F4; color: #24262B; }
    .font-shoote { font-family: 'Bebas Neue', sans-serif; }
    .font-serif-italic { font-family: 'Cormorant Garamond', serif; }
  </style>
</head>
<body class="antialiased selection:bg-emerald-500 selection:text-white">
  <!-- Seamless Borderless Top Header -->
  <header class="w-full py-6 px-6 md:px-14 flex items-center justify-between max-w-7xl mx-auto">
    <a href="{{ route('landing') }}" class="flex items-center gap-2.5 group">
      <div class="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center text-white shadow-sm">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/>
          <circle cx="12" cy="13" r="3"/>
        </svg>
      </div>
      <span class="font-bold text-lg tracking-tight text-[#24262B]">PhotoEZ</span>
    </a>

    <div class="hidden md:block text-center text-xs font-serif-italic italic text-gray-600 leading-tight">
      DSLR Photobooth SaaS<br />Cloud &amp; Kiosk System
    </div>

    <nav class="flex items-center gap-5 text-sm font-medium text-[#24262B]">
      <a href="{{ route('landing') }}" class="hover:text-emerald-600 transition-colors">Home</a>
      @auth
        <a href="{{ route('admin.dashboard') }}" class="px-4 py-2 rounded-full bg-[#24262B] text-white text-xs font-semibold hover:bg-emerald-600 transition-colors">
          Dashboard
        </a>
      @else
        <a href="{{ route('login') }}" class="hover:text-emerald-600 transition-colors">Login</a>
        <a href="{{ route('register') }}" class="px-4 py-2 rounded-full bg-[#24262B] text-white text-xs font-semibold hover:bg-emerald-600 transition-colors">
          Daftar
        </a>
      @endauth
    </nav>
  </header>

  <!-- Hero Section (Shoote Style + PHOTOEZ Typography) -->
  <section class="relative max-w-7xl mx-auto px-6 pt-6 pb-20 md:pt-10 md:pb-28 overflow-hidden">
    <!-- Viewfinder Corner Brackets -->
    <div class="relative max-w-5xl mx-auto py-8 md:py-12 flex flex-col items-center justify-center">
      <img src="/shooote-assets/line-1.svg" alt="" class="hidden md:block absolute top-0 left-0 w-7 h-7 opacity-60 pointer-events-none" />
      <img src="/shooote-assets/line-2.svg" alt="" class="hidden md:block absolute top-0 right-0 w-7 h-7 opacity-60 pointer-events-none" />
      <img src="/shooote-assets/line-3.svg" alt="" class="hidden md:block absolute bottom-0 left-0 w-7 h-7 opacity-60 pointer-events-none" />
      <img src="/shooote-assets/line-4.svg" alt="" class="hidden md:block absolute bottom-0 right-0 w-7 h-7 opacity-60 pointer-events-none" />

      <h1 class="font-shoote text-[22vw] md:text-[185px] lg:text-[225px] leading-[0.82] tracking-[0.04em] text-[#282A2F] select-none text-center z-0">
        PHOTOEZ
      </h1>

      <!-- Foreground Hands Holding Camera -->
      <div class="relative z-10 -mt-20 md:-mt-40 lg:-mt-48 w-64 md:w-80 lg:w-96 pointer-events-none">
        <img src="/shooote-assets/hero/image-1.png" alt="PhotoEZ DSLR Camera" class="w-full h-auto drop-shadow-2xl" />
      </div>
    </div>

    <div class="max-w-2xl mx-auto text-center mt-6 space-y-5">
      <p class="text-sm md:text-base text-gray-600 leading-relaxed">
        Platform SaaS Photobooth DSLR modern: kelola banyak mesin kiosk, pembayaran QRIS otomatis,
        template 1-Strip 4x6 &amp; 2-Strip 2x6, serta galeri cloud dalam satu ekosistem terpadu.
      </p>
      <div class="flex flex-wrap items-center justify-center gap-3">
        <a href="{{ route('register') }}" class="px-7 py-3.5 rounded-full bg-[#24262B] hover:bg-emerald-600 text-white text-sm font-semibold transition-all shadow-lg">
          Mulai Trial 14 Hari
        </a>
        <a href="{{ route('login') }}" class="px-7 py-3.5 rounded-full bg-white hover:bg-gray-100 text-[#24262B] border border-gray-300 text-sm font-semibold transition-all">
          Login Portal Admin
        </a>
      </div>
    </div>
  </section>

  <!-- Portfolio / Sample Results -->
  <section class="max-w-7xl mx-auto px-6 py-14 border-t border-gray-200/80">
    <div class="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
      <div>
        <span class="text-xs font-bold uppercase tracking-widest text-emerald-600">Showcase</span>
        <h2 class="text-3xl md:text-4xl font-bold text-[#24262B] mt-1">Hasil Cetak &amp; Studio</h2>
      </div>
      <p class="text-sm text-gray-600 max-w-md">
        Mendukung kamera DSLR Canon via USB, pencetakan silent thermal/dye-sub, serta share QR Code instan ke smartphone tamu.
      </p>
    </div>

    <div class="grid grid-cols-2 md:grid-cols-4 gap-5">
      @foreach ([1, 2, 3, 4] as $idx)
        <div class="rounded-2xl overflow-hidden bg-white shadow-sm border border-gray-200/70 group">
          <img src="/shooote-assets/portfolio/image-{{ $idx }}.jpg" alt="Portfolio {{ $idx }}" class="w-full h-64 object-cover group-hover:scale-105 transition-transform duration-300" />
        </div>
      @endforeach
    </div>
  </section>

  <!-- Services / Features -->
  <section class="max-w-7xl mx-auto px-6 py-14 border-t border-gray-200/80">
    <div class="mb-10">
      <span class="text-xs font-bold uppercase tracking-widest text-emerald-600">Fitur Utama</span>
      <h2 class="text-3xl md:text-4xl font-bold text-[#24262B] mt-1">Hybrid Cloud &amp; Local Kiosk</h2>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-4 gap-5">
      @foreach ([
        ['img' => '/shooote-assets/service/img-1.jpg', 'title' => 'Multi-Tenant SaaS', 'desc' => 'Kelola banyak owner & booth dengan lisensi terikat ke perangkat PC.'],
        ['img' => '/shooote-assets/service/img-2.jpg', 'title' => 'QRIS Otomatis', 'desc' => 'Integrasi Midtrans & Xendit dengan kode voucher dan bypass kasir.'],
        ['img' => '/shooote-assets/service/img-3.jpg', 'title' => '1-Strip & 2-Strip', 'desc' => 'Deteksi slot PNG otomatis di PC lokal untuk cetak 4x6 maupun 2x6.'],
        ['img' => '/shooote-assets/service/img-4.jpg', 'title' => 'Galeri & Boomerang', 'desc' => 'Upload otomatis hasil cetak & video boomerang ke cloud share QR.'],
      ] as $svc)
        <div class="bg-white rounded-2xl overflow-hidden border border-gray-200/80 shadow-sm flex flex-col">
          <img src="{{ $svc['img'] }}" alt="{{ $svc['title'] }}" class="w-full h-44 object-cover" />
          <div class="p-5 flex-1">
            <h3 class="font-bold text-base text-[#24262B]">{{ $svc['title'] }}</h3>
            <p class="text-xs text-gray-600 mt-1.5 leading-relaxed">{{ $svc['desc'] }}</p>
          </div>
        </div>
      @endforeach
    </div>
  </section>

  <!-- Footer -->
  <footer class="border-t border-gray-200 py-8 px-6 text-center text-xs text-gray-500">
    &copy; {{ date('Y') }} PhotoEZ — DSLR Photobooth SaaS Platform.
  </footer>
</body>
</html>
