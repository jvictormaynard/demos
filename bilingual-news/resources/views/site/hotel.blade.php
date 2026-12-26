@extends('site.layout')
@section('title', "$hotel->name, $hotel->city")
@section('description', $lang === 'tr' ? $hotel->text_tr : $hotel->text_en)
@section('main')
<article><h1>{{ $hotel->name }}</h1><p class="meta">{{ $hotel->city }}</p><p class="lead">{{ $lang === 'tr' ? $hotel->text_tr : $hotel->text_en }}</p></article>
@endsection
