<?php require_once __DIR__ . '/inc/seo.php'; ?><!DOCTYPE html>
<html lang="de">
<head><?php renderSeoMetaTags('contact', 'Kontakt – Halal Map', 'Kontaktieren Sie uns – Halal Map Hannover'); ?>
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
  <h1>Kontakt</h1>
  <p class="legal-subtitle">Haben Sie Fragen, Anregungen oder Feedback? Wir freuen uns auf Ihre Nachricht.</p>

  <div class="contact-success" id="contact-success">
    <strong>Vielen Dank!</strong> Ihre Nachricht wurde erfolgreich übermittelt. Wir werden uns so bald wie möglich bei Ihnen melden.
  </div>

  <form class="contact-form" id="contact-form" novalidate>
    <div class="form-group" id="fg-name">
      <label for="contact-name">Name <span class="required-star">*</span></label>
      <input type="text" id="contact-name" placeholder="Ihr vollständiger Name" required />
      <div class="field-error">Bitte geben Sie Ihren Namen ein.</div>
    </div>

    <div class="form-group" id="fg-email">
      <label for="contact-email">E-Mail <span class="required-star">*</span></label>
      <input type="email" id="contact-email" placeholder="ihre@email.de" required />
      <div class="field-error">Bitte geben Sie eine gültige E-Mail-Adresse ein.</div>
    </div>

    <div class="form-group" id="fg-subject">
      <label for="contact-subject">Betreff <span class="required-star">*</span></label>
      <select id="contact-subject" required>
        <option value="">— Bitte wählen —</option>
        <option value="feedback">Feedback / Verbesserungsvorschlag</option>
        <option value="bug">Fehler melden</option>
        <option value="business">Unternehmenseintrag</option>
        <option value="premium">Halal+ Premium</option>
        <option value="compliance">Compliance-Review</option>
        <option value="cooperation">Kooperationsanfrage</option>
        <option value="other">Sonstiges</option>
      </select>
      <div class="field-error">Bitte wählen Sie einen Betreff.</div>
    </div>

    <div class="form-group" id="fg-message">
      <label for="contact-message">Nachricht <span class="required-star">*</span></label>
      <textarea id="contact-message" placeholder="Ihre Nachricht an uns..." required></textarea>
      <div class="field-error">Bitte geben Sie Ihre Nachricht ein.</div>
    </div>

    <button type="submit" class="submit-btn" id="contact-submit">Nachricht senden</button>
  </form>

  <div class="contact-info">
    <p><strong>E-Mail:</strong> <a href="mailto:info@akramsafar.de">info@akramsafar.de</a></p>
    <p><strong>Website:</strong> <a href="https://akramsafar.de" target="_blank">www.akramsafar.de</a></p>
  </div>

  <div class="legal-page-footer">
    <p>&copy; 2026 HALAL MAP – <a href="privacy-policy.php">Datenschutzerklärung</a> – <a href="cookie-policy.php">Cookie-Richtlinie</a> – <a href="terms-and-conditions.php">AGB</a> – <a href="impressum.php">Impressum</a></p>
  </div>
</div>

<script src="js/public.js"></script>
<script src="js/cookie-banner.js" defer></script>
</body>
</html>
