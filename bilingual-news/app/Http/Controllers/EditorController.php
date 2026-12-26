<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Models\OldSlug;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class EditorController extends Controller
{
    public function index()
    {
        return view('admin.index', ['articles' => Article::with('texts')->latest('updated_at')->get()]);
    }

    public function edit(?Article $article = null)
    {
        return view('admin.edit', ['article' => $article ?? new Article(['category' => 'guide'])]);
    }

    public function preview(Article $article, string $lang)
    {
        abort_unless($text = $article->text($lang), 404);

        return app(SiteController::class)->show($text, preview: true);
    }

    public function save(Request $r, ?Article $article = null)
    {
        $article ??= new Article;
        $in = $r->validate([
            'category' => ['required', Rule::in(array_keys(Article::CATEGORIES))],
            'publish' => ['required', 'in:draft,now,later'],
            'publish_at' => ['nullable', 'required_if:publish,later', 'date'],
            'cover' => ['nullable', 'image', 'mimes:jpg,png,webp', 'max:4096'],
            'texts.*.title' => ['nullable', 'string', 'max:120'],
            'texts.*.slug' => ['nullable', 'string', 'max:120'],
            'texts.*.summary' => ['nullable', 'string', 'max:300'],
            'texts.*.body' => ['nullable', 'string', 'max:50000'],
            'texts.*.seo_title' => ['nullable', 'string', 'max:70'],
            'texts.*.seo_description' => ['nullable', 'string', 'max:160'],
        ]);

        $texts = [];
        foreach (['tr' => 'Turkish', 'en' => 'English'] as $lang => $name) {
            $t = $in['texts'][$lang] ?? [];
            if (! array_filter($t)) {
                continue; // a language left empty isn't published
            }
            foreach (['title', 'summary', 'body'] as $field) {
                if (blank($t[$field] ?? null)) {
                    throw ValidationException::withMessages(["texts.$lang.$field" => "$name needs a $field, or leave all of it empty."]);
                }
            }
            $t['slug'] = Str::slug($t['slug'] ?? '' ?: $t['title'], '-', $lang);
            $taken = DB::table('article_texts')->where(['lang' => $lang, 'slug' => $t['slug']])->where('article_id', '!=', $article->id ?? 0)->exists();
            if ($t['slug'] === '' || $taken) {
                throw ValidationException::withMessages(["texts.$lang.slug" => $taken ? "Another $name article already has this address." : "$name needs an address."]);
            }
            $texts[$lang] = $t;
        }
        if (! $texts) {
            throw ValidationException::withMessages(['texts' => 'Write the article in at least one language.']);
        }

        DB::transaction(function () use ($article, $in, $texts, $r) {
            $article->fill(['category' => $in['category'], 'publish_at' => match ($in['publish']) {
                'draft' => null,
                'now' => $article->isLive() ? $article->publish_at : now(),
                'later' => $in['publish_at'],
            }]);
            if ($r->hasFile('cover')) {
                $article->cover = $r->file('cover')->store('news', 'public');
            }
            $article->save();
            $article->touch();

            foreach ($article->texts()->get() as $old) {
                if (($texts[$old->lang]['slug'] ?? $old->slug) !== $old->slug) {
                    OldSlug::updateOrCreate(['lang' => $old->lang, 'slug' => $old->slug], ['article_id' => $article->id]);
                }
            }
            $article->texts()->whereNotIn('lang', array_keys($texts))->delete();
            foreach ($texts as $lang => $t) {
                OldSlug::where(['lang' => $lang, 'slug' => $t['slug']])->delete();
                $article->texts()->updateOrCreate(['lang' => $lang], $t);
            }
        });

        return redirect("/admin/news/$article->id")->with('saved', $article->fresh()->state());
    }
}
