@extends('admin.layout')
@section('title', $article->exists ? 'Edit article' : 'New article')
@section('main')
<div class="top"><h1>{{ $article->exists ? 'Edit article' : 'New article' }}</h1>@if (session('saved'))<p role="status">Saved. State: <b>{{ session('saved') }}</b></p>@endif</div>
<form method="post" enctype="multipart/form-data">
@csrf
@if ($errors->any())<p class="error" role="alert">Not saved yet. Check the fields marked below.</p>@endif
@error('texts')<p class="error">{{ $message }}</p>@enderror
<div class="two">
<div><label for="category">Category</label><select id="category" name="category">@foreach (App\Models\Article::CATEGORIES as $key => $names)<option value="{{ $key }}" @selected(old('category', $article->category) === $key)>{{ $names['en'] }}</option>@endforeach</select></div>
<div><label for="cover">Cover photo <small>JPG, PNG or WebP, up to 4 MB</small></label><input type="file" id="cover" name="cover" accept="image/jpeg,image/png,image/webp">@error('cover')<p class="error">{{ $message }}</p>@enderror</div>
</div>
<div class="two">
@foreach (['tr' => 'Turkish', 'en' => 'English'] as $lang => $name)
<section>
<h2>{{ $name }} @if ($article->text($lang))<a href="/admin/news/{{ $article->id }}/preview/{{ $lang }}">Preview</a>@endif</h2>
@foreach ([['title', 'Title', '', 1], ['slug', 'Address', 'Empty: made from the title', 1], ['summary', 'Summary', 'Up to 300 characters', 3], ['body', 'Text', '## makes a heading, - makes a list', 12], ['seo_title', 'Title on Google', 'Empty: uses the title', 1], ['seo_description', 'Description on Google', 'Empty: uses the summary', 2]] as [$field, $label, $help, $rows])
<label for="{{ $lang.$field }}">{{ $label }} <small>{{ $help }}</small></label>
@if ($rows === 1)<input type="text" id="{{ $lang.$field }}" name="texts[{{ $lang }}][{{ $field }}]" value="{{ old("texts.$lang.$field", $article->text($lang)?->$field) }}" lang="{{ $lang }}">
@else<textarea id="{{ $lang.$field }}" name="texts[{{ $lang }}][{{ $field }}]" rows="{{ $rows }}" lang="{{ $lang }}">{{ old("texts.$lang.$field", $article->text($lang)?->$field) }}</textarea>@endif
@error("texts.$lang.$field")<p class="error">{{ $message }}</p>@enderror
@endforeach
</section>
@endforeach
</div>
@php($choice = old('publish', $article->publish_at === null ? 'draft' : ($article->isLive() ? 'now' : 'later')))
<div class="foot">
<label><input type="radio" name="publish" value="draft" @checked($choice === 'draft')> Keep as draft</label>
<label><input type="radio" name="publish" value="now" @checked($choice === 'now')> Live</label>
<label><input type="radio" name="publish" value="later" @checked($choice === 'later')> Publish on</label>
<input type="datetime-local" name="publish_at" aria-label="Publishing date and time" value="{{ old('publish_at', $article->publish_at && ! $article->isLive() ? $article->publish_at->format('Y-m-d\TH:i') : '') }}">
<button>Save</button>
@error('publish_at')<p class="error">Choose the date and time.</p>@enderror
</div>
</form>
@endsection
