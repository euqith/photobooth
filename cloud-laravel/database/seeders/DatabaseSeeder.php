<?php

namespace Database\Seeders;

use App\Models\Device;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Super Admin (Owner PhotoEZ)
        User::updateOrCreate(
            ['email' => 'owner@photoez.id'],
            [
                'tenant_id' => null,
                'name' => 'Owner PhotoEZ',
                'role' => 'super_admin',
                'password' => Hash::make('admin123'),
                'admin_pin_hash' => Hash::make('1234'),
                'is_active' => true,
            ]
        );

        // Sample Tenant for local testing
        $tenant = Tenant::firstOrCreate(
            ['slug' => 'demo-photobooth'],
            [
                'uuid' => (string) Str::uuid(),
                'business_name' => 'Demo Photobooth Studio',
                'subscription_status' => 'ACTIVE',
                'plan_name' => 'Pro Monthly',
                'max_devices' => 3,
                'subscription_expires_at' => now()->addDays(30),
                'booth_settings' => [
                    'payment' => [
                        'mode' => 'paid',
                        'provider' => 'midtrans',
                        'sessionPrice' => 35000,
                        'midtransServerKey' => '',
                        'midtransClientKey' => '',
                        'midtransMerchantId' => '',
                    ],
                ],
            ]
        );

        User::updateOrCreate(
            ['email' => 'demo@photoez.id'],
            [
                'tenant_id' => $tenant->id,
                'name' => 'Demo Tenant',
                'role' => 'tenant',
                'password' => Hash::make('demo123'),
                'admin_pin_hash' => Hash::make('1234'),
                'is_active' => true,
            ]
        );

        Device::firstOrCreate(
            ['license_key' => 'PEZ-DEMO-2026-0001'],
            [
                'tenant_id' => $tenant->id,
                'device_name' => 'Booth Demo 01',
                'is_active' => true,
            ]
        );
    }
}
