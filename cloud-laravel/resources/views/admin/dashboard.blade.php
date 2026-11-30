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

      <nav class="space-y-1.5 text-xs font-semibold">
        <p class="adm-muted text-[10px] font-bold uppercase tracking-wider text-gray-500 px-3 mb-2">Menu Utama</p>

        <a href="{{ route('admin.dashboard', ['tab' => 'overview']) }}"
          class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'overview' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
          <span>Dashboard Overview</span>
        </a>

        @if ($user->isSuperAdmin())
          <a href="{{ route('admin.dashboard', ['tab' => 'tenants']) }}"
            class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'tenants' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
            <span>Super Admin (Tenants)</span>
          </a>
        @else
          <a href="{{ route('admin.dashboard', ['tab' => 'devices']) }}"
            class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'devices' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
            <span>Lisensi &amp; Device Key</span>
          </a>
          <a href="{{ route('admin.dashboard', ['tab' => 'transactions']) }}"
            class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'transactions' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
            <span>Transaksi &amp; Ledger</span>
          </a>
        @endif

        <p class="adm-muted text-[10px] font-bold uppercase tracking-wider text-gray-500 px-3 pt-4 mb-2">Media &amp; Akun</p>

        <a href="{{ route('admin.dashboard', ['tab' => 'gallery']) }}"
          class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'gallery' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
          <span>Galeri Foto</span>
        </a>

        @if ($user->isTenant())
          <a href="{{ route('admin.dashboard', ['tab' => 'settings']) }}"
            class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'settings' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
            <span>Pengaturan Booth</span>
          </a>
        @endif

        <a href="{{ route('admin.dashboard', ['tab' => 'pin']) }}"
          class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl transition-all {{ $tab === 'pin' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'adm-nav-inactive text-gray-300 hover:bg-gray-800/60' }}">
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
            @case('transactions') Transaksi &amp; Ledger @break
            @case('gallery') Galeri Foto Cloud @break
            @case('settings') Pengaturan Booth &amp; Pembayaran @break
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
                {{ $tenant->business_name }} • <strong>{{ $tenantStats['totalPhotos'] }} sesi foto</strong> tercatat • Paket: <strong>{{ $tenant->plan_name }}</strong>
              @endif
            </p>
          </div>
          <div class="flex items-center gap-2.5">
            @if ($user->isSuperAdmin())
              <a href="{{ route('admin.dashboard', ['tab' => 'tenants']) }}" class="px-4 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold transition-colors">
                Kelola Tenants
              </a>
            @else
              <a href="{{ route('admin.dashboard', ['tab' => 'devices']) }}" class="px-4 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold transition-colors">
                Cek Lisensi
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
          <form method="POST" action="{{ route('admin.tenants.create') }}" class="grid grid-cols-1 md:grid-cols-3 gap-3">
            @csrf
            <input type="text" name="business_name" required placeholder="Nama Studio / Bisnis" class="adm-input px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700 text-xs" />
            <input type="text" name="name" required placeholder="Nama Pemilik" class="adm-input px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700 text-xs" />
            <input type="email" name="email" required placeholder="Email Login Tenant" class="adm-input px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700 text-xs" />
            <input type="password" name="password" required placeholder="Password (min. 6)" class="adm-input px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700 text-xs" />
            <input type="number" name="max_devices" value="1" min="1" placeholder="Max Mesin" class="adm-input px-3.5 py-2.5 rounded-xl bg-[#161F30] border border-gray-700 text-xs" />
            <button type="submit" class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer">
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
                        {{ $t->plan_name }} • Exp: {{ $t->subscription_expires_at?->format('d M Y') ?? '-' }}
                      </div>
                    </td>
                    <td class="p-4 space-y-1">
                      @foreach ($t->devices as $dev)
                        <div class="font-mono text-[11px] flex items-center gap-2">
                          <span class="text-emerald-400 font-bold">{{ $dev->license_key }}</span>
                          <span class="adm-muted text-gray-500">{{ $dev->machine_fingerprint ? '(Bound)' : '(Bebas)' }}</span>
                        </div>
                      @endforeach
                      <form method="POST" action="{{ route('admin.devices.generate') }}" class="pt-1">
                        @csrf
                        <input type="hidden" name="tenant_id" value="{{ $t->id }}" />
                        <button type="submit" class="text-[11px] font-bold text-indigo-400 hover:underline cursor-pointer">+ Key Baru</button>
                      </form>
                    </td>
                    <td class="p-4">
                      <form method="POST" action="{{ route('admin.tenants.status', $t) }}" class="flex items-center gap-2">
                        @csrf
                        <select name="subscription_status" class="adm-input px-2.5 py-1.5 rounded-lg bg-[#161F30] border border-gray-700 text-xs">
                          @foreach (['ACTIVE', 'TRIAL', 'PAUSED', 'SUSPENDED', 'EXPIRED'] as $st)
                            <option value="{{ $st }}" @selected($t->subscription_status === $st)>{{ $st }}</option>
                          @endforeach
                        </select>
                        <input type="number" name="extend_days" placeholder="+Hari" min="0" class="adm-input w-16 px-2 py-1.5 rounded-lg bg-[#161F30] border border-gray-700 text-xs" />
                        <button type="submit" class="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">Simpan</button>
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
          <div class="flex items-center justify-between">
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
              <div class="adm-subcard p-4 rounded-2xl bg-[#161F30] border border-gray-800 flex items-center justify-between">
                <div>
                  <div class="font-mono text-sm font-extrabold text-emerald-400">{{ $dev->license_key }}</div>
                  <div class="adm-muted text-xs text-gray-400 mt-1">
                    {{ $dev->device_name ?? 'Booth' }} •
                    {{ $dev->machine_fingerprint ? 'Terikat ke PC (' . Str::limit($dev->machine_fingerprint, 16) . ')' : 'Belum diikat ke PC' }}
                  </div>
                </div>
                @if ($user->isTenant() && $dev->machine_fingerprint)
                  <form method="POST" action="{{ route('admin.devices.reset', $dev) }}">
                    @csrf
                    <button type="submit" class="px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30 text-xs font-bold cursor-pointer">
                      Reset PC
                    </button>
                  </form>
                @endif
              </div>
            @endforeach
          </div>
        </div>
      @endif

      {{-- TAB: TRANSACTIONS (TENANT) --}}
      @if ($tab === 'transactions' && ! $user->isSuperAdmin())
        <div class="adm-card rounded-3xl bg-[#111827] border border-gray-800 overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="adm-subcard bg-[#161F30] border-b border-gray-800 text-gray-400 uppercase text-[10px]">
                <tr>
                  <th class="p-4">Order ID</th>
                  <th class="p-4">Provider</th>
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
                    <td class="p-4 font-bold text-emerald-400">Rp {{ number_format($tx->amount, 0, ',', '.') }}</td>
                    <td class="p-4">
                      <span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400">{{ $tx->status }}</span>
                    </td>
                    <td class="p-4 adm-muted text-gray-400">{{ $tx->created_at->format('d M Y H:i') }}</td>
                  </tr>
                @empty
                  <tr><td colspan="5" class="p-8 text-center adm-muted text-gray-400">Belum ada transaksi tercatat.</td></tr>
                @endforelse
              </tbody>
            </table>
          </div>
        </div>
      @endif

      {{-- TAB: GALLERY --}}
      @if ($tab === 'gallery')
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          @forelse ($photos as $photo)
            <div class="adm-card rounded-2xl bg-[#111827] border border-gray-800 overflow-hidden flex flex-col">
              @if ($photo->strip_path)
                <img src="{{ Storage::disk('public')->url($photo->strip_path) }}" alt="Photo" class="w-full h-56 object-contain bg-black p-2" />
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

      {{-- TAB: BOOTH SETTINGS (TENANT ONLY) --}}
      @if ($tab === 'settings' && $user->isTenant())
        @php $pay = data_get($tenant->booth_settings, 'payment', []); @endphp
        <div class="adm-card p-6 rounded-3xl bg-[#111827] border border-gray-800 max-w-2xl space-y-4">
          <h3 class="adm-title text-sm font-bold uppercase tracking-wider">Pengaturan Pembayaran &amp; Tarif Booth</h3>
          <form method="POST" action="{{ route('admin.settings.update') }}" class="space-y-4 text-xs">
            @csrf
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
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
            </div>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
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
            </div>

            <button type="submit" class="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer">
              Simpan Pengaturan
            </button>
          </form>
        </div>

        {{-- Card Uji Koneksi Midtrans Sandbox --}}
        <div class="adm-card p-6 rounded-3xl bg-[#111827] border border-gray-800 max-w-2xl space-y-4">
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
                  Salin URL gambar QR atau buka Simulator QRIS Midtrans Sandbox untuk mensimulasikan pembayaran.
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
  </script>
</body>
</html>
