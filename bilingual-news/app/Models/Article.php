<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Article extends Model
{
    public const CATEGORIES = [
        'guide' => ['tr' => 'Gezi rehberi', 'en' => 'Travel guide'],
        'hotels' => ['tr' => 'Oteller', 'en' => 'Hotels'],
        'company' => ['tr' => 'Bizden haberler', 'en' => 'Company news'],
    ];

    protected $guarded = [];

    protected $casts = ['publish_at' => 'datetime'];

    public function texts()
    {
        return $this->hasMany(ArticleText::class);
    }

    public function text(string $lang): ?ArticleText
    {
        return $this->texts->firstWhere('lang', $lang);
    }

    public function scopeLive(Builder $q): void
    {
        $q->whereNotNull('publish_at')->where('publish_at', '<=', now());
    }

    public function isLive(): bool
    {
        return $this->publish_at !== null && $this->publish_at->lte(now());
    }

    public function state(): string
    {
        return $this->publish_at === null ? 'Draft' : ($this->isLive() ? 'Live' : 'Scheduled');
    }
}
