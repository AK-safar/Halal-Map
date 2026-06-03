<?php
require_once __DIR__ . '/../api/db.php';

function getSeoSettings() {
    try {
        $db = getDB();
        $r = $db->query("SELECT key, value FROM seo_settings");
        $settings = [];
        while ($row = $r->fetchArray(SQLITE3_ASSOC)) {
            $settings[$row['key']] = $row['value'];
        }
        return $settings;
    } catch (Exception $e) {
        return [];
    }
}

function getSeoSetting($key, $default = '') {
    static $settings = null;
    if ($settings === null) $settings = getSeoSettings();
    return $settings[$key] ?? $default;
}

function updateSeoSettings($data) {
    $db = getDB();
    $insert = $db->prepare("INSERT OR REPLACE INTO seo_settings (key, value, updated_at) VALUES (:key, :value, datetime('now'))");
    foreach ($data as $key => $value) {
        $insert->bindValue(':key', $key, SQLITE3_TEXT);
        $insert->bindValue(':value', $value, SQLITE3_TEXT);
        $insert->execute();
        $insert->reset();
    }
}

function renderSeoMetaTags($pageSlug = 'map', $overrideTitle = null, $overrideDesc = null) {
    $siteTitle = $overrideTitle ?? getPageMetaTitle($pageSlug, getSeoSetting('site_title', 'Halal Map | Hannover'));
    $siteDesc = $overrideDesc ?? getPageMetaDescription($pageSlug, getSeoSetting('site_description', ''));
    $metaKeywords = getSeoSetting('meta_keywords', '');

    $baseUrl = rtrim(getSeoSetting('canonical_url', 'https://akramsafar.de/halal-map'), '/');
    $currentUrl = $baseUrl . '/' . $pageSlug;

    $ogTitle = getSeoSetting('og_title', $siteTitle);
    $ogDesc = getSeoSetting('og_description', $siteDesc);
    $ogImage = getSeoSetting('og_image') ?: getSeoSetting('social_default_image') ?: '';
    $ogSiteName = getSeoSetting('og_site_name', 'Halal Map');
    $twTitle = getSeoSetting('twitter_title', $ogTitle);
    $twDesc = getSeoSetting('twitter_description', $ogDesc);
    $twImage = getSeoSetting('twitter_image', $ogImage);

    $canonical = getSeoSetting('canonical_url', '');
    $robotsIndex = getSeoSetting('robots_index', 'index');
    $robotsFollow = getSeoSetting('robots_follow', 'follow');
    $themeColor = getSeoSetting('theme_color', '#059669');
    $appName = getSeoSetting('app_name', 'Halal Map');
    $author = getSeoSetting('author', '');
    $copyright = getSeoSetting('copyright', '');
    $lang = getSeoSetting('language', 'de');

    $faviconIco = getSeoSetting('favicon_ico') ?: 'media/logos/favicon.ico';
    $favicon32 = getSeoSetting('favicon_png_32') ?: 'media/logos/favicon-32x32.png';
    $favicon16 = getSeoSetting('favicon_png_16') ?: 'media/logos/favicon-16x16.png';
    $appleTouch = getSeoSetting('apple_touch_icon') ?: 'media/logos/apple-touch-icon.png';
    $android192 = getSeoSetting('android_icon_192') ?: 'media/logos/android-chrome-192x192.png';
    $android512 = getSeoSetting('android_icon_512') ?: 'media/logos/android-chrome-512x512.png';

    $verGoogle = $s['verification_google'] ?? '';
    $verBing = $s['verification_bing'] ?? '';

    ?><meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title><?= htmlspecialchars($siteTitle) ?></title>
<?php if ($siteDesc): ?>
<meta name="description" content="<?= htmlspecialchars($siteDesc) ?>" />
<?php endif; ?>
<?php if ($metaKeywords): ?>
<meta name="keywords" content="<?= htmlspecialchars($metaKeywords) ?>" />
<?php endif; ?>
<meta name="robots" content="<?= htmlspecialchars($robotsIndex) ?>, <?= htmlspecialchars($robotsFollow) ?>" />
<?php if ($canonical): ?>
<link rel="canonical" href="<?= htmlspecialchars($currentUrl) ?>" />
<?php endif; ?>
<?php if ($themeColor): ?>
<meta name="theme-color" content="<?= htmlspecialchars($themeColor) ?>" />
<?php endif; ?>
<?php if ($appName): ?>
<meta name="application-name" content="<?= htmlspecialchars($appName) ?>" />
<?php endif; ?>
<?php if ($author): ?>
<meta name="author" content="<?= htmlspecialchars($author) ?>" />
<?php endif; ?>
<?php if ($copyright): ?>
<meta name="copyright" content="<?= htmlspecialchars($copyright) ?>" />
<?php endif; ?>
<?php if ($verGoogle): ?>
<meta name="google-site-verification" content="<?= htmlspecialchars($verGoogle) ?>" />
<?php endif; ?>
<?php if ($verBing): ?>
<meta name="msvalidate.01" content="<?= htmlspecialchars($verBing) ?>" />
<?php endif; ?>
<link rel="icon" type="image/x-icon" href="<?= htmlspecialchars($faviconIco) ?>" />
<link rel="icon" type="image/png" sizes="32x32" href="<?= htmlspecialchars($favicon32) ?>" />
<link rel="icon" type="image/png" sizes="16x16" href="<?= htmlspecialchars($favicon16) ?>" />
<link rel="apple-touch-icon" sizes="180x180" href="<?= htmlspecialchars($appleTouch) ?>" />
<link rel="manifest" href="media/logos/site.webmanifest" />
<?php if ($android192): ?>
<link rel="icon" type="image/png" sizes="192x192" href="<?= htmlspecialchars($android192) ?>" />
<?php endif; ?>

<meta property="og:type" content="website" />
<meta property="og:title" content="<?= htmlspecialchars($ogTitle) ?>" />
<meta property="og:description" content="<?= htmlspecialchars($ogDesc) ?>" />
<meta property="og:site_name" content="<?= htmlspecialchars($ogSiteName) ?>" />
<meta property="og:url" content="<?= htmlspecialchars($currentUrl) ?>" />
<?php if ($ogImage): ?>
<meta property="og:image" content="<?= htmlspecialchars($ogImage) ?>" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<?php endif; ?>

<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="<?= htmlspecialchars($twTitle) ?>" />
<meta name="twitter:description" content="<?= htmlspecialchars($twDesc) ?>" />
<?php if ($twImage): ?>
<meta name="twitter:image" content="<?= htmlspecialchars($twImage) ?>" />
<?php endif; ?>
<?php
}

function renderOrganizationSchema($settings = null) {
    if ($settings === null) $settings = getSeoSettings();
    $orgName = $settings['org_name'] ?? '';
    if (!$orgName) return;

    $data = [
        '@context' => 'https://schema.org',
        '@type' => 'Organization',
        'name' => $orgName,
    ];
    if (!empty($settings['org_url'])) $data['url'] = $settings['org_url'];
    if (!empty($settings['org_logo'])) $data['logo'] = $settings['org_logo'];
    if (!empty($settings['contact_email'])) $data['email'] = $settings['contact_email'];
    if (!empty($settings['contact_phone'])) $data['telephone'] = $settings['contact_phone'];
    if (!empty($settings['contact_address'])) $data['address'] = ['@type' => 'PostalAddress', 'streetAddress' => $settings['contact_address']];
    if (!empty($settings['social_profiles'])) {
        $profiles = json_decode($settings['social_profiles'], true);
        if (is_array($profiles) && count($profiles)) $data['sameAs'] = $profiles;
    }
    echo '<script type="application/ld+json">' . json_encode($data, JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) . '</script>' . "\n";
}

function renderWebsiteSchema($settings = null) {
    if ($settings === null) $settings = getSeoSettings();
    $url = $settings['org_url'] ?? ($settings['canonical_url'] ?? '');
    $name = $settings['site_title'] ?? ($settings['org_name'] ?? 'Halal Map');
    if (!$url) return;

    $data = [
        '@context' => 'https://schema.org',
        '@type' => 'WebSite',
        'name' => $name,
        'url' => $url,
    ];
    echo '<script type="application/ld+json">' . json_encode($data, JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) . '</script>' . "\n";
}

function renderLogoStructuredData($settings = null) {
    if ($settings === null) $settings = getSeoSettings();
    $logo = $settings['org_logo'] ?? ($settings['logo_main'] ?? '');
    $url = $settings['org_url'] ?? ($settings['canonical_url'] ?? '');
    if (!$logo || !$url) return;

    $data = [
        '@context' => 'https://schema.org',
        '@type' => 'Organization',
        'url' => $url,
        'logo' => $logo,
    ];
    echo '<script type="application/ld+json">' . json_encode($data, JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) . '</script>' . "\n";
}

function getPageMetaTitle($pageSlug, $fallback) {
    static $settings = null;
    if ($settings === null) $settings = getSeoSettings();
    $pageSettings = isset($settings['page_meta_overrides']) ? json_decode($settings['page_meta_overrides'], true) : [];
    if (is_array($pageSettings) && isset($pageSettings[$pageSlug]['title'])) {
        return $pageSettings[$pageSlug]['title'];
    }
    return $fallback;
}

function getPageMetaDescription($pageSlug, $fallback = '') {
    static $settings = null;
    if ($settings === null) $settings = getSeoSettings();
    $pageSettings = isset($settings['page_meta_overrides']) ? json_decode($settings['page_meta_overrides'], true) : [];
    if (is_array($pageSettings) && isset($pageSettings[$pageSlug]['description'])) {
        return $pageSettings[$pageSlug]['description'];
    }
    return $fallback;
}
