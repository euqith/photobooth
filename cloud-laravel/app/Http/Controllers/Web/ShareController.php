<?php

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use App\Models\PhotoHistory;
use Illuminate\Support\Facades\Storage;
use Illuminate\View\View;

class ShareController extends Controller
{
    public function show(string $sessionUid): View
    {
        $history = PhotoHistory::with('tenant')
            ->where('session_uid', $sessionUid)
            ->firstOrFail();

        return view('share', [
            'history' => $history,
            'printUrl' => $history->print_path ? Storage::disk('public')->url($history->print_path) : null,
            'stripUrl' => $history->strip_path ? Storage::disk('public')->url($history->strip_path) : null,
            'boomerangUrl' => $history->boomerang_path ? Storage::disk('public')->url($history->boomerang_path) : null,
        ]);
    }
}
