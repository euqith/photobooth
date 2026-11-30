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
        Route::post('/transactions/create', [TransactionController::class, 'store']);
        Route::post('/photos/upload', [PhotoUploadController::class, 'store']);
    });
});
