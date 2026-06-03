<?php
require_once __DIR__ . '/inc/cms-page.php';
require_once __DIR__ . '/inc/seo.php';
$page = getCmsContent('privacy-policy');
$pageTitle = ($page['title'] ?? 'Datenschutzerklärung') . ' – Halal Map';
$pageDesc = $page['subtitle'] ?? '';
?><!DOCTYPE html>
<html lang="de">
<head><?php renderSeoMetaTags('privacy-policy', $pageTitle, $pageDesc); ?>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="css/main.css">
<link rel="stylesheet" href="css/cookie-banner.css">
<link rel="stylesheet" href="css/public.css">
</head>
<body>
<div class="legal-page">
  <a href="map.php" class="legal-back">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>
    Zurück zur Karte
  </a>
  <h1><?= htmlspecialchars($page['title'] ?? 'Datenschutzerklärung') ?></h1>
  <?php if (!empty($page['subtitle'])): ?>
  <p class="legal-subtitle"><?= htmlspecialchars($page['subtitle']) ?></p>
  <?php endif; ?>
  <?= $page['content'] ?? '' ?>
  <div class="legal-page-footer">
    <p>&copy; 2026 HALAL MAP – <a href="cookie-policy.php">Cookie-Richtlinie</a> – <a href="terms-and-conditions.php">AGB</a> – <a href="impressum.php">Impressum</a></p>
  </div>
</div>
<script src="js/public.js"></script>
<script src="js/cookie-banner.js" defer></script>
</body>
</html>
