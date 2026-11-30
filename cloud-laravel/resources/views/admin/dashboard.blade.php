<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>PhotoEZ Admin — {{ $user->isSuperAdmin() ? 'Owner Portal' : ($tenant?->business_name ?? 'Tenant Portal') }}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    body { font-family: 'Inter', sans-serif; }
    .day-mode { background-color: #F4F7FA !important; color: #17212B !important; }
    .day-mode .adm-sidebar { background-color: #FFFFFF !important; border-color: #E2E8F0 !important; }
    .day-mode .adm-header { background-color: #FFFFFF !important; border-color: #E2E8F0 !important; }
    .day-mode .adm-card { background-color: #FFFFFF !important; border-color: #E2E8F0 !important; }
    .day-mode .adm-subcard { background-color: #F8FAFC !important; border-color: #E2E8F0 !important; }
    .day-mode .adm-title { color: #17212B !important; }
    .day-mode .adm-muted { color: #64748B !important; }
    .day-mode .adm-input { background-color: #F8FAFC !important; border-color: #CBD5E1 !important; color: #17212B !important; }
    .day-mode .adm-nav-inactive { color: #475569 !important; }
    .day-mode .adm-nav-inactive:hover { background-color: #F1F5F9 !important; color: #17212B !important; }
  </style>
</head>
<body id="adminRoot" class="min-h-screen bg-[#0B1120] text-white flex">
  <!-- Sidebar -->
  <aside class="adm-sidebar w-64 shrink-0 bg-[#0F172A] border-r border-gray-800/80 flex flex-col justify-between p-5">
    <div class="space-y-6">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center text-white shadow-lg shadow-emerald-500/20">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/>
            <circle cx="12" cy="13" r="3"/>
          </svg>
        </div>
        <div>
          <div class="adm-title font-extrabold text-base leading-tight">PhotoEZ</div>
          <div class="adm-muted text-[10px] font-bold tracking-wider text-gray-400 uppercase">Cloud SaaS Portal</div>
        </div>
      </div>

      <nav class="space-y-1 text-xs font-semibold">
        <p class="adm-muted text-[10px] font-bold uppercase tracking-wider text-gray-500 px-3 mb-1.5">Menu Utama</p>

        <a href="{{ route('admin.dashboard', ['tab' => 'overview']) }}"
          class="flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'overview' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
          <span>Dashboard Overview</span>
        </a>

        @if ($user->isSuperAdmin())
          <a href="{{ route('admin.dashboard', ['tab' => 'tenants']) }}"
            class="flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'tenants' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
            <span>Super Admin (Tenants)</span>
          </a>
        @else
          <a href="{{ route('admin.dashboard', ['tab' => 'devices']) }}"
            class="flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'devices' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
            <span>Lisensi &amp; Device Key</span>
          </a>

          <p class="adm-muted text-[10px] font-bold uppercase tracking-wider text-gray-500 px-3 pt-3 mb-1.5">Operasional Booth</p>

          @if ($user->isTenant())
            <a href="{{ route('admin.dashboard', ['tab' => 'settings']) }}"
              class="flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'settings' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
              <span>Pembayaran &amp; Voucher</span>
            </a>
          @endif

          <a href="{{ route('admin.dashboard', ['tab' => 'templates']) }}"
            class="flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'templates' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
            <span>Strip Templates</span>
            <span class="px-1.5 py-0.5 rounded text-[10px] {{ $tab === 'templates' ? 'bg-white/20 text-white' : 'bg-gray-800 text-gray-400' }}">{{ $templates->count() }}</span>
          </a>

          <a href="{{ route('admin.dashboard', ['tab' => 'transactions']) }}"
            class="flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'transactions' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
            <span>Transaksi &amp; Ledger</span>
          </a>
        @endif

        <p class="adm-muted text-[10px] font-bold uppercase tracking-wider text-gray-500 px-3 pt-3 mb-1.5">Media &amp; Akun</p>

        <a href="{{ route('admin.dashboard', ['tab' => 'gallery']) }}"
          class="flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'gallery' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
          <span>Galeri Foto</span>
        </a>

        @if ($user->isTenant())
          <a href="{{ route('admin.dashboard', ['tab' => 'hardware']) }}"
            class="flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'hardware' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
            <span>Hardware &amp; Kiosk</span>
          </a>
          <a href="{{ route('admin.dashboard', ['tab' => 'operators']) }}"
            class="flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'operators' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
            <span>Kelola Operator</span>
          </a>
        @endif

        <a href="{{ route('admin.dashboard', ['tab' => 'pin']) }}"
          class="flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'pin' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
          <span>Ganti PIN Akun</span>
        </a>
      </nav>
    </div>

    <div class="space-y-2.5 pt-5 border-t border-gray-800/60">
      <div class="adm-subcard px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-800 text-xs">
        <div class="adm-muted text-[10px] text-gray-400">Akun Aktif:</div>
        <div class="font-bold text-emerald-400 truncate">{{ $user->name }}</div>
      </div>
      <a href="{{ route('landing') }}" class="block text-center py-2 rounded-xl border border-gray-700/60 text-xs font-semibold adm-nav-inactive text-gray-300 hover:bg-gray-800">
        Halaman Landing
      </a>
      <form method="POST" action="{{ route('logout') }}">
        @csrf
        <button type="submit" class="w-full py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs font-bold cursor-pointer">
          Logout Akun
        </button>
      </form>
    </div>
  </aside>

  <!-- Main Content -->
  <div class="flex-1 flex flex-col min-w-0">
    <!-- Top Header -->
    <header class="adm-header h-16 bg-[#0F172A] border-b border-gray-800/80 px-6 flex items-center justify-between">
      <div>
        <h1 class="adm-title text-base font-extrabold">
          @switch($tab)
            @case('tenants') Manajemen Tenant &amp; Lisensi SaaS @break
            @case('devices') Lisensi &amp; Device Key @break
            @case('templates') Pengelola Template Grid Strip @break
            @case('settings') Pembayaran, Harga &amp; Voucher Diskon @break
            @case('transactions') Transaksi &amp; Ledger @break
            @case('gallery') Galeri Foto Cloud @break
            @case('hardware') Pengaturan Hardware &amp; Kiosk @break
            @case('operators') Manajemen Akun Operator @break
            @case('pin') Pengaturan Ganti PIN @break
            @default Dashboard Overview
          @endswitch
        </h1>
        <p class="adm-muted text-[11px] text-gray-400">
          {{ $user->isSuperAdmin() ? 'Ringkasan platform PhotoEZ SaaS' : ($tenant?->business_name . ' • ' . $tenant?->subscription_status) }}
        </p>
      </div>

      <div class="flex items-center gap-2.5">
        <span class="px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 uppercase">
          {{ str_replace('_', ' ', $user->role) }}
        </span>
        <button type="button" onclick="toggleTheme()" id="themeBtn"
          class="px-3 py-1.5 rounded-xl border border-gray-700/70 text-xs font-semibold adm-nav-inactive hover:bg-gray-800 cursor-pointer">
          Mode Terang
        </button>
      </div>
    </header>

    <main class="flex-1 p-6 space-y-6 overflow-y-auto">
      @if (session('success'))
        <div class="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 text-xs font-semibold">
          {{ session('success') }}
        </div>
      @endif

      @if ($errors->any())
        <div class="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-400 text-xs font-semibold">
          {{ $errors->first() }}
        </div>
      @endif

      {{-- TAB: OVERVIEW --}}
      @if ($tab === 'overview')
        <div class="rounded-3xl p-6 bg-gradient-to-r from-[#22B573] to-[#15945A] text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 class="text-xl font-extrabold text-white">Welcome back, {{ $user->name }}!</h2>
            <p class="text-xs text-white/90 mt-1">
              @if ($user->isSuperAdmin())
                PhotoEZ HQ • <strong>{{ $summary['totalTenants'] }} tenant</strong> terdaftar dan <strong>{{ $summary['totalPhotos'] }} sesi foto</strong> di galeri.
              @else
                {{ $tenant->business_name }} • <strong>{{ $tenantStats['totalPhotos'] }} sesi foto</strong> tercatat • <strong>{{ $tenantStats['activeTemplates'] }} template</strong> aktif.
              @endif
            </p>
          </div>
          <div class="flex items-center gap-2.5">
            @if ($user->isSuperAdmin())
              <a href="{{ route('admin.dashboard', ['tab' => 'tenants']) }}" class="px-4 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold transition-colors">
                Kelola Tenants
              </a>
            @else
              <a href="{{ route('admin.dashboard', ['tab' => 'templates']) }}" class="px-4 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold transition-colors">
                Strip Templates
              </a>
            @endif
            <a href="{{ route('admin.dashboard', ['tab' => 'gallery']) }}" class="px-4 py-2 rounded-xl bg-white text-[#15945A] hover:bg-emerald-50 text-xs font-bold transition-colors shadow">
              Buka Galeri Foto
            </a>
          </div>
        </div>

        @if ($user->isSuperAdmin())
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div class="adm-card p-5 rounded-2xl bg-[#111827] border border-gray-800">
              <div class="adm-muted text-xs text-gray-400 font-semibold">Total Tenant Terdaftar</div>
              <div class="adm-title text-2xl font-black mt-2">{{ $summary['totalTenants'] }} Tenant</div>
            </div>
            <div class="adm-card p-5 rounded-2xl bg-[#111827] border border-gray-800">
              <div class="adm-muted text-xs text-gray-400 font-semibold">Langganan Aktif / Trial</div>
              <div class="text-2xl font-black text-emerald-400 mt-2">{{ $summary['activeTenants'] }} Tenant</div>
            </div>
            <div class="adm-card p-5 rounded-2xl bg-[#111827] border border-gray-800">
              <div class="adm-muted text-xs text-gray-400 font-semibold">Mesin Terpasang / Total Key</div>
              <div class="adm-title text-2xl font-black mt-2">{{ $summary['boundDevices'] }} / {{ $summary['totalDevices'] }}</div>
            </div>
            <div class="adm-card p-5 rounded-2xl bg-[#111827] border border-gray-800">
              <div class="adm-muted text-xs text-gray-400 font-semibold">Total Foto di Galeri</div>
              <div class="adm-title text-2xl font-black mt-2">{{ $summary['totalPhotos'] }} Sesi</div>
            </div>
          </div>
        @else
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div class="adm-card p-5 rounded-2xl bg-[#111827] border border-gray-800">
              <div class="adm-muted text-xs text-gray-400 font-semibold">Total Omset Hari Ini</div>
              <div class="text-2xl font-black text-emerald-400 mt-2">Rp {{ number_format($tenantStats['todayOmset'], 0, ',', '.') }}</div>
            </div>
            <div class="adm-card p-5 rounded-2xl bg-[#111827] border border-gray-800">
              <div class="adm-muted text-xs text-gray-400 font-semibold">Transaksi Sukses</div>
              <div class="adm-title text-2xl font-black mt-2">{{ $tenantStats['paidCount'] }} Sesi</div>
            </div>
            <div class="adm-card p-5 rounded-2xl bg-[#111827] border border-gray-800">
              <div class="adm-muted text-xs text-gray-400 font-semibold">Voucher / Kasir Bypass</div>
              <div class="adm-title text-2xl font-black mt-2">{{ $tenantStats['voucherCount'] }} Sesi</div>
            </div>
            <div class="adm-card p-5 rounded-2xl bg-[#111827] border border-gray-800">
              <div class="adm-muted text-xs text-gray-400 font-semibold">Gateway &amp; Tarif</div>
              <div class="adm-title text-lg font-black mt-2">{{ $tenantStats['provider'] }} ({{ strtoupper($tenantStats['paymentMode']) }})</div>
              <div class="adm-muted text-xs text-gray-400">Rp {{ number_format($tenantStats['sessionPrice'], 0, ',', '.') }} / sesi</div>
            </div>
          </div>
        @endif
      @endif

      {{-- TAB: SUPER ADMIN TENANTS --}}
      @if ($tab === 'tenants' && $user->isSuperAdmin())
        <div class="adm-card p-6 rounded-3xl bg-[#111827] border border-gray-800 space-y-4">
          <h3 class="adm-title text-sm font-bold uppercase tracking-wider">Buat Tenant Baru + License Key</h3>
          <form method="POST" action="{{ route('admin.tenants.create') }}" class="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            @csrf
            <input type="text" name="business_name" required placeholder="Nama Studio / Bisnis" class="adm-input px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
            <input type="text" name="name" required placeholder="Nama Pemilik" class="adm-input px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
            <input type="email" name="email" required placeholder="Email Login Tenant" class="adm-input px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
            <input type="password" name="password" required placeholder="Password (min. 6)" class="adm-input px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />

            <select name="subscription_status" class="adm-input px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700">
              <option value="ACTIVE">Status: ACTIVE</option>
              <option value="TRIAL">Status: TRIAL</option>
            </select>

            <input type="number" name="max_devices" value="1" min="1" placeholder="Max Mesin" title="Kuota Maksimal Mesin" class="adm-input px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />

            <select name="preset" onchange="toggleCustomDate(this, 'createCustomDateWrap')" class="adm-input px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700">
              <option value="EVENT_1D">Masa Aktif: 1 Hari (Event)</option>
              <option value="EVENT_3D">Masa Aktif: 3 Hari (Event)</option>
              <option value="WEEKLY_7D">Masa Aktif: 7 Hari (1 Minggu)</option>
              <option value="MONTHLY_1M" selected>Masa Aktif: 1 Bulan</option>
              <option value="QUARTERLY_3M">Masa Aktif: 3 Bulan</option>
              <option value="SEMIANNUAL_6M">Masa Aktif: 6 Bulan</option>
              <option value="YEARLY_1Y">Masa Aktif: 1 Tahun</option>
              <option value="LIFETIME">Masa Aktif: Lifetime (Selamanya)</option>
              <option value="CUSTOM">Custom (Pilih Tanggal Expired)</option>
            </select>

            <div id="createCustomDateWrap" class="hidden">
              <input type="date" name="custom_expires_at" class="adm-input w-full px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
            </div>

            <button type="submit" class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer">
              + Tambah Tenant
            </button>
          </form>
        </div>

        <div class="adm-card rounded-3xl bg-[#111827] border border-gray-800 overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="adm-subcard bg-[#161F30] border-b border-gray-800 text-gray-400 uppercase text-[10px]">
                <tr>
                  <th class="p-4">Bisnis / Pemilik</th>
                  <th class="p-4">Paket &amp; Status</th>
                  <th class="p-4">Device Keys</th>
                  <th class="p-4">Aksi Langganan</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-800/60">
                @foreach ($tenants as $t)
                  <tr>
                    <td class="p-4">
                      <div class="adm-title font-bold">{{ $t->business_name }}</div>
                      <div class="adm-muted text-gray-400">{{ $t->users->first()?->email }}</div>
                    </td>
                    <td class="p-4">
                      <span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400">
                        {{ $t->subscription_status }}
                      </span>
                      <div class="adm-muted text-[11px] text-gray-400 mt-1">
                        {{ $t->plan_name }} • Max {{ $t->max_devices }} mesin •
                        Exp: {{ $t->subscription_expires_at ? $t->subscription_expires_at->format('d M Y') : 'Lifetime' }}
                      </div>
                    </td>
                    <td class="p-4 space-y-1.5">
                      @foreach ($t->devices as $dev)
                        <div class="adm-subcard p-2.5 rounded-xl bg-[#161F30]/70 border border-gray-800/80 space-y-1">
                          <div class="font-mono text-[11px] flex flex-wrap items-center gap-1.5">
                            <span class="text-emerald-400 font-bold">{{ $dev->license_key }}</span>
                            <button type="button" onclick="copyKey('{{ $dev->license_key }}', this)"
                              class="px-2 py-0.5 rounded bg-gray-700/60 hover:bg-gray-600 text-gray-200 font-sans text-[10px] font-bold cursor-pointer">
                              Copy
                            </button>
                            <span class="px-1.5 py-0.5 rounded font-sans text-[10px] font-bold {{ $dev->machine_fingerprint ? 'bg-emerald-500/15 text-emerald-400' : 'bg-gray-700/50 text-gray-400' }}">
                              {{ $dev->machine_fingerprint ? 'Bound' : 'Bebas' }}
                            </span>
                            @if ($dev->machine_fingerprint)
                              <form method="POST" action="{{ route('admin.devices.reset', $dev) }}" class="inline">
                                @csrf
                                <button type="submit" class="px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 border border-amber-500/30 font-sans text-[10px] font-bold cursor-pointer">
                                  Unbind
                                </button>
                              </form>
                            @endif
                          </div>
                          @if ($dev->machine_fingerprint)
                            <div class="adm-muted text-[10px] text-gray-400 leading-relaxed">
                              PC: <strong class="adm-title">{{ $dev->device_name ?? '-' }}</strong>
                              • App: v{{ $dev->app_version ?? '1.0.0' }}<br />
                              ID: <code class="font-mono">{{ $dev->machine_fingerprint }}</code><br />
                              Bound: {{ $dev->bound_at?->format('d M Y H:i') ?? '-' }}
                              • Aktif: {{ $dev->last_heartbeat_at ? $dev->last_heartbeat_at->diffForHumans() : '-' }}
                            </div>
                          @endif
                        </div>
                      @endforeach
                      <form method="POST" action="{{ route('admin.devices.generate') }}" class="pt-1">
                        @csrf
                        <input type="hidden" name="tenant_id" value="{{ $t->id }}" />
                        <button type="submit" class="text-[11px] font-bold text-indigo-400 hover:underline cursor-pointer">+ Key Baru</button>
                      </form>
                    </td>
                    <td class="p-4">
                      <form method="POST" action="{{ route('admin.tenants.status', $t) }}" class="flex flex-wrap items-center gap-2">
                        @csrf
                        <select name="subscription_status" class="adm-input px-2.5 py-1.5 rounded-lg bg-[#161F30] border border-gray-700 text-xs">
                          @foreach (['ACTIVE', 'TRIAL', 'PAUSED', 'SUSPENDED', 'EXPIRED'] as $st)
                            <option value="{{ $st }}" @selected($t->subscription_status === $st)>{{ $st }}</option>
                          @endforeach
                        </select>
                        <input type="number" name="max_devices" value="{{ $t->max_devices }}" min="1" title="Kuota Mesin" class="adm-input w-14 px-2 py-1.5 rounded-lg bg-[#161F30] border border-gray-700 text-xs" />
                        <select name="expiry_action" onchange="toggleCustomDate(this, 'customDateRow_{{ $t->id }}')" class="adm-input px-2.5 py-1.5 rounded-lg bg-[#161F30] border border-gray-700 text-xs">
                          <option value="KEEP">Masa Aktif: Tetap</option>
                          <option value="EVENT_1D">+1 Hari</option>
                          <option value="EVENT_3D">+3 Hari</option>
                          <option value="WEEKLY_7D">+7 Hari (1 Minggu)</option>
                          <option value="MONTHLY_1M">+1 Bulan</option>
                          <option value="QUARTERLY_3M">+3 Bulan</option>
                          <option value="SEMIANNUAL_6M">+6 Bulan</option>
                          <option value="YEARLY_1Y">+1 Tahun</option>
                          <option value="LIFETIME">Set Lifetime</option>
                          <option value="CUSTOM">Custom Tanggal (Date Picker)</option>
                        </select>
                        <div id="customDateRow_{{ $t->id }}" class="hidden">
                          <input type="date" name="custom_expires_at" value="{{ $t->subscription_expires_at?->format('Y-m-d') }}" class="adm-input px-2.5 py-1.5 rounded-lg bg-[#161F30] border border-gray-700 text-xs" />
                        </div>
                        <button type="submit" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer">Simpan</button>
                      </form>
                    </td>
                  </tr>
                @endforeach
              </tbody>
            </table>
          </div>
        </div>
      @endif

      {{-- TAB: DEVICES (TENANT) --}}
      @if ($tab === 'devices' && ! $user->isSuperAdmin())
        <div class="adm-card p-6 rounded-3xl bg-[#111827] border border-gray-800 space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 class="adm-title text-sm font-bold">License Keys Kiosk Anda ({{ $devices->count() }} / {{ $tenant->max_devices }})</h3>
              <p class="adm-muted text-xs text-gray-400">Masukkan License Key di aplikasi Desktop Kiosk PC untuk mengaktifkan mesin.</p>
            </div>
            @if ($user->isTenant())
              <form method="POST" action="{{ route('admin.devices.generate') }}" class="flex gap-2">
                @csrf
                <input type="text" name="device_name" placeholder="Nama Booth (opsional)" class="adm-input px-3 py-2 rounded-xl bg-[#161F30] border border-gray-700 text-xs" />
                <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer">
                  + Buat Key
                </button>
              </form>
            @endif
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            @foreach ($devices as $dev)
              <div class="adm-subcard p-4 rounded-2xl bg-[#161F30] border border-gray-800 flex items-center justify-between gap-3">
                <div>
                  <div class="flex items-center gap-2">
                    <span class="font-mono text-sm font-extrabold text-emerald-400">{{ $dev->license_key }}</span>
                    <button type="button" onclick="copyKey('{{ $dev->license_key }}', this)"
                      class="px-2 py-0.5 rounded bg-gray-700/60 hover:bg-gray-600 text-gray-200 text-[10px] font-bold cursor-pointer">
                      Copy
                    </button>
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold {{ $dev->is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400' }}">
                      {{ $dev->is_active ? 'Aktif' : 'Nonaktif' }}
                    </span>
                  </div>
                  <div class="adm-muted text-xs text-gray-400 mt-1.5 space-y-0.5">
                    <div>
                      <strong class="adm-title">{{ $dev->device_name ?? 'Booth' }}</strong>
                      • {{ $dev->machine_fingerprint ? 'Terikat ke PC' : 'Belum diikat ke PC' }}
                      @if ($dev->last_heartbeat_at && $dev->last_heartbeat_at->gt(now()->subMinutes(5)))
                        <span class="inline-block ml-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[10px] font-bold">Online</span>
                      @endif
                    </div>
                    @if ($dev->machine_fingerprint)
                      <div class="text-[11px]">
                        Fingerprint: <code class="font-mono">{{ $dev->machine_fingerprint }}</code>
                      </div>
                      <div class="text-[11px]">
                        Versi App: v{{ $dev->app_version ?? '1.0.0' }} •
                        Bound: {{ $dev->bound_at?->format('d M Y H:i') ?? '-' }} •
                        Terakhir Aktif: {{ $dev->last_heartbeat_at ? $dev->last_heartbeat_at->diffForHumans() : '-' }}
                      </div>
                    @endif
                  </div>
                </div>
                @if ($user->isTenant())
                  <div class="flex items-center gap-1.5">
                    @if ($dev->machine_fingerprint)
                      <form method="POST" action="{{ route('admin.devices.reset', $dev) }}">
                        @csrf
                        <button type="submit" class="px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[11px] font-bold cursor-pointer">
                          Unbind
                        </button>
                      </form>
                    @endif
                    <form method="POST" action="{{ route('admin.devices.toggle', $dev) }}">
                      @csrf
                      <button type="submit" class="px-2.5 py-1.5 rounded-lg bg-gray-700/60 text-gray-300 text-[11px] font-bold cursor-pointer">
                        {{ $dev->is_active ? 'Disable' : 'Enable' }}
                      </button>
                    </form>
                  </div>
                @endif
              </div>
            @endforeach
          </div>
        </div>
      @endif

      {{-- TAB: STRIP TEMPLATES (TENANT ISOLATED) --}}
      @if ($tab === 'templates' && ! $user->isSuperAdmin())
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div class="adm-card p-5 rounded-2xl bg-[#111827] border border-gray-800">
            <div class="adm-muted text-xs text-gray-400 font-semibold">Total Template Anda</div>
            <div class="adm-title text-2xl font-black mt-1">{{ $templates->count() }}</div>
          </div>
          <div class="adm-card p-5 rounded-2xl bg-[#111827] border border-gray-800">
            <div class="adm-muted text-xs text-gray-400 font-semibold">Aktif di Kiosk</div>
            <div class="text-2xl font-black text-emerald-400 mt-1">{{ $templates->where('is_active', true)->count() }}</div>
          </div>
          <div class="adm-card p-5 rounded-2xl bg-[#111827] border border-gray-800">
            <div class="adm-muted text-xs text-gray-400 font-semibold">Nonaktif</div>
            <div class="adm-muted text-2xl font-black text-gray-400 mt-1">{{ $templates->where('is_active', false)->count() }}</div>
          </div>
        </div>

        @if ($user->isTenant())
          <div class="adm-card p-6 rounded-3xl bg-[#111827] border border-gray-800 space-y-4">
            <div>
              <h3 class="adm-title text-base font-bold">Upload Template Strip Foto Baru</h3>
              <p class="adm-muted text-xs text-gray-400">Template yang Anda upload hanya terlihat dan digunakan oleh tenant Anda sendiri.</p>
            </div>

            <div class="adm-subcard p-4 bg-[#161F30] border border-indigo-500/30 rounded-2xl space-y-2">
              <div class="text-xs font-bold text-indigo-400 uppercase tracking-wider">Syarat &amp; Panduan Upload Template Strip</div>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] adm-muted text-gray-300 leading-relaxed">
                <ul class="space-y-1 list-disc list-inside">
                  <li><strong>Format &amp; Ukuran:</strong> Wajib <strong>PNG</strong> (maks. 15 MB), rekomendasi <strong>1333 &times; 1999 px</strong> (rasio 2:3 / 4R 4&times;6&quot;).</li>
                  <li><strong>Lubang Foto:</strong> Area foto harus <strong>transparan</strong> (alpha) atau hijau Chroma-Key (<code>#00FF00</code>).</li>
                  <li><strong>Jarak Antar Slot:</strong> Pastikan tiap kotak lubang foto <strong>terpisah</strong> dan luasnya minimal 1,5% dari kanvas.</li>
                </ul>
                <ul class="space-y-1 list-disc list-inside">
                  <li><strong>2 Strip (2&times;6 &times; 2):</strong> Posisikan lubang foto simetris di kolom kiri &amp; kanan dari atas ke bawah.</li>
                  <li><strong>1 Strip (Full 4&times;6):</strong> Lubang foto bebas di kanvas 4&times;6 (bertumpuk penuh atau grid 2&times;2).</li>
                  <li><strong>Ubah Kapan Saja:</strong> Pengaturan strip &amp; jumlah pose dapat diubah ulang di kartu template.</li>
                </ul>
              </div>
            </div>

            <form method="POST" action="{{ route('admin.templates.upload') }}" enctype="multipart/form-data" class="space-y-4 text-xs">
              @csrf
              <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label class="adm-muted block font-bold mb-1.5 text-gray-400">Nama / Judul Template</label>
                  <input type="text" name="title" required placeholder="Contoh: Vintage Floral 2-Strip" class="adm-input w-full px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
                </div>
                <div>
                  <label class="adm-muted block font-bold mb-1.5 text-gray-400">Pengaturan Strip</label>
                  <select name="strip_count" class="adm-input w-full px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700">
                    <option value="2">2 Strip (2x6 &times; 2 di kertas 4x6)</option>
                    <option value="1">1 Strip (Full Frame 4x6)</option>
                  </select>
                </div>
                <div>
                  <label class="adm-muted block font-bold mb-1.5 text-gray-400">Jumlah Jepretan (Pose)</label>
                  <select name="pose_count" class="adm-input w-full px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700">
                    @for ($p = 1; $p <= 10; $p++)
                      <option value="{{ $p }}" @selected($p === 3)>{{ $p }} Pose ({{ $p }}x Jepretan)</option>
                    @endfor
                  </select>
                </div>
                <div>
                  <label class="adm-muted block font-bold mb-1.5 text-gray-400">File PNG Transparan</label>
                  <input type="file" name="template_file" accept="image/png" required class="adm-input w-full px-3 py-2 rounded-xl bg-[#161F30] border border-dashed border-gray-700 text-xs" />
                </div>
              </div>
              <button type="submit" class="px-6 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold cursor-pointer">
                + Upload &amp; Simpan Template
              </button>
            </form>
          </div>
        @endif

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          @forelse ($templates as $tpl)
            <div class="adm-card p-4 rounded-3xl bg-[#111827] border border-gray-800 flex flex-col justify-between space-y-4">
              <div class="flex gap-4 items-start">
                <img src="/storage/{{ $tpl->image_path }}" alt="{{ $tpl->title }}" class="w-24 h-36 object-contain rounded-xl bg-black p-1 border border-gray-800 shrink-0" />
                <div class="flex-1 min-w-0 space-y-2">
                  <h4 class="adm-title text-sm font-bold truncate">{{ $tpl->title }}</h4>
                  <div class="flex flex-wrap gap-1">
                    <span class="text-[10px] bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 px-2 py-0.5 rounded font-bold">
                      {{ $tpl->strip_count === 1 ? '1 Strip (4x6)' : '2 Strip (2x6)' }}
                    </span>
                    <span class="text-[10px] bg-pink-500/15 text-pink-400 border border-pink-500/30 px-2 py-0.5 rounded font-bold">
                      {{ $tpl->pose_count }} Pose
                    </span>
                  </div>
                  <span class="inline-block text-[10px] font-bold px-2 py-0.5 rounded {{ $tpl->is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-gray-700 text-gray-300' }}">
                    {{ $tpl->is_active ? 'Aktif di Kiosk' : 'Nonaktif' }}
                  </span>
                </div>
              </div>

              @if ($user->isTenant())
                <div class="pt-3 border-t border-gray-800/60 space-y-2.5">
                  <form method="POST" action="{{ route('admin.templates.config', $tpl) }}" class="flex items-center gap-2 text-xs">
                    @csrf
                    <select name="strip_count" class="adm-input px-2 py-1 rounded-lg bg-[#161F30] border border-gray-700 text-[11px]">
                      <option value="2" @selected($tpl->strip_count === 2)>2 Strip</option>
                      <option value="1" @selected($tpl->strip_count === 1)>1 Strip</option>
                    </select>
                    <select name="pose_count" class="adm-input px-2 py-1 rounded-lg bg-[#161F30] border border-gray-700 text-[11px]">
                      @for ($p = 1; $p <= 10; $p++)
                        <option value="{{ $p }}" @selected($tpl->pose_count === $p)>{{ $p }} Pose</option>
                      @endfor
                    </select>
                    <button type="submit" class="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-bold cursor-pointer">Simpan</button>
                  </form>

                  <div class="flex items-center justify-between gap-2">
                    <form method="POST" action="{{ route('admin.templates.toggle', $tpl) }}">
                      @csrf
                      <button type="submit" class="px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer {{ $tpl->is_active ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30' : 'bg-emerald-600 text-white' }}">
                        {{ $tpl->is_active ? 'Nonaktifkan' : 'Aktifkan' }}
                      </button>
                    </form>
                    <form method="POST" action="{{ route('admin.templates.delete', $tpl) }}" onsubmit="return confirm('Hapus template ini secara permanen?')">
                      @csrf
                      <button type="submit" class="px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/30 text-[11px] font-bold cursor-pointer">
                        Hapus
                      </button>
                    </form>
                  </div>
                </div>
              @endif
            </div>
          @empty
            <div class="col-span-full adm-card p-12 rounded-3xl bg-[#111827] border border-gray-800 text-center adm-muted text-gray-400 text-xs">
              Belum ada template strip custom yang diunggah untuk tenant Anda.
            </div>
          @endforelse
        </div>
      @endif

      {{-- TAB: TRANSACTIONS (TENANT) --}}
      @if ($tab === 'transactions' && ! $user->isSuperAdmin())
        <form method="GET" action="{{ route('admin.dashboard') }}" class="adm-card p-4 rounded-2xl bg-[#111827] border border-gray-800 flex flex-wrap items-center gap-3 text-xs">
          <input type="hidden" name="tab" value="transactions" />
          <input type="text" name="tx_search" value="{{ request('tx_search') }}" placeholder="Cari Order ID / Kode Voucher..." class="adm-input flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-[#161F30] border border-gray-700" />
          <select name="tx_status" class="adm-input px-3 py-2 rounded-xl bg-[#161F30] border border-gray-700">
            @foreach (['ALL', 'PAID', 'VOUCHER', 'PENDING', 'CANCELLED'] as $st)
              <option value="{{ $st }}" @selected(request('tx_status', 'ALL') === $st)>Status: {{ $st }}</option>
            @endforeach
          </select>
          <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">Filter</button>
        </form>

        <div class="adm-card rounded-3xl bg-[#111827] border border-gray-800 overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="adm-subcard bg-[#161F30] border-b border-gray-800 text-gray-400 uppercase text-[10px]">
                <tr>
                  <th class="p-4">Order ID</th>
                  <th class="p-4">Provider</th>
                  <th class="p-4">Voucher</th>
                  <th class="p-4">Nominal</th>
                  <th class="p-4">Status</th>
                  <th class="p-4">Waktu</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-800/60">
                @forelse ($transactions as $tx)
                  <tr>
                    <td class="p-4 font-mono font-bold">{{ $tx->order_id }}</td>
                    <td class="p-4 uppercase">{{ $tx->provider }}</td>
                    <td class="p-4 font-mono">{{ $tx->voucher_code ?: '-' }}</td>
                    <td class="p-4 font-bold text-emerald-400">Rp {{ number_format($tx->amount, 0, ',', '.') }}</td>
                    <td class="p-4">
                      <span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400">{{ $tx->status }}</span>
                    </td>
                    <td class="p-4 adm-muted text-gray-400">{{ $tx->created_at->format('d M Y H:i') }}</td>
                  </tr>
                @empty
                  <tr><td colspan="6" class="p-8 text-center adm-muted text-gray-400">Belum ada transaksi tercatat.</td></tr>
                @endforelse
              </tbody>
            </table>
          </div>
        </div>
      @endif

      {{-- TAB: GALLERY --}}
      @if ($tab === 'gallery')
        <form method="GET" action="{{ route('admin.dashboard') }}" class="adm-card p-4 rounded-2xl bg-[#111827] border border-gray-800 flex flex-wrap items-center gap-3 text-xs">
          <input type="hidden" name="tab" value="gallery" />
          <input type="text" name="photo_search" value="{{ request('photo_search') }}" placeholder="Cari Session ID..." class="adm-input flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-[#161F30] border border-gray-700" />
          <select name="photo_filter" class="adm-input px-3 py-2 rounded-xl bg-[#161F30] border border-gray-700">
            <option value="ALL" @selected(request('photo_filter', 'ALL') === 'ALL')>Semua Sesi</option>
            <option value="BOOMERANG" @selected(request('photo_filter') === 'BOOMERANG')>Hanya Ada Boomerang</option>
          </select>
          <button type="submit" class="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">Cari</button>
        </form>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          @forelse ($photos as $photo)
            <div class="adm-card rounded-2xl bg-[#111827] border border-gray-800 overflow-hidden flex flex-col">
              @php $galleryImg = $photo->print_path ?: $photo->strip_path; @endphp
              @if ($galleryImg)
                <img src="/storage/{{ $galleryImg }}" alt="Photo" class="w-full h-56 object-contain bg-black p-2" />
              @endif
              <div class="p-4 space-y-1 text-xs">
                <div class="adm-title font-bold truncate">{{ $photo->session_uid }}</div>
                <div class="adm-muted text-gray-400">
                  {{ $photo->strip_count }} Strip • {{ $photo->pose_count }} Pose • {{ $photo->color_filter }}
                </div>
                @if ($user->isSuperAdmin() && $photo->tenant)
                  <div class="text-emerald-400 font-semibold">{{ $photo->tenant->business_name }}</div>
                @endif
                <a href="{{ route('share.show', $photo->session_uid) }}" target="_blank" class="inline-block pt-1 text-emerald-400 font-bold hover:underline">
                  Buka Link Share &rarr;
                </a>
              </div>
            </div>
          @empty
            <div class="col-span-full adm-card p-12 rounded-3xl bg-[#111827] border border-gray-800 text-center adm-muted text-gray-400 text-xs">
              Belum ada foto yang tersinkronisasi dari Kiosk PC.
            </div>
          @endforelse
        </div>
      @endif

      {{-- TAB: BOOTH SETTINGS & VOUCHERS (TENANT ONLY) --}}
      @if ($tab === 'settings' && $user->isTenant())
        @php
          $pay = data_get($tenant->booth_settings, 'payment', []);
          $vouchers = is_array($pay['vouchers'] ?? null) ? $pay['vouchers'] : [];
        @endphp

        <div class="adm-card p-6 rounded-3xl bg-[#111827] border border-gray-800 max-w-3xl space-y-4">
          <h3 class="adm-title text-sm font-bold uppercase tracking-wider">Pengaturan Pembayaran &amp; Tarif Booth</h3>
          <form method="POST" action="{{ route('admin.settings.update') }}" class="space-y-4 text-xs">
            @csrf
            <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label class="adm-muted block font-bold mb-1.5 text-gray-400">Mode Operasional</label>
                <select name="mode" class="adm-input w-full px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700">
                  <option value="free" @selected(($pay['mode'] ?? 'free') === 'free')>Gratis (Free Event)</option>
                  <option value="paid" @selected(($pay['mode'] ?? 'free') === 'paid')>Berbayar (QRIS)</option>
                </select>
              </div>
              <div>
                <label class="adm-muted block font-bold mb-1.5 text-gray-400">Gateway</label>
                <select name="provider" class="adm-input w-full px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700">
                  <option value="midtrans" @selected(($pay['provider'] ?? 'midtrans') === 'midtrans')>Midtrans QRIS</option>
                  <option value="xendit" @selected(($pay['provider'] ?? '') === 'xendit')>Xendit QRIS</option>
                  <option value="sandbox" @selected(($pay['provider'] ?? '') === 'sandbox')>Sandbox</option>
                </select>
              </div>
              <div>
                <label class="adm-muted block font-bold mb-1.5 text-gray-400">Harga per Sesi (Rp)</label>
                <input type="number" name="sessionPrice" value="{{ $pay['sessionPrice'] ?? 35000 }}" min="0" class="adm-input w-full px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
              </div>
              <div>
                <label class="adm-muted block font-bold mb-1.5 text-gray-400">Timeout QRIS (detik)</label>
                <input type="number" name="qrisTimeoutSeconds" value="{{ $pay['qrisTimeoutSeconds'] ?? 180 }}" min="30" max="900" class="adm-input w-full px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="adm-muted block font-bold mb-1.5 text-gray-400">Midtrans Server Key</label>
                <input type="text" name="midtransServerKey" value="{{ $pay['midtransServerKey'] ?? '' }}" placeholder="SB-Mid-server-xxxxxxxxxxxxxxxxxxxx" class="adm-input w-full px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
              </div>
              <div>
                <label class="adm-muted block font-bold mb-1.5 text-gray-400">Midtrans Client Key</label>
                <input type="text" name="midtransClientKey" value="{{ $pay['midtransClientKey'] ?? '' }}" placeholder="SB-Mid-client-xxxxxxxxxxxxxxxxxxxx" class="adm-input w-full px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
              </div>
              <div>
                <label class="adm-muted block font-bold mb-1.5 text-gray-400">Midtrans Merchant ID</label>
                <input type="text" name="midtransMerchantId" value="{{ $pay['midtransMerchantId'] ?? '' }}" placeholder="G123456789" class="adm-input w-full px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
              </div>
              <div>
                <label class="adm-muted block font-bold mb-1.5 text-gray-400">Xendit API Key (opsional)</label>
                <input type="text" name="xenditApiKey" value="{{ $pay['xenditApiKey'] ?? '' }}" placeholder="xnd_development_xxxxxxxxxxxxxxxx" class="adm-input w-full px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
              </div>
            </div>

            <button type="submit" class="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer">
              Simpan Pengaturan
            </button>
          </form>
        </div>

        {{-- Manajemen Voucher & Kode Diskon --}}
        <div class="adm-card p-6 rounded-3xl bg-[#111827] border border-gray-800 max-w-3xl space-y-4">
          <div>
            <h3 class="adm-title text-sm font-bold uppercase tracking-wider">Manajemen Kode Voucher &amp; Diskon</h3>
            <p class="adm-muted text-xs text-gray-400 mt-0.5">Buat kode diskon (%) atau potongan nominal (Rp), termasuk diskon 100% untuk tamu VIP / bypass kasir.</p>
          </div>

          <form method="POST" action="{{ route('admin.vouchers.add') }}" class="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
            @csrf
            <input type="text" name="code" required placeholder="KODE (misal: VIP50)" class="adm-input uppercase px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700 font-mono" />
            <select name="type" class="adm-input px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700">
              <option value="percentage">Persentase (%)</option>
              <option value="fixed">Potongan (Rp)</option>
            </select>
            <input type="number" name="value" required min="1" placeholder="Nilai (misal: 50)" class="adm-input px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
            <input type="text" name="label" placeholder="Keterangan (opsional)" class="adm-input px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
            <button type="submit" class="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-bold cursor-pointer">
              + Tambah Voucher
            </button>
          </form>

          <div class="space-y-2">
            @forelse ($vouchers as $v)
              <div class="adm-subcard p-3.5 rounded-2xl bg-[#161F30] border border-gray-800 flex items-center justify-between text-xs">
                <div class="flex items-center gap-3">
                  <span class="px-2.5 py-1 rounded-lg bg-pink-500/15 text-pink-400 border border-pink-500/30 font-mono font-bold">
                    {{ $v['code'] ?? '' }}
                  </span>
                  <div>
                    <span class="adm-title font-bold">
                      {{ ($v['type'] ?? 'percentage') === 'percentage' ? ($v['value'] ?? 0) . '% OFF' : 'Potongan Rp ' . number_format($v['value'] ?? 0, 0, ',', '.') }}
                    </span>
                    @if (! empty($v['label']))
                      <span class="adm-muted text-gray-400 ml-2">&bull; {{ $v['label'] }}</span>
                    @endif
                  </div>
                </div>
                <form method="POST" action="{{ route('admin.vouchers.delete') }}">
                  @csrf
                  <input type="hidden" name="code" value="{{ $v['code'] ?? '' }}" />
                  <button type="submit" class="px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-400 border border-rose-500/30 text-[11px] font-bold cursor-pointer">
                    Hapus
                  </button>
                </form>
              </div>
            @empty
              <div class="adm-subcard p-5 rounded-2xl bg-[#161F30] border border-dashed border-gray-800 text-center adm-muted text-gray-400 text-xs">
                Belum ada kode voucher diskon. Tambahkan di formulir di atas.
              </div>
            @endforelse
          </div>
        </div>

        {{-- Card Uji Koneksi Midtrans Sandbox --}}
        <div class="adm-card p-6 rounded-3xl bg-[#111827] border border-gray-800 max-w-3xl space-y-4">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div class="flex items-center gap-2">
                <h3 class="adm-title text-sm font-bold uppercase tracking-wider">Uji Koneksi Midtrans</h3>
                <span class="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[10px] font-bold">
                  SANDBOX
                </span>
              </div>
              <p class="adm-muted text-xs text-gray-400 mt-1">
                Tes keaslian Server Key Sandbox langsung ke API Midtrans dan hasilkan QRIS uji coba.
              </p>
            </div>
            <form method="POST" action="{{ route('admin.settings.test-midtrans') }}">
              @csrf
              <button type="submit" class="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap">
                Test Koneksi Midtrans Sandbox
              </button>
            </form>
          </div>

          @if (session('midtrans_test'))
            @php $mt = session('midtrans_test'); @endphp
            <div class="adm-subcard p-4 rounded-2xl bg-[#161F30] border border-emerald-500/30 flex flex-col sm:flex-row items-center gap-4">
              @if (! empty($mt['qr_image_url']))
                <img src="{{ $mt['qr_image_url'] }}" alt="QRIS Sandbox Test" class="w-36 h-36 rounded-xl bg-white p-2 shrink-0" />
              @endif
              <div class="space-y-1.5 text-xs">
                <div class="text-emerald-400 font-bold">QRIS Sandbox Siap Diuji!</div>
                <div>Order ID: <span class="font-mono font-bold">{{ $mt['order_id'] }}</span></div>
                <div>Nominal: <span class="font-bold">Rp {{ number_format($mt['amount'], 0, ',', '.') }}</span></div>
                <p class="adm-muted text-[11px] text-gray-400">
                  Buka Simulator QRIS Midtrans Sandbox untuk mensimulasikan pembayaran QRIS ini.
                </p>
                <a href="https://simulator.sandbox.midtrans.com/qris/index" target="_blank" rel="noreferrer"
                  class="inline-block mt-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold">
                  Buka Simulator QRIS Sandbox &rarr;
                </a>
              </div>
            </div>
          @endif
        </div>
      @endif

      {{-- TAB: HARDWARE & KIOSK CONFIG (TENANT ONLY) --}}
      @if ($tab === 'hardware' && $user->isTenant())
        @php $kiosk = data_get($tenant->booth_settings, 'kiosk', []); @endphp
        <div class="adm-card p-6 rounded-3xl bg-[#111827] border border-gray-800 max-w-2xl space-y-4">
          <h3 class="adm-title text-sm font-bold uppercase tracking-wider">Pengaturan Hardware &amp; Kiosk PC</h3>
          <form method="POST" action="{{ route('admin.hardware.update') }}" class="space-y-4 text-xs">
            @csrf
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label class="adm-muted block font-bold mb-1.5 text-gray-400">Provider Kamera</label>
                <select name="cameraProvider" class="adm-input w-full px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700">
                  <option value="gphoto2" @selected(($kiosk['cameraProvider'] ?? 'gphoto2') === 'gphoto2')>Canon gphoto2 (USB)</option>
                  <option value="edsdk" @selected(($kiosk['cameraProvider'] ?? '') === 'edsdk')>Canon EDSDK (Windows)</option>
                  <option value="mock" @selected(($kiosk['cameraProvider'] ?? '') === 'mock')>Mock Simulator</option>
                </select>
              </div>
              <div>
                <label class="adm-muted block font-bold mb-1.5 text-gray-400">Countdown Foto</label>
                <select name="countdownSeconds" class="adm-input w-full px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700">
                  @foreach ([3, 5, 10] as $sec)
                    <option value="{{ $sec }}" @selected((int) ($kiosk['countdownSeconds'] ?? 3) === $sec)>{{ $sec }} Detik</option>
                  @endforeach
                </select>
              </div>
              <div>
                <label class="adm-muted block font-bold mb-1.5 text-gray-400">Maks. Retake per Pose</label>
                <select name="maxRetakes" class="adm-input w-full px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700">
                  @for ($r = 0; $r <= 3; $r++)
                    <option value="{{ $r }}" @selected((int) ($kiosk['maxRetakes'] ?? 1) === $r)>{{ $r }}x Retake</option>
                  @endfor
                </select>
              </div>
            </div>

            <div class="flex flex-col sm:flex-row gap-4 pt-2">
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="printerDryRun" value="1" @checked($kiosk['printerDryRun'] ?? false) class="rounded border-gray-600 text-emerald-500" />
                <span>Mode Dry-Run Printer (Simulasi cetak tanpa kertas)</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="boomerangEnabled" value="1" @checked($kiosk['boomerangEnabled'] ?? true) class="rounded border-gray-600 text-emerald-500" />
                <span>Aktifkan Video Boomerang</span>
              </label>
            </div>

            <button type="submit" class="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer">
              Simpan Pengaturan Hardware
            </button>
          </form>
        </div>
      @endif

      {{-- TAB: OPERATORS (TENANT ONLY) --}}
      @if ($tab === 'operators' && $user->isTenant())
        <div class="adm-card p-6 rounded-3xl bg-[#111827] border border-gray-800 max-w-2xl space-y-4">
          <h3 class="adm-title text-sm font-bold uppercase tracking-wider">Tambah Akun Operator Booth</h3>
          <form method="POST" action="{{ route('admin.operators.create') }}" class="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            @csrf
            <input type="text" name="name" required placeholder="Nama Operator" class="adm-input px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
            <input type="email" name="email" required placeholder="Email Login" class="adm-input px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
            <input type="password" name="password" required placeholder="Password (min. 6)" class="adm-input px-3 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
            <button type="submit" class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer">
              + Tambah Operator
            </button>
          </form>
        </div>

        <div class="adm-card rounded-3xl bg-[#111827] border border-gray-800 max-w-2xl overflow-hidden">
          <table class="w-full text-left text-xs">
            <thead class="adm-subcard bg-[#161F30] border-b border-gray-800 text-gray-400 uppercase text-[10px]">
              <tr>
                <th class="p-4">Nama Operator</th>
                <th class="p-4">Email</th>
                <th class="p-4">Status</th>
                <th class="p-4">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-800/60">
              @forelse ($operators as $op)
                <tr>
                  <td class="p-4 font-bold">{{ $op->name }}</td>
                  <td class="p-4 adm-muted text-gray-400">{{ $op->email }}</td>
                  <td class="p-4">
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold {{ $op->is_active ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400' }}">
                      {{ $op->is_active ? 'Aktif' : 'Nonaktif' }}
                    </span>
                  </td>
                  <td class="p-4">
                    <form method="POST" action="{{ route('admin.operators.toggle', $op) }}">
                      @csrf
                      <button type="submit" class="px-3 py-1 rounded-lg bg-gray-700/60 text-gray-200 text-[11px] font-bold cursor-pointer">
                        {{ $op->is_active ? 'Nonaktifkan' : 'Aktifkan' }}
                      </button>
                    </form>
                  </td>
                </tr>
              @empty
                <tr><td colspan="4" class="p-6 text-center adm-muted text-gray-400">Belum ada akun operator.</td></tr>
              @endforelse
            </tbody>
          </table>
        </div>
      @endif

      {{-- TAB: CHANGE PIN --}}
      @if ($tab === 'pin')
        <div class="adm-card p-6 rounded-3xl bg-[#111827] border border-gray-800 max-w-md space-y-4">
          <h3 class="adm-title text-sm font-bold uppercase tracking-wider">Ganti PIN Akun ({{ $user->email }})</h3>
          <form method="POST" action="{{ route('admin.pin.update') }}" class="space-y-4 text-xs">
            @csrf
            <div>
              <label class="adm-muted block font-bold mb-1.5 text-gray-400">PIN Baru (4–8 digit angka)</label>
              <input type="password" name="new_pin" required pattern="\d{4,8}" placeholder="Contoh: 123456" class="adm-input w-full px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
            </div>
            <div>
              <label class="adm-muted block font-bold mb-1.5 text-gray-400">Konfirmasi PIN Baru</label>
              <input type="password" name="confirm_pin" required pattern="\d{4,8}" placeholder="Ulangi PIN baru" class="adm-input w-full px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700" />
            </div>
            <button type="submit" class="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer">
              Simpan PIN Baru
            </button>
          </form>
        </div>
      @endif
    </main>
  </div>

  <script>
    const root = document.getElementById('adminRoot');
    const btn = document.getElementById('themeBtn');
    function applyTheme(mode) {
      if (mode === 'day') {
        root.classList.add('day-mode');
        btn.textContent = 'Mode Gelap';
      } else {
        root.classList.remove('day-mode');
        btn.textContent = 'Mode Terang';
      }
    }
    function toggleTheme() {
      const next = root.classList.contains('day-mode') ? 'dark' : 'day';
      localStorage.setItem('photoez_admin_theme', next);
      applyTheme(next);
    }
    applyTheme(localStorage.getItem('photoez_admin_theme') || 'dark');

    function copyKey(text, btn) {
      const done = () => {
        const prev = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(() => { btn.textContent = prev; }, 1500);
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
      } else {
        fallbackCopy(text, done);
      }
    }
    function fallbackCopy(text, done) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch {}
      document.body.removeChild(ta);
      done();
    }
    function toggleCustomDate(selectEl, targetId) {
      const el = document.getElementById(targetId);
      if (!el) return;
      if (selectEl.value === 'CUSTOM') {
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    }
  </script>
</body>
</html>
