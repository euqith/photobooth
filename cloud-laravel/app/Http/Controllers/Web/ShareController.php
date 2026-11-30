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

        // Auto-generate strip_right.jpg on the fly for 2-strip sessions if missing
        if ((int) $history->strip_count === 2 && $history->print_path && ! $history->strip_right_path) {
            $printAbs = Storage::disk('public')->path($history->print_path);
            if (is_file($printAbs) && function_exists('imagecreatefromjpeg') && function_exists('imagecrop')) {
                $src = @imagecreatefromjpeg($printAbs);
                if ($src) {
                    $w = imagesx($src);
                    $h = imagesy($src);
                    $half = (int) floor($w / 2);
                    $cropped = @imagecrop($src, ['x' => $half, 'y' => 0, 'width' => $w - $half, 'height' => $h]);
                    if ($cropped) {
                        $rightRel = dirname($history->print_path).'/strip_right.jpg';
                        imagejpeg($cropped, Storage::disk('public')->path($rightRel), 92);
                        imagedestroy($cropped);
                        $history->update(['strip_right_path' => $rightRel]);
                    }
                    imagedestroy($src);
                }
            }
        }

        $printUrl = $history->print_path ? '/storage/'.$history->print_path : null;
        $stripLeftUrl = $history->strip_path ? '/storage/'.$history->strip_path : $printUrl;
        $stripRightUrl = $history->strip_right_path ? '/storage/'.$history->strip_right_path : $stripLeftUrl;

        return view('share', [
            'history' => $history,
            'printUrl' => $printUrl,
            'stripLeftUrl' => $stripLeftUrl,
            'stripRightUrl' => $stripRightUrl,
            'boomerangUrl' => $history->boomerang_path ? '/storage/'.$history->boomerang_path : null,
        ]);
    }
}
