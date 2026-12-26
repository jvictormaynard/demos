@extends('admin.layout')
@section('title', 'News')
@section('main')
<div class="top"><h1>News</h1><a class="button" href="/admin/news/new">Write an article</a></div>
<div class="scroll"><table><tr><th>Article</th><th>Languages</th><th>State</th><th>Date</th></tr>
@foreach ($articles as $a)
<tr><td><a href="/admin/news/{{ $a->id }}">{{ ($a->text('en') ?? $a->text('tr'))->title }}</a></td><td>{{ $a->texts->pluck('lang')->sort()->map(fn ($l) => strtoupper($l))->join(', ') }}</td><td class="state {{ $a->state() }}">{{ $a->state() }}</td><td>{{ $a->publish_at?->format('j M Y, H:i') }}</td></tr>
@endforeach
</table></div>
@endsection
