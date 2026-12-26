# News in two languages, in Laravel

A small hotel group publishes news in Turkish and English. The team writes, previews, schedules and publishes without a developer. The hotels are invented and this is an example, not client work.

![The editor, with Turkish and English side by side](../img/bilingual-news.webp)

It was made for a common problem: a site that looks fine to visitors while the addresses it gives Google show an error page.

- **One address per page and language.** Turkish letters become plain ones: "Datça'da badem zamanı" is at `/tr/haberler/datcada-badem-zamani`.
- **The sitemap comes from what is live now.** Drafts, scheduled articles and missing translations aren't in it.
- **Old links keep working.** `/otel?slug=liman-23` leads to the new address, and so does the old address of an article whose address changed.
- **A missing translation is no page at all.** The language button only appears when there is something behind it.
- **An article can't run a script.** HTML typed in the editor is dropped.

`php artisan site:check https://example.com/sitemap.xml` opens every page a site lists for Google and says which ones Google would skip. It also catches error pages that answer "200 OK".

## Run it

Needs PHP 8.2+ with SQLite, and Composer.

```
composer install
cp .env.example .env && php artisan key:generate
touch database/database.sqlite
EDITOR_PASSWORD=choose-one php artisan migrate --seed
php artisan storage:link
php artisan serve
```

The site is at `/tr/haberler`. The editor is at `/admin/news`, with `editor@example.com` and the password you chose.

`php artisan test` runs eleven tests. One opens every page in the sitemap.

Where to look: `app/Http/Controllers`, `app/Console/Commands/CheckSite.php`, `tests/Feature/NewsTest.php`.

Limits: one editor account, one cover photo per article, no photos inside the text. Built with Claude Code.
