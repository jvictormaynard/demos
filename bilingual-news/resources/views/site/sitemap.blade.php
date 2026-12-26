@php(print('<'.'?xml version="1.0" encoding="UTF-8"?'.'>'))
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
@foreach ($groups as $group)
@foreach ($group as $address)
<url><loc>{{ $address }}</loc>@if (count($group) > 1)@foreach ($group as $code => $other)<xhtml:link rel="alternate" hreflang="{{ $code }}" href="{{ $other }}"/>@endforeach
@endif
</url>
@endforeach
@endforeach
</urlset>
