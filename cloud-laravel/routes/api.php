<?php

use App\Http\Controllers\Api\V1\DeviceAuthController;
use App\Http\Controllers\Api\V1\PhotoUploadController;
use App\Http\Controllers\Api\V1\TransactionController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', fn () => response()->json([
        'ok' => true,
        'app' => 'PhotoEZ Laravel Cloud API',
        'laravel' => app()->version(),
    ]));

    // Electron Kiosk Device Authentication
    Route::post('/auth/device', [DeviceAuthController::class, 'authenticate']);

    // Protected Kiosk Device Endpoints (Sanctum Bearer Token)
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/device/settings', [DeviceAuthController::class, 'settings']);
        Route::post('/device/settings', [DeviceAuthController::class, 'updateSettings']);
        Route::get('/templates', function (\Illuminate\Http\Request $request) {
            $device = $request->user();
            $templates = \App\Models\StripTemplate::where('tenant_id', $device->tenant_id)
                ->where('is_active', true)
                ->latest()
                ->get()
                ->map(fn ($t) => [
                    'id' => $t->id,
                    'title' => $t->title,
                    'strip_count' => $t->strip_count,
                    'pose_count' => $t->pose_count,
                    'image_url' => \Illuminate\Support\Facades\Storage::disk('public')->url($t->image_path),
                ]);

            return response()->json(['success' => true, 'templates' => $templates]);
        });
        Route::post('/transactions/create', [TransactionController::class, 'store']);
        Route::post('/photos/upload', [PhotoUploadController::class, 'store']);
    });
});
