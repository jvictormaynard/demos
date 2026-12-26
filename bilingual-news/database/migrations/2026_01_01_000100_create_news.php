<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('hotels', function (Blueprint $t) {
            $t->id();
            $t->string('slug')->unique();
            $t->string('name');
            $t->string('city');
            $t->text('text_tr');
            $t->text('text_en');
        });

        Schema::create('articles', function (Blueprint $t) {
            $t->id();
            $t->string('category');
            $t->string('cover')->nullable();
            $t->timestamp('publish_at')->nullable(); // empty: draft. In the future: scheduled.
            $t->timestamps();
        });

        // One row per language, so a missing translation is a missing row and never a half-empty page.
        Schema::create('article_texts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('article_id')->constrained()->cascadeOnDelete();
            $t->string('lang', 2);
            $t->string('slug');
            $t->string('title');
            $t->string('summary', 300);
            $t->text('body');
            $t->string('seo_title', 70)->nullable();
            $t->string('seo_description', 160)->nullable();
            $t->unique(['article_id', 'lang']);
            $t->unique(['lang', 'slug']);
        });

        // Addresses an article used to have. They keep working after the slug changes.
        Schema::create('old_slugs', function (Blueprint $t) {
            $t->id();
            $t->foreignId('article_id')->constrained()->cascadeOnDelete();
            $t->string('lang', 2);
            $t->string('slug');
            $t->unique(['lang', 'slug']);
        });
    }

    public function down(): void
    {
        foreach (['old_slugs', 'article_texts', 'articles', 'hotels'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
