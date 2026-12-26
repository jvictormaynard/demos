<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OldSlug extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    public function article()
    {
        return $this->belongsTo(Article::class);
    }
}
