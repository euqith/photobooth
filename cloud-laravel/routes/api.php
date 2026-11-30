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
                ->latest()
                ->get()
                ->map(fn ($t) => [
                    'id' => $t->id,
                    'local_id' => $t->local_id,
                    'title' => $t->title,
                    'strip_count' => $t->strip_count,
                    'pose_count' => $t->pose_count,
                    'is_active' => (bool) $t->is_active,
                    'image_url' => \Illuminate\Support\Facades\Storage::disk('public')->url($t->image_path),
                ]);

            return response()->json(['success' => true, 'templates' => $templates]);
        });
        Route::post('/templates/sync', function (\Illuminate\Http\Request $request) {
            $device = $request->user();
            $validated = $request->validate([
                'local_id' => ['required', 'string', 'max:100'],
                'title' => ['required', 'string', 'max:191'],
                'strip_count' => ['required', 'integer', 'in:1,2'],
                'pose_count' => ['required', 'integer', 'min:1', 'max:10'],
                'is_active' => ['nullable', 'boolean'],
                'template_file' => ['nullable', 'file', 'mimes:png', 'max:15360'],
            ]);

            $existing = \App\Models\StripTemplate::where('tenant_id', $device->tenant_id)
                ->where('local_id', $validated['local_id'])
                ->first();

            $imagePath = $existing?->image_path;
            if ($request->hasFile('template_file')) {
                $imagePath = $request->file('template_file')->store("tenants/{$device->tenant_id}/templates", 'public');
            }

            if (! $imagePath) {
                return response()->json(['success' => false, 'message' => 'File PNG wajib disertakan saat sync pertama.'], 422);
            }

            $tpl = \App\Models\StripTemplate::updateOrCreate(
                [
                    'tenant_id' => $device->tenant_id,
                    'local_id' => $validated['local_id'],
                ],
                [
                    'title' => $validated['title'],
                    'image_path' => $imagePath,
                    'strip_count' => (int) $validated['strip_count'],
                    'pose_count' => (int) $validated['pose_count'],
                    'is_active' => array_key_exists('is_active', $validated) ? (bool) $validated['is_active'] : true,
                ]
            );

            return response()->json([
                'success' => true,
                'template' => [
                    'id' => $tpl->id,
                    'local_id' => $tpl->local_id,
                    'title' => $tpl->title,
                    'strip_count' => $tpl->strip_count,
                    'pose_count' => $tpl->pose_count,
                    'is_active' => (bool) $tpl->is_active,
                ],
            ]);
        });
        Route::post('/transactions/create', [TransactionController::class, 'store']);
        Route::post('/photos/upload', [PhotoUploadController::class, 'store']);
    });
});
