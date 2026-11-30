<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Tenant extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'uuid',
        'business_name',
        'slug',
        'subscription_status',
        'plan_name',
        'max_devices',
        'subscription_expires_at',
        'paused_at',
        'remaining_ms_when_paused',
        'booth_settings',
    ];

    protected function casts(): array
    {
        return [
            'subscription_expires_at' => 'datetime',
            'paused_at' => 'datetime',
            'booth_settings' => 'array',
        ];
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function devices(): HasMany
    {
        return $this->hasMany(Device::class);
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class);
    }

    public function photoHistories(): HasMany
    {
        return $this->hasMany(PhotoHistory::class);
    }

    public function stripTemplates(): HasMany
    {
        return $this->hasMany(StripTemplate::class);
    }

    public function isSubscriptionValid(): bool
    {
        if (! in_array($this->subscription_status, ['TRIAL', 'ACTIVE'], true)) {
            return false;
        }

        if ($this->subscription_expires_at && $this->subscription_expires_at->isPast()) {
            return false;
        }

        return true;
    }
}
