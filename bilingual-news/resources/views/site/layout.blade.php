<!doctype html>
<html lang="{{ $lang }}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>@yield('title') | Kıyı Konakları</title>
<meta name="description" content="@yield('description')">
@if ($preview ?? false)
<meta name="robots" content="noindex">
@else
<link rel="canonical" href="{{ $others[$lang] }}">
@if (count($others) > 1)
@foreach ($others as $code => $address)
<link rel="alternate" hreflang="{{ $code }}" href="{{ $address }}">
@endforeach
@endif
@endif
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="/site.css">
</head>
<body>
@if ($preview ?? false)
<div class="note"><div class="wrap">Preview. Visitors see this only when it's live. <a href="/admin/news/{{ $article->id }}">Back to the editor</a></div></div>
@endif
<header><div class="wrap">
<a class="brand" href="{{ $lang === 'tr' ? '/tr/haberler' : '/en/news' }}"><i></i>Kıyı Konakları</a>
<nav class="langs" aria-label="{{ $lang === 'tr' ? 'Dil' : 'Language' }}">
@foreach (['tr' => 'Türkçe', 'en' => 'English'] as $code => $name)
@if ($code === $lang)<b aria-current="true">{{ $name }}</b>@elseif (isset($others[$code]))<a href="{{ $others[$code] }}" hreflang="{{ $code }}" lang="{{ $code }}">{{ $name }}</a>@endif
@endforeach
</nav>
</div></header>
<main class="wrap">@yield('main')</main>
</body>
</html>
