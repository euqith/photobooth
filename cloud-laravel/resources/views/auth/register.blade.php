<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Daftar Tenant — PhotoEZ Cloud Portal</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
</head>
<body class="min-h-screen flex flex-col items-center justify-center p-4" style="background: linear-gradient(135deg, #EAF8F1 0%, #F4FAF8 45%, #E7F0FC 100%); font-family: 'Inter', sans-serif;">
  <div class="w-full max-w-[440px] mb-4">
    <a href="{{ route('landing') }}" class="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#15945A] transition-colors">
      <span>&larr; Kembali ke Halaman Utama</span>
    </a>
  </div>

  <div class="w-full max-w-[440px] bg-white rounded-2xl shadow-[0_12px_36px_rgba(16,44,32,0.08)] border border-[#E2E8F0] overflow-hidden">
    <div class="px-7 pt-7 pb-5 border-b border-[#F1F5F9] flex items-center gap-3">
      <div class="w-10 h-10 rounded-xl bg-[#22B573] flex items-center justify-center text-white shadow-sm">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/>
          <circle cx="12" cy="13" r="3"/>
        </svg>
      </div>
      <div>
        <h1 class="text-lg font-extrabold text-[#17212B] leading-tight">Daftar Tenant PhotoEZ</h1>
        <p class="text-xs text-[#64748B]">Gratis Trial 14 Hari + 1 License Key Kiosk</p>
      </div>
    </div>

    <form method="POST" action="{{ route('register.post') }}" class="p-7 space-y-4">
      @csrf

      @if ($errors->any())
        <div class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {{ $errors->first() }}
        </div>
      @endif

      <div>
        <label class="block text-xs font-semibold text-[#334155] mb-1.5">Nama Lengkap</label>
        <input type="text" name="name" value="{{ old('name') }}" required placeholder="Contoh: Budi Santoso"
          class="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm text-[#17212B] focus:outline-none focus:bg-white focus:border-[#22B573]" />
      </div>

      <div>
        <label class="block text-xs font-semibold text-[#334155] mb-1.5">Nama Bisnis / Studio Photobooth</label>
        <input type="text" name="business_name" value="{{ old('business_name') }}" required placeholder="Contoh: Lumina Photobooth"
          class="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm text-[#17212B] focus:outline-none focus:bg-white focus:border-[#22B573]" />
      </div>

      <div>
        <label class="block text-xs font-semibold text-[#334155] mb-1.5">Email Address</label>
        <input type="email" name="email" value="{{ old('email') }}" required placeholder="nama@email.com"
          class="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm text-[#17212B] focus:outline-none focus:bg-white focus:border-[#22B573]" />
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="block text-xs font-semibold text-[#334155] mb-1.5">Password</label>
          <input type="password" name="password" required placeholder="Min. 6 karakter"
            class="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm text-[#17212B] focus:outline-none focus:bg-white focus:border-[#22B573]" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-[#334155] mb-1.5">Konfirmasi</label>
          <input type="password" name="password_confirmation" required placeholder="Ulangi password"
            class="w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-sm text-[#17212B] focus:outline-none focus:bg-white focus:border-[#22B573]" />
        </div>
      </div>

      <button type="submit" class="w-full py-2.5 bg-[#22B573] hover:bg-[#15945A] text-white rounded-lg text-sm font-bold shadow-sm transition-colors cursor-pointer">
        Buat Akun &amp; Mulai Trial
      </button>

      <p class="text-center text-xs text-[#64748B] pt-2">
        Sudah punya akun?
        <a href="{{ route('login') }}" class="font-bold text-[#15945A] hover:underline">Sign In di sini</a>
      </p>
    </form>
  </div>
</body>
</html>
