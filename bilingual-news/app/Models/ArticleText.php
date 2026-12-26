<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\HtmlString;
use Illuminate\Support\Str;

class ArticleText extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    public function article()
    {
        return $this->belongsTo(Article::class);
    }

    public function url(): string
    {
        return url("/$this->lang/".($this->lang === 'tr' ? 'haberler' : 'news')."/$this->slug");
    }

    /** Markdown to HTML. Any HTML typed in the editor is dropped, so an article can't run a script. */
    public function html(): HtmlString
    {
        return new HtmlString(Str::markdown($this->body, ['html_input' => 'strip', 'allow_unsafe_links' => false]));
    }
}
