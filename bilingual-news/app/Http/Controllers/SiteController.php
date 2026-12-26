<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Models\ArticleText;
use App\Models\Hotel;
use App\Models\OldSlug;
use Illuminate\Http\Request;

class SiteController extends Controller
{
    public function news(string $lang)
    {
        $articles = Article::live()->whereHas('texts', fn ($q) => $q->where('lang', $lang))
            ->with('texts')->latest('publish_at')->get();

        return view('site.news', ['lang' => $lang, 'articles' => $articles, 'hotels' => Hotel::orderBy('name')->get(),
            'others' => ['tr' => url('/tr/haberler'), 'en' => url('/en/news')]]);
    }

    public function article(string $lang, string $slug)
    {
        $text = ArticleText::where(compact('lang', 'slug'))->first();
        if (! $text) {
            return $this->moved($lang, $slug);
        }
        abort_unless($text->article->isLive(), 404);

        return $this->show($text);
    }

    public function show(ArticleText $text, bool $preview = false)
    {
        return view('site.article', ['lang' => $text->lang, 'text' => $text, 'article' => $text->article, 'preview' => $preview,
            'others' => $text->article->texts->mapWithKeys(fn ($t) => [$t->lang => $t->url()])->all()]);
    }

    public function hotel(string $lang, string $slug)
    {
        $hotel = Hotel::where('slug', $slug)->firstOrFail();

        return view('site.hotel', ['lang' => $lang, 'hotel' => $hotel,
            'others' => ['tr' => $hotel->url('tr'), 'en' => $hotel->url('en')]]);
    }

    /** The addresses of the old site: /otel?slug=... and /blog/yazi?slug=... */
    public function oldHotel(Request $r)
    {
        return redirect(Hotel::where('slug', (string) $r->query('slug'))->firstOrFail()->url('tr'), 301);
    }

    public function oldArticle(Request $r)
    {
        $slug = (string) $r->query('slug');
        $text = ArticleText::where(['lang' => 'tr', 'slug' => $slug])->first();

        return $text && $text->article->isLive() ? redirect($text->url(), 301) : $this->moved('tr', $slug);
    }

    private function moved(string $lang, string $slug)
    {
        $article = OldSlug::where(compact('lang', 'slug'))->first()?->article;
        abort_unless($article?->isLive() && $article->text($lang), 404);

        return redirect($article->text($lang)->url(), 301);
    }

    /** Built from what is live right now, so it can't list a page that doesn't open. */
    public function sitemap()
    {
        $groups = [['tr' => url('/tr/haberler'), 'en' => url('/en/news')]];
        foreach (Hotel::all() as $hotel) {
            $groups[] = ['tr' => $hotel->url('tr'), 'en' => $hotel->url('en')];
        }
        foreach (Article::live()->with('texts')->get() as $article) {
            $groups[] = $article->texts->mapWithKeys(fn ($t) => [$t->lang => $t->url()])->all();
        }

        return response()->view('site.sitemap', compact('groups'))->header('Content-Type', 'application/xml');
    }

    public function robots()
    {
        return response("User-agent: *\nDisallow: /admin\n\nSitemap: ".url('/sitemap.xml')."\n")->header('Content-Type', 'text/plain');
    }
}
