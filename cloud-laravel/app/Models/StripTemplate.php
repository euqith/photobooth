<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StripTemplate extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'local_id',
        'title',
        'image_path',
        'strip_count',
        'pose_count',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'strip_count' => 'integer',
            'pose_count' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }
}
