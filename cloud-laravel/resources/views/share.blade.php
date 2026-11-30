<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Unduh Foto Anda — {{ $history->tenant?->business_name ?? 'PhotoEZ' }}</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-5">
  <div class="w-full max-w-md bg-gray-900 border border-gray-800 rounded-3xl p-6 space-y-5 shadow-2xl">
    <div class="text-center">
      <span class="inline-block px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold border border-emerald-500/20">
        {{ $history->tenant?->business_name ?? 'PhotoEZ' }}
      </span>
      <h1 class="text-xl font-extrabold mt-2">Foto Anda Siap Diunduh!</h1>
      <p class="text-xs text-gray-400 mt-1">Sesi {{ $history->session_uid }}</p>
    </div>

    @if ($stripUrl)
      <div class="rounded-2xl overflow-hidden bg-black border border-gray-800">
        <img src="{{ $stripUrl }}" alt="Photo Strip" class="w-full h-auto object-contain max-h-[460px] mx-auto" />
      </div>
    @endif

    <div class="space-y-2.5">
      @if ($printUrl)
        <a href="{{ $printUrl }}" download class="block w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-center text-sm font-bold transition-colors">
          Unduh Hasil Cetak 4x6
        </a>
      @endif
      @if ($stripUrl && $stripUrl !== $printUrl)
        <a href="{{ $stripUrl }}" download class="block w-full py-3 rounded-xl bg-gray-800 hover:bg-gray-700 text-center text-sm font-bold transition-colors">
          Unduh Single Strip
        </a>
      @endif
      @if ($boomerangUrl)
        <a href="{{ $boomerangUrl }}" download class="block w-full py-3 rounded-xl bg-pink-600 hover:bg-pink-500 text-center text-sm font-bold transition-colors">
          Unduh Video Boomerang
        </a>
      @endif
    </div>
  </div>
</body>
</html>
