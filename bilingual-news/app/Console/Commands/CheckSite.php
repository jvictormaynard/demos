<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Http;

/** Opens every page a site lists for Google and says which ones Google would skip. */
class CheckSite extends Command
{
    protected $signature = 'site:check {sitemap : Full address of the sitemap} {--max=200}';

    protected $description = 'Check that every page in a sitemap opens and may be listed';

    public function handle(): int
    {
        $xml = Http::timeout(20)->get($this->argument('sitemap'))->throw()->body();
        preg_match_all('~<loc>\s*(.*?)\s*</loc>~', $xml, $m);
        $urls = array_slice(array_map('html_entity_decode', $m[1]), 0, (int) $this->option('max'));
        $bad = 0;
        foreach ($urls as $url) {
            $page = Http::timeout(20)->withoutRedirecting()->get($url);
            if ($problem = self::problem($url, $page->status(), $page->header('X-Robots-Tag'), $page->body())) {
                $bad++;
                $this->line("$url\n  $problem");
            }
        }
        $this->info(count($urls)." pages checked, $bad with a problem");

        return $bad || ! $urls ? self::FAILURE : self::SUCCESS;
    }

    public static function problem(string $url, int $status, string $header, string $html): ?string
    {
        if ($status !== 200) {
            return "answers $status";
        }
        preg_match('~<meta\s+name="robots"\s+content="([^"]*)"~i', $html, $meta);
        if (str_contains(strtolower($header.' '.($meta[1] ?? '')), 'noindex')) {
            return 'asks search engines not to list it';
        }
        if (preg_match('~<link\s+rel="canonical"\s+href="([^"]*)"~i', $html, $c) && html_entity_decode($c[1]) !== $url) {
            return "says its real address is {$c[1]}";
        }

        return null;
    }
}
