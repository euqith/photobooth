<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Models\Device;
use App\Models\PhotoHistory;
use App\Models\Tenant;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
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
                'transactions' => collect(),
                'tenantStats' => null,
            ]);
        }

        // Tenant / Operator strictly scoped to their own tenant_id
        $tenant = Tenant::findOrFail($user->tenant_id);
        $devices = Device::where('tenant_id', $tenant->id)->latest()->get();
        $transactions = Transaction::where('tenant_id', $tenant->id)->latest()->limit(100)->get();
        $photos = PhotoHistory::where('tenant_id', $tenant->id)->latest()->limit(60)->get();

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
        ];

        $allowedTabs = ['overview', 'devices', 'transactions', 'gallery', 'pin'];
        if ($user->isTenant()) {
            $allowedTabs[] = 'settings';
        }

        return view('admin.dashboard', [
            'user' => $user,
            'tab' => in_array($tab, $allowedTabs, true) ? $tab : 'overview',
            'summary' => null,
            'tenants' => collect(),
            'photos' => $photos,
            'tenant' => $tenant,
            'devices' => $devices,
            'transactions' => $transactions,
            'tenantStats' => $tenantStats,
        ]);
    }

    public function createTenant(Request $request): RedirectResponse
    {
        abort_unless($request->user()->isSuperAdmin(), 403);

        $validated = $request->validate([
            'business_name' => ['required', 'string', 'max:191'],
            'name' => ['required', 'string', 'max:191'],
            'email' => ['required', 'email', 'max:191', 'unique:users,email'],
            'password' => ['required', 'string', 'min:6'],
            'plan_name' => ['nullable', 'string', 'max:100'],
            'max_devices' => ['nullable', 'integer', 'min:1', 'max:50'],
            'subscription_status' => ['nullable', 'in:TRIAL,ACTIVE'],
            'days' => ['nullable', 'integer', 'min:1', 'max:3650'],
        ]);

        DB::transaction(function () use ($validated) {
            $slug = (Str::slug($validated['business_name']) ?: 'tenant').'-'.Str::lower(Str::random(4));
            $tenant = Tenant::create([
                'uuid' => (string) Str::uuid(),
                'business_name' => $validated['business_name'],
                'slug' => $slug,
                'subscription_status' => $validated['subscription_status'] ?? 'ACTIVE',
                'plan_name' => $validated['plan_name'] ?: 'Pro Monthly',
                'max_devices' => $validated['max_devices'] ?? 1,
                'subscription_expires_at' => now()->addDays($validated['days'] ?? 30),
                'booth_settings' => [
                    'payment' => [
                        'mode' => 'free',
                        'provider' => 'midtrans',
                        'sessionPrice' => 35000,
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
            'extend_days' => ['nullable', 'integer', 'min:0', 'max:3650'],
        ]);

        $updates = ['subscription_status' => $validated['subscription_status']];
        if (! empty($validated['extend_days'])) {
            $base = $tenant->subscription_expires_at && $tenant->subscription_expires_at->isFuture()
                ? $tenant->subscription_expires_at
                : now();
            $updates['subscription_expires_at'] = $base->addDays((int) $validated['extend_days']);
        }

        $tenant->update($updates);

        return redirect()->route('admin.dashboard', ['tab' => 'tenants'])
            ->with('success', "Status tenant {$tenant->business_name} diperbarui.");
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
            'device_name' => $request->input('device_name', 'Booth '.($tenant->devices()->count() + 1)),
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

    public function updateBoothSettings(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isTenant(), 403);

        $tenant = Tenant::findOrFail($user->tenant_id);
        $validated = $request->validate([
            'mode' => ['required', 'in:free,paid'],
            'provider' => ['required', 'in:sandbox,midtrans,xendit'],
            'sessionPrice' => ['required', 'integer', 'min:0'],
            'midtransServerKey' => ['nullable', 'string', 'max:191'],
            'midtransClientKey' => ['nullable', 'string', 'max:191'],
            'midtransMerchantId' => ['nullable', 'string', 'max:191'],
        ]);

        $settings = $tenant->booth_settings ?? [];
        $settings['payment'] = [
            'mode' => $validated['mode'],
            'provider' => $validated['provider'],
            'sessionPrice' => (int) $validated['sessionPrice'],
            'midtransServerKey' => $validated['midtransServerKey'] ?? '',
            'midtransClientKey' => $validated['midtransClientKey'] ?? '',
            'midtransMerchantId' => $validated['midtransMerchantId'] ?? '',
        ];

        $tenant->update(['booth_settings' => $settings]);

        return redirect()->route('admin.dashboard', ['tab' => 'settings'])
            ->with('success', 'Pengaturan booth & pembayaran berhasil disimpan.');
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
}
