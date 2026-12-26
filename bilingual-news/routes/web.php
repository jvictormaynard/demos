<?php

use App\Http\Controllers\EditorController;
use App\Http\Controllers\SiteController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/tr/haberler');
Route::get('/sitemap.xml', [SiteController::class, 'sitemap']);
Route::get('/robots.txt', [SiteController::class, 'robots']);

// Addresses of the old site
Route::get('/otel', [SiteController::class, 'oldHotel']);
Route::get('/blog/yazi', [SiteController::class, 'oldArticle']);

foreach (['tr' => ['haberler', 'otel'], 'en' => ['news', 'hotel']] as $lang => [$news, $hotel]) {
    Route::get("/$lang/$news", fn () => app(SiteController::class)->news($lang));
    Route::get("/$lang/$news/{slug}", fn (string $slug) => app(SiteController::class)->article($lang, $slug));
    Route::get("/$lang/$hotel/{slug}", fn (string $slug) => app(SiteController::class)->hotel($lang, $slug));
}

Route::middleware('auth.basic')->prefix('admin/news')->group(function () {
    Route::get('/', [EditorController::class, 'index']);
    Route::get('/new', fn () => app(EditorController::class)->edit());
    Route::post('/new', fn (Illuminate\Http\Request $r) => app(EditorController::class)->save($r));
    Route::get('/{article}', [EditorController::class, 'edit']);
    Route::post('/{article}', [EditorController::class, 'save']);
    Route::get('/{article}/preview/{lang}', [EditorController::class, 'preview']);
});
