<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Models\Device;
use App\Models\PhotoHistory;
use App\Models\StripTemplate;
use App\Models\Tenant;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\View\View;

class AdminDashboardController extends Controller
{
    public function index(Request $request): View
    {
        /** @var User $user */
        $user = $request->user();
        $tab = $request->query('tab', 'overview');

        if ($user->isSuperAdmin()) {
            $tenants = Tenant::with(['users', 'devices'])->latest()->get();
            $photos = PhotoHistory::with('tenant')->latest()->limit(60)->get();

            $summary = [
                'totalTenants' => $tenants->count(),
                'activeTenants' => $tenants->whereIn('subscription_status', ['ACTIVE', 'TRIAL'])->count(),
                'totalDevices' => Device::count(),
                'boundDevices' => Device::whereNotNull('machine_fingerprint')->count(),
                'totalPhotos' => PhotoHistory::count(),
            ];

            return view('admin.dashboard', [
                'user' => $user,
                'tab' => in_array($tab, ['overview', 'tenants', 'gallery', 'pin'], true) ? $tab : 'overview',
                'summary' => $summary,
                'tenants' => $tenants,
                'photos' => $photos,
                'tenant' => null,
                'devices' => collect(),
                'templates' => collect(),
                'transactions' => collect(),
                'operators' => collect(),
                'tenantStats' => null,
            ]);
        }

        // Tenant / Operator strictly scoped to their own tenant_id
        $tenant = Tenant::findOrFail($user->tenant_id);
        $devices = Device::where('tenant_id', $tenant->id)->latest()->get();
        $templates = StripTemplate::where('tenant_id', $tenant->id)->latest()->get();
        $operators = User::where('tenant_id', $tenant->id)->where('role', 'operator')->latest()->get();

        $txQuery = Transaction::where('tenant_id', $tenant->id)->latest();
        if ($request->filled('tx_status') && $request->query('tx_status') !== 'ALL') {
            $txQuery->where('status', $request->query('tx_status'));
        }
        if ($request->filled('tx_search')) {
            $search = trim((string) $request->query('tx_search'));
            $txQuery->where(function ($q) use ($search) {
                $q->where('order_id', 'like', "%{$search}%")
                    ->orWhere('voucher_code', 'like', "%{$search}%");
            });
        }
        $transactions = $txQuery->limit(100)->get();

        $photoQuery = PhotoHistory::where('tenant_id', $tenant->id)->latest();
        if ($request->filled('photo_search')) {
            $photoSearch = trim((string) $request->query('photo_search'));
            $photoQuery->where('session_uid', 'like', "%{$photoSearch}%");
        }
        if ($request->query('photo_filter') === 'BOOMERANG') {
            $photoQuery->whereNotNull('boomerang_path');
        }
        $photos = $photoQuery->limit(60)->get();

        $todayPaid = Transaction::where('tenant_id', $tenant->id)
            ->whereDate('created_at', today())
            ->where('status', 'PAID');

        $tenantStats = [
            'todayOmset' => (int) (clone $todayPaid)->sum('amount'),
            'paidCount' => (int) (clone $todayPaid)->count(),
            'voucherCount' => (int) Transaction::where('tenant_id', $tenant->id)
                ->whereDate('created_at', today())
                ->where('status', 'VOUCHER')
                ->count(),
            'sessionPrice' => (int) data_get($tenant->booth_settings, 'payment.sessionPrice', 35000),
            'provider' => strtoupper((string) data_get($tenant->booth_settings, 'payment.provider', 'midtrans')),
            'paymentMode' => (string) data_get($tenant->booth_settings, 'payment.mode', 'free'),
            'totalPhotos' => PhotoHistory::where('tenant_id', $tenant->id)->count(),
            'activeTemplates' => $templates->where('is_active', true)->count(),
        ];

        $allowedTabs = ['overview', 'devices', 'templates', 'transactions', 'gallery', 'pin'];
        if ($user->isTenant()) {
            $allowedTabs = array_merge($allowedTabs, ['settings', 'hardware', 'operators']);
        }

        return view('admin.dashboard', [
            'user' => $user,
            'tab' => in_array($tab, $allowedTabs, true) ? $tab : 'overview',
            'summary' => null,
            'tenants' => collect(),
            'photos' => $photos,
            'tenant' => $tenant,
            'devices' => $devices,
            'templates' => $templates,
            'transactions' => $transactions,
            'operators' => $operators,
            'tenantStats' => $tenantStats,
        ]);
    }

    private function resolveExpiryFromPreset(string $preset, ?string $customDate = null, ?Carbon $base = null): array
    {
        $start = $base && $base->isFuture() ? $base->copy() : now();

        return match ($preset) {
            'EVENT_1D' => ['expires_at' => $start->addDay(), 'plan_name' => 'Event 1 Hari'],
            'EVENT_3D' => ['expires_at' => $start->addDays(3), 'plan_name' => 'Event 3 Hari'],
            'WEEKLY_7D' => ['expires_at' => $start->addDays(7), 'plan_name' => 'Mingguan (7 Hari)'],
            'MONTHLY_1M' => ['expires_at' => $start->addMonth(), 'plan_name' => 'Pro Monthly (1 Bulan)'],
            'QUARTERLY_3M' => ['expires_at' => $start->addMonths(3), 'plan_name' => 'Pro Quarterly (3 Bulan)'],
            'SEMIANNUAL_6M' => ['expires_at' => $start->addMonths(6), 'plan_name' => 'Pro Semi-Annual (6 Bulan)'],
            'YEARLY_1Y' => ['expires_at' => $start->addYear(), 'plan_name' => 'Pro Yearly (1 Tahun)'],
            'LIFETIME' => ['expires_at' => null, 'plan_name' => 'Lifetime'],
            'CUSTOM' => [
                'expires_at' => $customDate ? Carbon::parse($customDate)->endOfDay() : $start->addMonth(),
                'plan_name' => 'Custom',
            ],
            default => ['expires_at' => $start->addMonth(), 'plan_name' => 'Pro Monthly (1 Bulan)'],
        };
    }

    public function createTenant(Request $request): RedirectResponse
    {
        abort_unless($request->user()->isSuperAdmin(), 403);

        $validated = $request->validate([
            'business_name' => ['required', 'string', 'max:191'],
            'name' => ['required', 'string', 'max:191'],
            'email' => ['required', 'email', 'max:191', 'unique:users,email'],
            'password' => ['required', 'string', 'min:6'],
            'max_devices' => ['nullable', 'integer', 'min:1', 'max:50'],
            'subscription_status' => ['nullable', 'in:TRIAL,ACTIVE'],
            'preset' => ['nullable', 'in:EVENT_1D,EVENT_3D,WEEKLY_7D,MONTHLY_1M,QUARTERLY_3M,SEMIANNUAL_6M,YEARLY_1Y,LIFETIME,CUSTOM'],
            'custom_expires_at' => ['nullable', 'date'],
        ]);

        $resolved = $this->resolveExpiryFromPreset(
            $validated['preset'] ?? 'MONTHLY_1M',
            $validated['custom_expires_at'] ?? null
        );

        DB::transaction(function () use ($validated, $resolved) {
            $slug = (Str::slug($validated['business_name']) ?: 'tenant').'-'.Str::lower(Str::random(4));
            $tenant = Tenant::create([
                'uuid' => (string) Str::uuid(),
                'business_name' => $validated['business_name'],
                'slug' => $slug,
                'subscription_status' => $validated['subscription_status'] ?? 'ACTIVE',
                'plan_name' => $resolved['plan_name'],
                'max_devices' => $validated['max_devices'] ?? 1,
                'subscription_expires_at' => $resolved['expires_at'],
                'booth_settings' => [
                    'payment' => [
                        'mode' => 'free',
                        'provider' => 'midtrans',
                        'sessionPrice' => 35000,
                        'qrisTimeoutSeconds' => 180,
                        'vouchers' => [],
                    ],
                ],
            ]);

            User::create([
                'tenant_id' => $tenant->id,
                'name' => $validated['name'],
                'email' => $validated['email'],
                'role' => 'tenant',
                'password' => Hash::make($validated['password']),
                'admin_pin_hash' => Hash::make('1234'),
                'is_active' => true,
            ]);

            Device::create([
                'tenant_id' => $tenant->id,
                'license_key' => 'PEZ-'.strtoupper(Str::random(4)).'-'.strtoupper(Str::random(4)).'-'.strtoupper(Str::random(4)),
                'device_name' => 'Booth 01',
                'is_active' => true,
            ]);
        });

        return redirect()->route('admin.dashboard', ['tab' => 'tenants'])
            ->with('success', 'Tenant baru dan License Key awal berhasil dibuat.');
    }

    public function updateTenantStatus(Request $request, Tenant $tenant): RedirectResponse
    {
        abort_unless($request->user()->isSuperAdmin(), 403);

        $validated = $request->validate([
            'subscription_status' => ['required', 'in:TRIAL,ACTIVE,PAUSED,SUSPENDED,EXPIRED'],
            'max_devices' => ['nullable', 'integer', 'min:1', 'max:50'],
            'expiry_action' => ['nullable', 'in:KEEP,EVENT_1D,EVENT_3D,WEEKLY_7D,MONTHLY_1M,QUARTERLY_3M,SEMIANNUAL_6M,YEARLY_1Y,LIFETIME,CUSTOM'],
            'custom_expires_at' => ['nullable', 'date'],
        ]);

        $newStatus = $validated['subscription_status'];
        $updates = ['subscription_status' => $newStatus];

        if (! empty($validated['max_devices'])) {
            $updates['max_devices'] = (int) $validated['max_devices'];
        }

        // Freeze / Resume remaining time when switching PAUSED <-> ACTIVE
        if ($newStatus === 'PAUSED' && $tenant->subscription_status !== 'PAUSED') {
            $updates['paused_at'] = now();
            $updates['remaining_ms_when_paused'] = $tenant->subscription_expires_at
                ? max(0, now()->diffInMilliseconds($tenant->subscription_expires_at, false))
                : null;
        } elseif ($newStatus === 'ACTIVE' && $tenant->subscription_status === 'PAUSED') {
            if (! is_null($tenant->remaining_ms_when_paused)) {
                $updates['subscription_expires_at'] = now()->addMilliseconds((int) $tenant->remaining_ms_when_paused);
            }
            $updates['paused_at'] = null;
            $updates['remaining_ms_when_paused'] = null;
        }

        $action = $validated['expiry_action'] ?? 'KEEP';
        if ($action !== 'KEEP') {
            $resolved = $this->resolveExpiryFromPreset(
                $action,
                $validated['custom_expires_at'] ?? null,
                $tenant->subscription_expires_at
            );
            $updates['subscription_expires_at'] = $resolved['expires_at'];
            $updates['plan_name'] = $resolved['plan_name'];
            $updates['paused_at'] = null;
            $updates['remaining_ms_when_paused'] = null;
        }

        $tenant->update($updates);

        return redirect()->route('admin.dashboard', ['tab' => 'tenants'])
            ->with('success', "Pengaturan tenant {$tenant->business_name} diperbarui.");
    }

    public function generateDeviceKey(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_if($user->isOperator(), 403);

        $tenantId = $user->isSuperAdmin()
            ? (int) $request->validate(['tenant_id' => ['required', 'exists:tenants,id']])['tenant_id']
            : $user->tenant_id;

        $tenant = Tenant::findOrFail($tenantId);
        if (! $user->isSuperAdmin() && $tenant->devices()->count() >= $tenant->max_devices) {
            return back()->withErrors(['device' => "Kuota perangkat maksimal ({$tenant->max_devices} mesin) sudah penuh."]);
        }

        $key = 'PEZ-'.strtoupper(Str::random(4)).'-'.strtoupper(Str::random(4)).'-'.strtoupper(Str::random(4));
        Device::create([
            'tenant_id' => $tenant->id,
            'license_key' => $key,
            'device_name' => $request->input('device_name') ?: 'Booth '.($tenant->devices()->count() + 1),
            'is_active' => true,
        ]);

        $tab = $user->isSuperAdmin() ? 'tenants' : 'devices';

        return redirect()->route('admin.dashboard', ['tab' => $tab])
            ->with('success', "License Key baru dibuat: {$key}");
    }

    public function resetDeviceBinding(Request $request, Device $device): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isSuperAdmin() || ($user->isTenant() && $device->tenant_id === $user->tenant_id), 403);

        $device->update([
            'machine_fingerprint' => null,
            'bound_at' => null,
        ]);

        return back()->with('success', "Binding perangkat untuk key {$device->license_key} berhasil di-reset.");
    }

    public function toggleDevice(Request $request, Device $device): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isSuperAdmin() || ($user->isTenant() && $device->tenant_id === $user->tenant_id), 403);

        $device->update(['is_active' => ! $device->is_active]);

        return back()->with('success', "Status key {$device->license_key} berhasil diubah.");
    }

    public function uploadTemplate(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isTenant(), 403);

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:191'],
            'strip_count' => ['required', 'integer', 'in:1,2'],
            'pose_count' => ['required', 'integer', 'min:1', 'max:10'],
            'template_file' => ['required', 'file', 'mimes:png', 'max:15360'],
        ], [
            'template_file.mimes' => 'File template strip wajib berformat PNG.',
            'template_file.max' => 'Ukuran file PNG maksimal 15 MB.',
        ]);

        $path = $request->file('template_file')->store("tenants/{$user->tenant_id}/templates", 'public');
        self::convertChromaKeyToTransparent(Storage::disk('public')->path($path));

        StripTemplate::create([
            'tenant_id' => $user->tenant_id,
            'title' => $validated['title'],
            'image_path' => $path,
            'strip_count' => (int) $validated['strip_count'],
            'pose_count' => (int) $validated['pose_count'],
            'is_active' => true,
        ]);

        return redirect()->route('admin.dashboard', ['tab' => 'templates'])
            ->with('success', "Template \"{$validated['title']}\" ({$validated['strip_count']} Strip • {$validated['pose_count']} Pose) berhasil diunggah.");
    }

    public function updateTemplateConfig(Request $request, StripTemplate $template): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isTenant() && $template->tenant_id === $user->tenant_id, 403);

        $validated = $request->validate([
            'strip_count' => ['required', 'integer', 'in:1,2'],
            'pose_count' => ['required', 'integer', 'min:1', 'max:10'],
        ]);

        $template->update([
            'strip_count' => (int) $validated['strip_count'],
            'pose_count' => (int) $validated['pose_count'],
        ]);

        return redirect()->route('admin.dashboard', ['tab' => 'templates'])
            ->with('success', "Pengaturan strip/pose template \"{$template->title}\" diperbarui.");
    }

    public function toggleTemplate(Request $request, StripTemplate $template): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isTenant() && $template->tenant_id === $user->tenant_id, 403);

        $template->update(['is_active' => ! $template->is_active]);

        return redirect()->route('admin.dashboard', ['tab' => 'templates'])
            ->with('success', "Status template \"{$template->title}\" diperbarui.");
    }

    public function deleteTemplate(Request $request, StripTemplate $template): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isTenant() && $template->tenant_id === $user->tenant_id, 403);

        if ($template->image_path) {
            Storage::disk('public')->delete($template->image_path);
        }
        $template->delete();

        return redirect()->route('admin.dashboard', ['tab' => 'templates'])
            ->with('success', 'Template strip berhasil dihapus permanen.');
    }

    public function updateBoothSettings(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isTenant(), 403);

        $tenant = Tenant::findOrFail($user->tenant_id);
        $validated = $request->validate([
            'mode' => ['required', 'in:free,paid'],
            'provider' => ['required', 'in:sandbox,midtrans,xendit'],
            'sessionPrice' => ['required', 'integer', 'min:0'],
            'qrisTimeoutSeconds' => ['nullable', 'integer', 'min:30', 'max:900'],
            'midtransServerKey' => ['nullable', 'string', 'max:191'],
            'midtransClientKey' => ['nullable', 'string', 'max:191'],
            'midtransMerchantId' => ['nullable', 'string', 'max:191'],
            'xenditApiKey' => ['nullable', 'string', 'max:191'],
        ]);

        $settings = $tenant->booth_settings ?? [];
        $existingVouchers = data_get($settings, 'payment.vouchers', []);

        $settings['payment'] = [
            'mode' => $validated['mode'],
            'provider' => $validated['provider'],
            'sessionPrice' => (int) $validated['sessionPrice'],
            'qrisTimeoutSeconds' => (int) ($validated['qrisTimeoutSeconds'] ?? 180),
            'midtransServerKey' => $validated['midtransServerKey'] ?? '',
            'midtransClientKey' => $validated['midtransClientKey'] ?? '',
            'midtransMerchantId' => $validated['midtransMerchantId'] ?? '',
            'xenditApiKey' => $validated['xenditApiKey'] ?? '',
            'vouchers' => is_array($existingVouchers) ? $existingVouchers : [],
        ];

        $tenant->update(['booth_settings' => $settings]);

        return redirect()->route('admin.dashboard', ['tab' => 'settings'])
            ->with('success', 'Pengaturan booth & pembayaran berhasil disimpan.');
    }

    public function addVoucher(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isTenant(), 403);

        $validated = $request->validate([
            'code' => ['required', 'string', 'max:32'],
            'type' => ['required', 'in:percentage,fixed'],
            'value' => ['required', 'integer', 'min:1'],
            'label' => ['nullable', 'string', 'max:100'],
        ]);

        if ($validated['type'] === 'percentage' && $validated['value'] > 100) {
            return back()->withErrors(['voucher' => 'Diskon persentase maksimal 100%.']);
        }

        $tenant = Tenant::findOrFail($user->tenant_id);
        $settings = $tenant->booth_settings ?? [];
        $vouchers = collect(data_get($settings, 'payment.vouchers', []))
            ->reject(fn ($v) => strtoupper((string) ($v['code'] ?? '')) === strtoupper(trim($validated['code'])))
            ->values()
            ->all();

        $vouchers[] = [
            'code' => strtoupper(trim($validated['code'])),
            'type' => $validated['type'],
            'value' => (int) $validated['value'],
            'label' => trim((string) ($validated['label'] ?? '')),
        ];

        data_set($settings, 'payment.vouchers', $vouchers);
        $tenant->update(['booth_settings' => $settings]);

        return redirect()->route('admin.dashboard', ['tab' => 'settings'])
            ->with('success', 'Voucher diskon '.strtoupper(trim($validated['code'])).' berhasil ditambahkan.');
    }

    public function deleteVoucher(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isTenant(), 403);

        $code = strtoupper(trim((string) $request->input('code')));
        $tenant = Tenant::findOrFail($user->tenant_id);
        $settings = $tenant->booth_settings ?? [];
        $vouchers = collect(data_get($settings, 'payment.vouchers', []))
            ->reject(fn ($v) => strtoupper((string) ($v['code'] ?? '')) === $code)
            ->values()
            ->all();

        data_set($settings, 'payment.vouchers', $vouchers);
        $tenant->update(['booth_settings' => $settings]);

        return redirect()->route('admin.dashboard', ['tab' => 'settings'])
            ->with('success', "Voucher {$code} berhasil dihapus.");
    }

    public function updateHardwareSettings(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isTenant(), 403);

        $validated = $request->validate([
            'cameraProvider' => ['required', 'in:gphoto2,edsdk,mock'],
            'countdownSeconds' => ['required', 'integer', 'in:3,5,10'],
            'maxRetakes' => ['required', 'integer', 'min:0', 'max:5'],
            'printerDryRun' => ['nullable', 'boolean'],
            'boomerangEnabled' => ['nullable', 'boolean'],
        ]);

        $tenant = Tenant::findOrFail($user->tenant_id);
        $settings = $tenant->booth_settings ?? [];
        $settings['kiosk'] = [
            'cameraProvider' => $validated['cameraProvider'],
            'countdownSeconds' => (int) $validated['countdownSeconds'],
            'maxRetakes' => (int) $validated['maxRetakes'],
            'printerDryRun' => $request->boolean('printerDryRun'),
            'boomerangEnabled' => $request->boolean('boomerangEnabled'),
        ];

        $tenant->update(['booth_settings' => $settings]);

        return redirect()->route('admin.dashboard', ['tab' => 'hardware'])
            ->with('success', 'Pengaturan hardware & kiosk berhasil disimpan.');
    }

    public function createOperator(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isTenant(), 403);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:191'],
            'email' => ['required', 'email', 'max:191', 'unique:users,email'],
            'password' => ['required', 'string', 'min:6'],
        ]);

        User::create([
            'tenant_id' => $user->tenant_id,
            'name' => $validated['name'],
            'email' => $validated['email'],
            'role' => 'operator',
            'password' => Hash::make($validated['password']),
            'admin_pin_hash' => Hash::make('1234'),
            'is_active' => true,
        ]);

        return redirect()->route('admin.dashboard', ['tab' => 'operators'])
            ->with('success', "Akun operator {$validated['name']} berhasil dibuat.");
    }

    public function toggleOperator(Request $request, User $operator): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isTenant() && $operator->tenant_id === $user->tenant_id && $operator->isOperator(), 403);

        $operator->update(['is_active' => ! $operator->is_active]);

        return redirect()->route('admin.dashboard', ['tab' => 'operators'])
            ->with('success', "Status operator {$operator->name} diperbarui.");
    }

    public function testMidtrans(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isTenant(), 403);

        $tenant = Tenant::findOrFail($user->tenant_id);
        $serverKey = trim((string) data_get($tenant->booth_settings, 'payment.midtransServerKey', ''));
        $sessionPrice = max(1000, (int) data_get($tenant->booth_settings, 'payment.sessionPrice', 35000));

        if ($serverKey === '') {
            return redirect()->route('admin.dashboard', ['tab' => 'settings'])
                ->withErrors(['midtrans' => 'Isi dan simpan Midtrans Server Key (Sandbox) terlebih dahulu sebelum melakukan tes koneksi.']);
        }

        $testOrderId = 'TEST-'.strtoupper(Str::random(8));

        try {
            $response = Http::withBasicAuth($serverKey, '')
                ->acceptJson()
                ->timeout(15)
                ->post('https://api.sandbox.midtrans.com/v2/charge', [
                    'payment_type' => 'qris',
                    'transaction_details' => [
                        'order_id' => $testOrderId,
                        'gross_amount' => $sessionPrice,
                    ],
                ]);

            $payload = $response->json() ?? [];
            $statusCode = (string) ($payload['status_code'] ?? '');

            if (! $response->successful() || ! in_array($statusCode, ['200', '201'], true)) {
                $msg = $payload['status_message'] ?? 'Server Key Sandbox tidak valid atau ditolak Midtrans.';

                return redirect()->route('admin.dashboard', ['tab' => 'settings'])
                    ->withErrors(['midtrans' => "Midtrans Sandbox gagal ({$statusCode}): {$msg}"]);
            }

            $qrImageUrl = collect($payload['actions'] ?? [])
                ->firstWhere('name', 'generate-qr-code')['url'] ?? null;

            return redirect()->route('admin.dashboard', ['tab' => 'settings'])
                ->with('success', "Koneksi Midtrans Sandbox berhasil! QRIS uji coba dibuat ({$testOrderId}).")
                ->with('midtrans_test', [
                    'order_id' => $testOrderId,
                    'amount' => $sessionPrice,
                    'qr_image_url' => $qrImageUrl,
                    'qr_string' => $payload['qr_string'] ?? null,
                ]);
        } catch (\Throwable $e) {
            return redirect()->route('admin.dashboard', ['tab' => 'settings'])
                ->withErrors(['midtrans' => 'Gagal menghubungi Midtrans Sandbox: '.$e->getMessage()]);
        }
    }

    public function updatePin(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'new_pin' => ['required', 'regex:/^\d{4,8}$/'],
            'confirm_pin' => ['required', 'same:new_pin'],
        ], [
            'new_pin.regex' => 'PIN harus berupa 4 hingga 8 digit angka.',
            'confirm_pin.same' => 'Konfirmasi PIN tidak cocok.',
        ]);

        $request->user()->update([
            'admin_pin_hash' => Hash::make($validated['new_pin']),
        ]);

        return redirect()->route('admin.dashboard', ['tab' => 'pin'])
            ->with('success', 'PIN akun Anda berhasil diperbarui.');
    }

    public static function convertChromaKeyToTransparent(string $absolutePngPath): void
    {
        if (! function_exists('imagecreatefrompng') || ! is_file($absolutePngPath)) {
            return;
        }

        $img = @imagecreatefrompng($absolutePngPath);
        if (! $img) {
            return;
        }

        if (function_exists('imagepalettetotruecolor')) {
            @imagepalettetotruecolor($img);
        }
        imagealphablending($img, false);
        imagesavealpha($img, true);

        $width = imagesx($img);
        $height = imagesy($img);
        $transparent = imagecolorallocatealpha($img, 0, 0, 0, 127);

        for ($y = 0; $y < $height; $y++) {
            for ($x = 0; $x < $width; $x++) {
                $rgba = imagecolorat($img, $x, $y);
                $r = ($rgba >> 16) & 0xFF;
                $g = ($rgba >> 8) & 0xFF;
                $b = $rgba & 0xFF;

                if ($g > 120 && ($g - $r) > 40 && ($g - $b) > 40) {
                    imagesetpixel($img, $x, $y, $transparent);
                }
            }
        }

        imagepng($img, $absolutePngPath, 6);
        imagedestroy($img);
    }
}
