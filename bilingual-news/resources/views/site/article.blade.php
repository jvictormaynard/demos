@extends('site.layout')
@section('title', $text->seo_title ?: $text->title)
@section('description', $text->seo_description ?: $text->summary)
@section('main')
<article>
<h1>{{ $text->title }}</h1>
<p class="lead">{{ $text->summary }}</p>
<p class="meta">{{ App\Models\Article::CATEGORIES[$article->category][$lang] }}@if ($article->publish_at), {{ $article->publish_at->locale($lang)->translatedFormat('j F Y') }}@endif</p>
@if ($article->cover)<img class="cover" src="{{ asset("storage/$article->cover") }}" alt="">@endif
{{ $text->html() }}
</article>
@endsection
