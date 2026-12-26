<?php

namespace Database\Seeders;

use App\Models\Article;
use App\Models\Hotel;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        User::create(['name' => 'Editor', 'email' => 'editor@example.com', 'password' => env('EDITOR_PASSWORD') ?: str()->random(24)]);

        Hotel::insert([
            ['slug' => 'kumru-konak', 'name' => 'Kumru Konak', 'city' => 'Datça', 'text_tr' => 'Badem bahçesinin içinde sekiz odalı taş ev. Denize yürüyerek on dakika.', 'text_en' => 'A stone house with eight rooms in an almond garden. Ten minutes to the sea on foot.'],
            ['slug' => 'liman-23', 'name' => 'Liman 23', 'city' => 'Ayvalık', 'text_tr' => 'Eski bir zeytinyağı deposunda on iki oda. Kahvaltı avluda.', 'text_en' => 'Twelve rooms in an old olive oil warehouse. Breakfast is in the courtyard.'],
            ['slug' => 'yayla-evi', 'name' => 'Yayla Evi', 'city' => 'Rize', 'text_tr' => 'Çay bahçelerinin üstünde altı oda. Kışın yol için arayın.', 'text_en' => 'Six rooms above the tea gardens. Call us about the road in winter.'],
        ]);

        $add = function (string $category, $at, array $texts) {
            $article = Article::create(['category' => $category, 'publish_at' => $at]);
            foreach ($texts as $lang => [$slug, $title, $summary, $body]) {
                $article->texts()->create(compact('lang', 'slug', 'title', 'summary', 'body'));
            }
        };

        $add('guide', now()->subDays(12), [
            'tr' => ['datcada-badem-zamani', "Datça'da badem zamanı", 'Şubatta ağaçlar çiçek açar. Yürüyüş için en sakin ay.', "Badem ağaçları genellikle şubatta çiçek açar.\n\n## Nereden başlamalı\n\nEski Datça'dan çıkan yol bahçelerin arasından geçer. Sabah erken saatte gölge vardır.\n\n- Su alın, yolda dükkân yok\n- Bahçeler özel mülk, yoldan ayrılmayın"],
            'en' => ['almond-season-in-datca', 'Almond season in Datça', 'The trees flower in February, the quietest month for walking.', "The almond trees usually flower in February.\n\n## Where to start\n\nThe road out of Old Datça runs between the orchards. There is shade early in the morning.\n\n- Take water, there are no shops on the way\n- The orchards are private, so stay on the road"],
        ]);
        $add('hotels', now()->subDays(4), [
            'tr' => ['liman-23-kis-saatleri', 'Liman 23 kışın da açık', 'Ocaktan marta kadar altı oda ve sobalı salon.', "Ocaktan marta kadar altı odayı açık tutuyoruz.\n\nKahvaltı avlu yerine sobalı salonda."],
            'en' => ['liman-23-winter-opening', 'Liman 23 stays open in winter', 'Six rooms from January to March, and a sitting room with a stove.', "Six rooms stay open from January to March.\n\nBreakfast moves from the courtyard to the sitting room, next to the stove."],
        ]);
        $add('company', now()->subDay(), [
            'tr' => ['telefon-saatleri', 'Telefon saatlerimiz değişti', 'Artık her gün 9 ile 19 arasında cevap veriyoruz.', 'Her gün 9 ile 19 arasında arayabilirsiniz.'],
        ]);
        $add('guide', now()->addDays(9), [
            'tr' => ['rizede-ilk-cay', "Rize'de ilk çay", 'İlk hasat mayısta başlar.', 'İlk hasat genellikle mayısta başlar.'],
            'en' => ['first-tea-in-rize', 'First tea in Rize', 'The first harvest starts in May.', 'The first harvest usually starts in May.'],
        ]);
    }
}
