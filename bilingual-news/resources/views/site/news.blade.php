@extends('site.layout')
@section('title', $lang === 'tr' ? 'Haberler ve gezi yazıları' : 'News and travel guides')
@section('description', $lang === 'tr' ? 'Kıyı Konakları otellerinden haberler ve gezi yazıları.' : 'News and travel guides from the Kıyı Konakları hotels.')
@section('main')
<h1>{{ $lang === 'tr' ? 'Haberler ve gezi yazıları' : 'News and travel guides' }}</h1>
<ul class="news">
@foreach ($articles as $a)
<li>
@if ($a->cover)<a href="{{ $a->text($lang)->url() }}" tabindex="-1" aria-hidden="true"><img src="{{ asset("storage/$a->cover") }}" alt="" loading="lazy"></a>@endif
<h2><a href="{{ $a->text($lang)->url() }}">{{ $a->text($lang)->title }}</a></h2>
<p>{{ $a->text($lang)->summary }}</p>
<p class="meta">{{ App\Models\Article::CATEGORIES[$a->category][$lang] }}, {{ $a->publish_at->locale($lang)->translatedFormat('j F Y') }}</p>
</li>
@endforeach
</ul>
<section class="stays"><h2>{{ $lang === 'tr' ? 'Otellerimiz' : 'Our hotels' }}</h2><ul>
@foreach ($hotels as $h)<li><a href="{{ $h->url($lang) }}">{{ $h->name }}</a>, {{ $h->city }}</li>@endforeach
</ul></section>
@endsection
