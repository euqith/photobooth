<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PhotoHistory extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'device_id',
        'transaction_id',
        'session_uid',
        'template_id',
        'strip_count',
        'pose_count',
        'color_filter',
        'print_path',
        'strip_path',
        'strip_right_path',
        'boomerang_path',
        'public_share_url',
        'captured_at',
        'media_purged_at',
    ];

    protected function casts(): array
    {
        return [
            'captured_at' => 'datetime',
            'media_purged_at' => 'datetime',
        ];
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function device(): BelongsTo
    {
        return $this->belongsTo(Device::class);
    }

    public function transaction(): BelongsTo
    {
        return $this->belongsTo(Transaction::class);
    }
}
