<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Device;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DeviceAuthController extends Controller
{
    public function authenticate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'license_key' => ['required', 'string', 'max:64'],
            'machine_fingerprint' => ['required', 'string', 'max:128'],
            'device_name' => ['nullable', 'string', 'max:191'],
            'app_version' => ['nullable', 'string', 'max:32'],
        ]);

        $device = Device::with('tenant')
            ->where('license_key', trim($validated['license_key']))
            ->first();

        if (! $device || ! $device->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'License key tidak valid atau perangkat dinonaktifkan.',
            ], 401);
        }

        $tenant = $device->tenant;
        if (! $tenant || ! $tenant->isSubscriptionValid()) {
            return response()->json([
                'success' => false,
                'message' => 'Langganan tenant tidak aktif atau sudah berakhir.',
                'subscription_status' => $tenant?->subscription_status,
            ], 403);
        }

        if ($device->machine_fingerprint && $device->machine_fingerprint !== $validated['machine_fingerprint']) {
            return response()->json([
                'success' => false,
                'message' => 'License key sudah terikat ke perangkat PC lain.',
            ], 403);
        }

        $device->forceFill([
            'machine_fingerprint' => $device->machine_fingerprint ?: $validated['machine_fingerprint'],
            'device_name' => $validated['device_name'] ?? $device->device_name,
            'app_version' => $validated['app_version'] ?? $device->app_version,
            'bound_at' => $device->bound_at ?: now(),
            'last_heartbeat_at' => now(),
        ])->save();

        // Issue fresh Sanctum token for this Kiosk device
        $device->tokens()->where('name', 'kiosk-device')->delete();
        $token = $device->createToken('kiosk-device', ['device:sync'])->plainTextToken;

        return response()->json([
            'success' => true,
            'token' => $token,
            'device' => [
                'id' => $device->id,
                'license_key' => $device->license_key,
                'device_name' => $device->device_name,
                'bound_at' => $device->bound_at?->toIso8601String(),
            ],
            'tenant' => [
                'id' => $tenant->id,
                'uuid' => $tenant->uuid,
                'business_name' => $tenant->business_name,
                'plan_name' => $tenant->plan_name,
                'subscription_status' => $tenant->subscription_status,
                'subscription_expires_at' => $tenant->subscription_expires_at?->toIso8601String(),
            ],
            'booth_settings' => $tenant->booth_settings ?? new \stdClass(),
        ]);
    }

    public function settings(Request $request): JsonResponse
    {
        /** @var Device $device */
        $device = $request->user();
        $tenant = $device->tenant;

        if (! $device->is_active || ! $tenant || ! $tenant->isSubscriptionValid()) {
            return response()->json([
                'success' => false,
                'message' => 'Akses perangkat atau langganan tenant tidak aktif.',
            ], 403);
        }

        $device->update(['last_heartbeat_at' => now()]);

        return response()->json([
            'success' => true,
            'tenant' => [
                'id' => $tenant->id,
                'business_name' => $tenant->business_name,
                'plan_name' => $tenant->plan_name,
                'subscription_status' => $tenant->subscription_status,
                'subscription_expires_at' => $tenant->subscription_expires_at?->toIso8601String(),
            ],
            'booth_settings' => $tenant->booth_settings ?? new \stdClass(),
        ]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        /** @var Device $device */
        $device = $request->user();
        $tenant = $device->tenant;

        if (! $device->is_active || ! $tenant || ! $tenant->isSubscriptionValid()) {
            return response()->json([
                'success' => false,
                'message' => 'Akses perangkat atau langganan tenant tidak aktif.',
            ], 403);
        }

        $current = $tenant->booth_settings ?? [];
        $incomingPayment = $request->input('payment');
        $incomingKiosk = $request->input('kiosk');

        if (is_array($incomingPayment)) {
            $current['payment'] = array_merge($current['payment'] ?? [], $incomingPayment);
        }
        if (is_array($incomingKiosk)) {
            $current['kiosk'] = array_merge($current['kiosk'] ?? [], $incomingKiosk);
        }

        $tenant->update(['booth_settings' => $current]);
        $device->update(['last_heartbeat_at' => now()]);

        return response()->json([
            'success' => true,
            'booth_settings' => $tenant->booth_settings ?? new \stdClass(),
        ]);
    }
}
