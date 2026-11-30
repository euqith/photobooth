<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Device;
use App\Models\PhotoHistory;
use App\Models\Transaction;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class PhotoUploadController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        /** @var Device $device */
        $device = $request->user();

        $validated = $request->validate([
            'session_uid' => ['required', 'string', 'max:100'],
            'order_id' => ['nullable', 'string', 'max:100'],
            'template_id' => ['required', 'string', 'max:64'],
            'strip_count' => ['required', 'integer', 'in:1,2'],
            'pose_count' => ['required', 'integer', 'min:1', 'max:10'],
            'color_filter' => ['required', 'string', 'max:32'],
            'print_file' => ['required', 'file', 'mimes:jpg,jpeg,png', 'max:15360'],
            'strip_file' => ['nullable', 'file', 'mimes:jpg,jpeg,png', 'max:15360'],
            'strip_right_file' => ['nullable', 'file', 'mimes:jpg,jpeg,png', 'max:15360'],
            'boomerang_file' => ['nullable', 'file', 'mimes:mp4,gif', 'max:25600'],
        ]);

        $sessionUid = $validated['session_uid'];
        $baseDir = "tenants/{$device->tenant_id}/sessions/{$sessionUid}";

        $printPath = $request->file('print_file')->storeAs($baseDir, 'print_4x6.jpg', 'public');

        $stripPath = $request->hasFile('strip_file')
            ? $request->file('strip_file')->storeAs($baseDir, 'strip.jpg', 'public')
            : $printPath;

        $stripRightPath = ((int) $validated['strip_count'] === 2 && $request->hasFile('strip_right_file'))
            ? $request->file('strip_right_file')->storeAs($baseDir, 'strip_right.jpg', 'public')
            : null;

        $boomerangPath = $request->hasFile('boomerang_file')
            ? $request->file('boomerang_file')->storeAs(
                $baseDir,
                'boomerang.'.$request->file('boomerang_file')->getClientOriginalExtension(),
                'public'
            )
            : null;

        $transactionId = null;
        if (! empty($validated['order_id'])) {
            $transactionId = Transaction::where('tenant_id', $device->tenant_id)
                ->where('order_id', $validated['order_id'])
                ->value('id');
        }

        $publicShareUrl = url("/share/{$sessionUid}");

        $history = PhotoHistory::updateOrCreate(
            ['session_uid' => $sessionUid],
            [
                'tenant_id' => $device->tenant_id,
                'device_id' => $device->id,
                'transaction_id' => $transactionId,
                'template_id' => $validated['template_id'],
                'strip_count' => $validated['strip_count'],
                'pose_count' => $validated['pose_count'],
                'color_filter' => $validated['color_filter'],
                'print_path' => $printPath,
                'strip_path' => $stripPath,
                'strip_right_path' => $stripRightPath,
                'boomerang_path' => $boomerangPath,
                'public_share_url' => $publicShareUrl,
                'captured_at' => now(),
            ]
        );

        $device->update(['last_heartbeat_at' => now()]);

        return response()->json([
            'success' => true,
            'photo_history' => [
                'id' => $history->id,
                'session_uid' => $history->session_uid,
                'strip_count' => $history->strip_count,
                'pose_count' => $history->pose_count,
                'print_url' => url('storage/'.$printPath),
                'strip_url' => url('storage/'.$stripPath),
                'boomerang_url' => $boomerangPath ? url('storage/'.$boomerangPath) : null,
                'public_share_url' => $publicShareUrl,
            ],
        ], $history->wasRecentlyCreated ? 201 : 200);
    }
}
