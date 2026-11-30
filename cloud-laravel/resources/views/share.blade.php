<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Foto Photobooth Kamu — {{ $history->tenant?->business_name ?? 'PhotoEZ' }}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@600;700;800&family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    body { font-family: 'Inter', sans-serif; }
    .font-display { font-family: 'Poppins', sans-serif; }
  </style>
</head>
<body class="bg-gray-950 text-white min-h-screen flex flex-col items-center p-4 sm:p-6 pb-16">
  @php $isTwoStrip = (int) $history->strip_count === 2; @endphp
  <div class="max-w-md w-full flex flex-col items-center">
    <!-- Brand Header -->
    <div class="text-center my-4">
      <span class="inline-block px-3 py-1 rounded-full bg-pink-500/15 text-pink-400 text-[11px] uppercase tracking-widest font-bold border border-pink-500/30">
        {{ $history->tenant?->business_name ?? 'PhotoEZ Digital Gallery' }}
      </span>
      <h1 class="text-2xl font-display font-extrabold text-white mt-2">✨ Kenangan Seru Kamu!</h1>
      <p class="text-gray-400 text-xs mt-1">
        {{ $isTwoStrip ? 'Pilih dan unduh foto strip (kiri / kanan), full 4R, dan video boomerang kamu.' : 'Unduh hasil foto 1-Strip 4x6 dan video boomerang kamu di bawah.' }}
      </p>
    </div>

    <!-- Section 1: Photo Strip Card -->
    <div class="w-full bg-gray-900 border border-gray-800 rounded-3xl p-5 shadow-2xl flex flex-col items-center mb-6">
      <div class="flex items-center justify-between w-full mb-3">
        <span class="text-xs font-bold text-pink-400 uppercase tracking-wider">Hasil Desain Kolase</span>
        <span class="text-[10px] bg-pink-500/20 text-pink-300 px-2.5 py-1 rounded-full font-semibold">
          {{ $isTwoStrip ? '2 Strip • 2x6"' : '1 Strip • 4x6"' }}
        </span>
      </div>

      @if ($isTwoStrip && $printUrl)
        <div class="flex bg-gray-800/80 p-1 rounded-xl w-full mb-4 border border-gray-700/60 text-xs font-bold gap-1">
          <button id="btn-tab-full" type="button" onclick="switchStripView('full')"
            class="flex-1 py-2 px-1 rounded-lg transition-all bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-md text-center cursor-pointer">
            🖼️ Full 4R
          </button>
          <button id="btn-tab-left" type="button" onclick="switchStripView('left')"
            class="flex-1 py-2 px-1 rounded-lg transition-all text-gray-400 hover:text-white text-center cursor-pointer">
            👈 Strip Kiri
          </button>
          <button id="btn-tab-right" type="button" onclick="switchStripView('right')"
            class="flex-1 py-2 px-1 rounded-lg transition-all text-gray-400 hover:text-white text-center cursor-pointer">
            👉 Strip Kanan
          </button>
        </div>
      @endif

      <div class="bg-black/60 p-2 rounded-2xl border border-gray-800 w-full flex justify-center mb-4 min-h-[300px] items-center overflow-hidden">
        @if ($printUrl || $stripLeftUrl)
          <img id="preview-strip-img"
            src="{{ $printUrl ?: $stripLeftUrl }}"
            alt="Photo Strip Preview"
            class="rounded-xl max-h-[54vh] object-contain shadow-2xl transition-all duration-300" />
        @endif
      </div>

      <div class="flex flex-col gap-2.5 w-full">
        @if ($printUrl)
          <a id="btn-primary-download" href="{{ $printUrl }}" download="{{ $isTwoStrip ? 'photobooth_full_4R.jpg' : 'photobooth_1strip_4x6.jpg' }}"
            class="w-full py-3.5 bg-gradient-to-r from-rose-500 to-pink-600 rounded-xl font-bold text-center text-sm shadow-lg shadow-pink-500/20 active:scale-95 transition-all">
            {{ $isTwoStrip ? '📥 Unduh Full 4R (2 Sisi Lengkap)' : '📥 Unduh Foto Strip (1 Strip 4x6)' }}
          </a>
        @endif

        @if ($isTwoStrip)
          <div class="grid grid-cols-2 gap-2 w-full pt-1">
            <a href="{{ $stripLeftUrl }}" download="photobooth_strip_kiri.jpg"
              class="py-2.5 px-2 bg-gray-800 hover:bg-gray-700 rounded-xl font-semibold text-center text-xs text-gray-300 border border-gray-700 active:scale-95 transition-all flex items-center justify-center gap-1.5 shadow">
              <span>👈 Unduh Strip Kiri</span>
            </a>
            <a href="{{ $stripRightUrl }}" download="photobooth_strip_kanan.jpg"
              class="py-2.5 px-2 bg-gray-800 hover:bg-gray-700 rounded-xl font-semibold text-center text-xs text-gray-300 border border-gray-700 active:scale-95 transition-all flex items-center justify-center gap-1.5 shadow">
              <span>👉 Unduh Strip Kanan</span>
            </a>
          </div>
        @endif
      </div>
    </div>

    <!-- Section 2: Boomerang Video Card (if available) -->
    @if ($boomerangUrl)
      <div class="w-full bg-gray-900 border border-gray-800 rounded-3xl p-5 shadow-2xl flex flex-col items-center mb-6">
        <div class="flex items-center justify-between w-full mb-3">
          <span class="text-xs font-bold text-yellow-400 uppercase tracking-wider">🎬 Boomerang Video Loop</span>
          <span class="text-[10px] bg-yellow-500/20 text-yellow-300 px-2.5 py-1 rounded-full font-semibold">MP4 HD</span>
        </div>

        <div class="bg-black/60 p-2 rounded-2xl border border-gray-800 w-full flex justify-center mb-4 overflow-hidden">
          <video src="{{ $boomerangUrl }}" autoplay loop muted playsinline class="rounded-xl max-h-[42vh] object-contain shadow-xl"></video>
        </div>

        <a href="{{ $boomerangUrl }}" download="photobooth_boomerang.mp4"
          class="w-full py-3 bg-gradient-to-r from-amber-500 to-pink-600 rounded-xl font-bold text-center text-sm shadow-lg active:scale-95 transition-all">
          📥 Unduh Video Boomerang
        </a>
      </div>
    @endif

    <p class="text-[11px] text-gray-500">Sesi: {{ $history->session_uid }}</p>
  </div>

  <script>
    const fullUrl = @json($printUrl ?: $stripLeftUrl);
    const leftUrl = @json($stripLeftUrl);
    const rightUrl = @json($stripRightUrl);
    function switchStripView(mode) {
      const img = document.getElementById('preview-strip-img');
      const tabFull = document.getElementById('btn-tab-full');
      const tabLeft = document.getElementById('btn-tab-left');
      const tabRight = document.getElementById('btn-tab-right');
      if (!img || !tabFull || !tabLeft || !tabRight) return;
      const activeCls = 'flex-1 py-2 px-1 rounded-lg transition-all bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-md text-center cursor-pointer';
      const inactiveCls = 'flex-1 py-2 px-1 rounded-lg transition-all text-gray-400 hover:text-white text-center cursor-pointer';
      tabFull.className = mode === 'full' ? activeCls : inactiveCls;
      tabLeft.className = mode === 'left' ? activeCls : inactiveCls;
      tabRight.className = mode === 'right' ? activeCls : inactiveCls;
      img.src = mode === 'left' ? leftUrl : (mode === 'right' ? rightUrl : fullUrl);
    }
  </script>
</body>
</html>
