<?php

namespace Tests\Feature;

use App\Console\Commands\CheckSite;
use App\Models\Article;
use App\Models\ArticleText;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class NewsTest extends TestCase
{
    use RefreshDatabase;

    protected $seed = true;

    private function listed(): array
    {
        preg_match_all('~<loc>(.*?)</loc>~', $this->get('/sitemap.xml')->assertOk()->getContent(), $m);

        return $m[1];
    }

    private function asEditor(): static
    {
        return $this->actingAs(User::first());
    }

    private function form(array $texts, array $rest = []): array
    {
        return $rest + ['category' => 'guide', 'publish' => 'now', 'texts' => $texts];
    }

    public function test_every_listed_page_opens_and_may_be_listed(): void
    {
        $urls = $this->listed();
        $this->assertCount(2 + 6 + 5, $urls);
        foreach ($urls as $url) {
            $page = $this->get($url);
            $this->assertNull(CheckSite::problem($url, $page->status(), '', $page->getContent()), $url);
            $this->assertStringNotContainsString('?', $url);
        }
    }

    public function test_the_check_notices_a_404_page_that_answers_200(): void
    {
        $page = '<title>Sayfa bulunamadı (404)</title><meta name="robots" content="noindex,nofollow">';
        $this->assertSame('asks search engines not to list it', CheckSite::problem('https://x.test/otel/a', 200, '', $page));
        $this->assertSame('answers 404', CheckSite::problem('https://x.test/otel/a', 404, '', ''));
        $this->assertStringContainsString('real address', CheckSite::problem('https://x.test/a', 200, '', '<link rel="canonical" href="https://x.test/b">'));
    }

    public function test_old_addresses_lead_to_the_new_ones(): void
    {
        $this->get('/otel?slug=liman-23')->assertStatus(301)->assertRedirect('/tr/otel/liman-23');
        $this->get('/blog/yazi?slug=datcada-badem-zamani')->assertStatus(301)->assertRedirect('/tr/haberler/datcada-badem-zamani');
        $this->get('/otel?slug=nope')->assertNotFound();
    }

    public function test_a_scheduled_article_appears_on_its_date(): void
    {
        $this->get('/en/news/first-tea-in-rize')->assertNotFound();
        $this->get('/en/news')->assertDontSee('First tea');
        $this->assertStringNotContainsString('first-tea', implode(' ', $this->listed()));

        $this->travel(10)->days();
        $this->get('/en/news/first-tea-in-rize')->assertOk();
        $this->assertStringContainsString('first-tea', implode(' ', $this->listed()));
    }

    public function test_an_article_without_a_translation_offers_no_link_to_it(): void
    {
        $this->get('/tr/haberler/telefon-saatleri')->assertOk()->assertDontSee('hreflang="en"', false);
        $this->get('/en/news')->assertDontSee('Telefon');
        $this->get('/tr/haberler/datcada-badem-zamani')->assertSee('hreflang="en" href="'.url('/en/news/almond-season-in-datca').'"', false);
    }

    public function test_a_changed_address_keeps_working(): void
    {
        $text = ArticleText::firstWhere('slug', 'liman-23-winter-opening');
        $tr = $text->article->text('tr')->only(['title', 'slug', 'summary', 'body']);
        $en = ['slug' => 'liman-23-in-winter'] + $text->only(['title', 'summary', 'body']);
        $this->asEditor()->post("/admin/news/$text->article_id", $this->form(compact('tr', 'en')))->assertSessionHasNoErrors();

        $this->get('/en/news/liman-23-winter-opening')->assertStatus(301)->assertRedirect('/en/news/liman-23-in-winter');
        $this->get('/en/news/liman-23-in-winter')->assertOk();
    }

    public function test_turkish_letters_become_a_plain_address(): void
    {
        $this->asEditor()->post('/admin/news/new', $this->form(['tr' => ['title' => 'Kızkalesi’nde güneşli bir gün', 'summary' => 'Özet', 'body' => 'Yazı']]))->assertSessionHasNoErrors();
        $this->get('/tr/haberler/kizkalesinde-gunesli-bir-gun')->assertOk()->assertSee('Kızkalesi’nde');
    }

    public function test_half_a_translation_is_refused(): void
    {
        $this->asEditor()->post('/admin/news/new', $this->form(['tr' => ['title' => 'A', 'summary' => 'B', 'body' => 'C'], 'en' => ['title' => 'Only a title']]))
            ->assertSessionHasErrors('texts.en.summary');
        $this->assertSame(4, Article::count());
    }

    public function test_two_articles_cannot_share_an_address(): void
    {
        $this->asEditor()->post('/admin/news/new', $this->form(['en' => ['title' => 'Almond season in Datça', 'summary' => 'B', 'body' => 'C']]))
            ->assertSessionHasErrors('texts.en.slug');
    }

    public function test_a_script_in_an_article_does_not_run(): void
    {
        $this->asEditor()->post('/admin/news/new', $this->form(['en' => ['title' => 'Careful', 'summary' => '<b>x</b>', 'body' => 'Hello <script>alert(1)</script> [a](javascript:alert(1))']]));
        $page = $this->get('/en/news/careful')->assertOk();
        $page->assertDontSee('<script', false)->assertDontSee('javascript:', false)->assertDontSee('<b>x</b>', false);
    }

    public function test_only_the_editor_sees_drafts(): void
    {
        $this->get('/admin/news')->assertUnauthorized();
        $this->get('/admin/news/4/preview/en')->assertUnauthorized();
        $this->asEditor()->get('/admin/news/4/preview/en')->assertOk()->assertSee('noindex')->assertDontSee('rel="canonical"', false);
    }
}
