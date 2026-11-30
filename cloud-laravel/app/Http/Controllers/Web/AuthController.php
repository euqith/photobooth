<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Models\Device;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\View\View;

class AuthController extends Controller
{
    public function showLogin(): View|RedirectResponse
    {
        if (Auth::check()) {
            return redirect()->route('admin.dashboard');
        }

        return view('auth.login');
    }

    public function login(Request $request): RedirectResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        if (! Auth::attempt($credentials, $request->boolean('remember'))) {
            return back()
                ->withInput($request->only('email'))
                ->withErrors(['email' => 'Email atau password salah.']);
        }

        /** @var User $user */
        $user = Auth::user();
        if (! $user->is_active) {
            Auth::logout();

            return back()->withErrors(['email' => 'Akun Anda dinonaktifkan. Hubungi administrator.']);
        }

        $request->session()->regenerate();

        return redirect()->intended(route('admin.dashboard'));
    }

    public function showRegister(): View|RedirectResponse
    {
        if (Auth::check()) {
            return redirect()->route('admin.dashboard');
        }

        return view('auth.register');
    }

    public function register(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:191'],
            'business_name' => ['required', 'string', 'max:191'],
            'email' => ['required', 'email', 'max:191', 'unique:users,email'],
            'password' => ['required', 'string', 'min:6', 'confirmed'],
        ]);

        $user = DB::transaction(function () use ($validated) {
            $slugBase = Str::slug($validated['business_name']) ?: 'studio';
            $slug = $slugBase.'-'.Str::lower(Str::random(4));

            $tenant = Tenant::create([
                'uuid' => (string) Str::uuid(),
                'business_name' => $validated['business_name'],
                'slug' => $slug,
                'subscription_status' => 'TRIAL',
                'plan_name' => 'Trial 14 Hari',
                'max_devices' => 1,
                'subscription_expires_at' => now()->addDays(14),
                'booth_settings' => [
                    'payment' => [
                        'mode' => 'free',
                        'provider' => 'midtrans',
                        'sessionPrice' => 35000,
                        'midtransServerKey' => '',
                        'midtransClientKey' => '',
                        'midtransMerchantId' => '',
                    ],
                ],
            ]);

            $user = User::create([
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
                'device_name' => 'Booth Utama',
                'is_active' => true,
            ]);

            return $user;
        });

        Auth::login($user);
        $request->session()->regenerate();

        return redirect()->route('admin.dashboard')->with('success', 'Pendaftaran berhasil! Masa trial 14 hari Anda sudah aktif.');
    }

    public function logout(Request $request): RedirectResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('landing');
    }
}
