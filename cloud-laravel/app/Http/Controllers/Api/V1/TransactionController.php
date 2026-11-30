<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Device;
use App\Models\Transaction;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TransactionController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        /** @var Device $device */
        $device = $request->user();

        $validated = $request->validate([
            'order_id' => ['required', 'string', 'max:100'],
            'session_uid' => ['required', 'string', 'max:100'],
            'amount' => ['required', 'integer', 'min:0'],
            'original_amount' => ['nullable', 'integer', 'min:0'],
            'discount_amount' => ['nullable', 'integer', 'min:0'],
            'voucher_code' => ['nullable', 'string', 'max:64'],
            'provider' => ['required', 'in:sandbox,midtrans,xendit,free,voucher'],
            'status' => ['required', 'in:PENDING,PAID,VOUCHER,EXPIRED,CANCELLED'],
            'paid_at' => ['nullable', 'date'],
            'gateway_payload' => ['nullable', 'array'],
        ]);

        $transaction = Transaction::updateOrCreate(
            ['order_id' => $validated['order_id']],
            [
                'tenant_id' => $device->tenant_id,
                'device_id' => $device->id,
                'session_uid' => $validated['session_uid'],
                'amount' => $validated['amount'],
                'original_amount' => $validated['original_amount'] ?? $validated['amount'],
                'discount_amount' => $validated['discount_amount'] ?? 0,
                'voucher_code' => $validated['voucher_code'] ?? null,
                'provider' => $validated['provider'],
                'status' => $validated['status'],
                'paid_at' => $validated['paid_at'] ?? now(),
                'gateway_payload' => $validated['gateway_payload'] ?? null,
            ]
        );

        $device->update(['last_heartbeat_at' => now()]);

        return response()->json([
            'success' => true,
            'transaction' => [
                'id' => $transaction->id,
                'tenant_id' => $transaction->tenant_id,
                'device_id' => $transaction->device_id,
                'order_id' => $transaction->order_id,
                'status' => $transaction->status,
                'amount' => $transaction->amount,
            ],
        ], $transaction->wasRecentlyCreated ? 201 : 200);
    }
}
