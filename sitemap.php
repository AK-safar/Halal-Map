<?php
require_once __DIR__ . '/inc/seo.php';

header('Content-Type: application/xml; charset=utf-8');

$settings = getSeoSettings();
$enableSitemap = $settings['enable_sitemap'] ?? '1';
if ($enableSitemap !== '1') {
    echo '<?xml version="1.0" encoding="UTF-8"?>';
    echo '<!-- Sitemap disabled -->';
    exit;
}

$baseUrl = rtrim($settings['canonical_url'] ?? 'https://akramsafar.de/halal-map', '/');

$pages = [
    ['loc' => $baseUrl . '/', 'priority' => '1.0', 'changefreq' => 'daily'],
    ['loc' => $baseUrl . '/map.php', 'priority' => '1.0', 'changefreq' => 'daily'],
    ['loc' => $baseUrl . '/about.php', 'priority' => '0.7', 'changefreq' => 'monthly'],
    ['loc' => $baseUrl . '/pricing.php', 'priority' => '0.6', 'changefreq' => 'monthly'],
    ['loc' => $baseUrl . '/faq.php', 'priority' => '0.7', 'changefreq' => 'monthly'],
    ['loc' => $baseUrl . '/impressum.php', 'priority' => '0.3', 'changefreq' => 'yearly'],
    ['loc' => $baseUrl . '/privacy-policy.php', 'priority' => '0.3', 'changefreq' => 'yearly'],
    ['loc' => $baseUrl . '/cookie-policy.php', 'priority' => '0.3', 'changefreq' => 'yearly'],
    ['loc' => $baseUrl . '/terms-and-conditions.php', 'priority' => '0.3', 'changefreq' => 'yearly'],
    ['loc' => $baseUrl . '/contact.php', 'priority' => '0.5', 'changefreq' => 'monthly'],
];

echo '<?xml version="1.0" encoding="UTF-8"?>';
?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<?php foreach ($pages as $p): ?>
  <url>
    <loc><?= htmlspecialchars($p['loc']) ?></loc>
    <priority><?= $p['priority'] ?></priority>
    <changefreq><?= $p['changefreq'] ?></changefreq>
  </url>
<?php endforeach; ?>
</urlset>
