<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Hotel extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    public function url(string $lang): string
    {
        return url("/$lang/".($lang === 'tr' ? 'otel' : 'hotel')."/$this->slug");
    }
}
