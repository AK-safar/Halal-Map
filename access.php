<?php
require_once __DIR__ . '/api/db.php';
secureSessionStart();

// Check if admin is logged in
if (!empty($_SESSION['admin_logged_in'])) {
    header('Location: admin.php');
    exit;
}

// Check if regular user is logged in
if (!empty($_SESSION['user_logged_in'])) {
    header('Location: dashboard.php');
    exit;
}

// Check token-based auth fallback
$sessionUser = getSessionUser();
if ($sessionUser) {
    if ($sessionUser['role'] === 'admin') {
        header('Location: admin.php');
        exit;
    } else {
        header('Location: dashboard.php');
        exit;
    }
}
?>
<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Halal Map</title>
<link rel="icon" type="image/x-icon" href="media/logos/favicon.ico" />
<link rel="icon" type="image/png" sizes="32x32" href="media/logos/favicon-32x32.png" />
<link rel="icon" type="image/png" sizes="16x16" href="media/logos/favicon-16x16.png" />
<link rel="apple-touch-icon" sizes="180x180" href="media/logos/apple-touch-icon.png" />
<link rel="manifest" href="media/logos/site.webmanifest" />
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="css/splash.css">
<link rel="stylesheet" href="css/access.css">
<link rel="stylesheet" href="css/cookie-banner.css">
<script src="https://accounts.google.com/gsi/client" async defer></script>
</head>
<body>

<!-- Splash Overlay (plays first, then hides to reveal access) -->
<div id="splash" data-duration="5500">

  <div class="splash-map-bg">
    <div class="splash-map-layer">
      <div class="splash-map-grid"></div>
      <div class="splash-map-grid"></div>
    </div>
    <div class="splash-map-dots"></div>
    <div class="splash-map-dots-2"></div>
  </div>

  <div class="splash-overlay"></div>

  <div class="splash-pin" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
      <circle cx="12" cy="10" r="3"/>
    </svg>
    <div class="splash-pin-ring"></div>
    <div class="splash-pin-ring"></div>
    <div class="splash-pin-ring"></div>
  </div>

  <div class="splash-content">
    <div class="splash-logo">
      <img src="media/logos/logo.png" alt="Halal Map">
    </div>
    <h1 class="splash-title">Halal Map</h1>
    <p class="splash-tagline">Discover halal businesses near you</p>
  </div>

  <div class="splash-loader">
    <div class="splash-loader-dot"></div>
    <div class="splash-loader-dot"></div>
    <div class="splash-loader-dot"></div>
  </div>

  <audio id="introSfx" preload="auto" autoplay playsinline>
    <source src="media/SFX/startup.mp3" type="audio/mpeg">
  </audio>

</div>

<div id="view-auth">
  <div class="page">

  <!-- Branding -->
  <div class="brand">
    <div class="brand-logo">
      <img src="media/logos/logo.png" alt="HALAL MAP">
    </div>
    <h1>HALAL MAP</h1>
    <p>Discover halal businesses near you</p>
  </div>

  <!-- Continue as Visitor -->
  <a class="visitor-card" href="map.php">
    <div class="visitor-icon">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
    </div>
    <div class="visitor-body">
      <div class="visitor-title">Continue as Visitor</div>
      <div class="visitor-desc">Explore the map without signing in</div>
    </div>
    <div class="visitor-arrow">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
    </div>
  </a>

  <!-- Auth Section -->
  <div class="auth-section">

    <!-- Role Toggle -->
    <div class="role-toggle">
      <button class="role-btn" data-role="admin">Admin</button>
      <button class="role-btn active" data-role="business">Business</button>
      <button class="role-btn" data-role="user">User</button>
    </div>

    <!-- Mode Toggle -->
    <div class="mode-toggle">
      <button class="mode-btn active" data-mode="login">Login</button>
      <button class="mode-btn" data-mode="register">Register</button>
    </div>

    <!-- Error/Success -->
    <div class="auth-error" id="auth-error"></div>
    <div class="auth-success" id="auth-success"></div>
    <?php if (!empty($_GET['disabled'])): ?>
    <div class="auth-error" style="display:block;">Your account has been disabled. Please contact the administrator.</div>
    <?php endif; ?>

    <!-- Login Form -->
    <div class="auth-form active" id="form-login">
      <div class="form-group">
        <label>Email</label>
        <input type="email" id="login-email" placeholder="your@email.com">
      </div>
      <div class="form-group">
        <label>Password</label>
        <input type="password" id="login-password" placeholder="Password">
        <div class="access-inline-gap">
          <a class="forgot-link">Forgot password?</a>
        </div>
      </div>
      <button class="auth-submit">Sign In</button>
    </div>

    <!-- Register Form -->
    <div class="auth-form" id="form-register">
      <div class="form-group">
        <label>Full Name</label>
        <input type="text" id="reg-name" placeholder="Your name">
      </div>
      <div class="form-group">
        <label>Email</label>
        <input type="email" id="reg-email" placeholder="your@email.com">
      </div>
      <div class="form-group">
        <label>Password</label>
        <input type="password" id="reg-password" placeholder="At least 6 characters">
      </div>
      <button class="auth-submit">Create Account</button>
    </div>

    <!-- Google Sign-In Divider -->
    <div class="google-divider"><span>or</span></div>

    <!-- Google Sign-In -->
    <div class="google-auth-section">
      <div id="g_id_onload"
           data-client_id="<?= defined('GOOGLE_CLIENT_ID') ? GOOGLE_CLIENT_ID : '' ?>"
           data-context="signin"
           data-ux_mode="popup"
           data-callback="handleGoogleCredential"
           data-auto_prompt="false">
      </div>
      <div class="g_id_signin"
           data-type="standard"
           data-shape="rectangular"
           data-theme="outline"
           data-text="signin_with"
           data-size="large"
           data-logo_alignment="left"
           data-width="440">
      </div>
    </div>

    <!-- Forgot Password -->
    <div class="auth-form" id="form-forgot">
      <p class="access-help-text">Enter your email to receive a reset link.</p>
      <div class="form-group">
        <label>Email</label>
        <input type="email" id="forgot-email" placeholder="your@email.com">
      </div>
      <button class="auth-submit">Send Reset Link</button>
      <div class="auth-link"><a>← Back to sign in</a></div>
    </div>

    <!-- Check Email -->
    <div class="check-email-view" id="check-email">
      <div class="access-check-icon">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
      </div>
      <h2 class="access-check-title">Check Your Email</h2>
      <p class="access-check-copy">We sent a verification link to:</p>
      <p id="check-email-address" class="access-check-address"></p>
      <p class="access-check-note">Click the link to activate your account.</p>
      <div id="check-email-dev-link" class="access-dev-link">
        <strong class="access-dev-link-title">DEV: Direct link</strong><br>
        <a href="" class="access-dev-link-anchor"></a>
      </div>
      <button class="auth-submit access-resend-btn" id="resend-btn">Resend Email</button>
      <div id="resend-msg" class="access-resend-msg"></div>
      <div class="auth-link"><a>← Back to sign in</a></div>
    </div>

  </div>
</div>
</div>

<div class="halal-legal-footer">
  <a href="privacy-policy.php">Datenschutz</a>
  <span class="footer-sep">·</span>
  <a href="cookie-policy.php">Cookies</a>
  <span class="footer-sep">·</span>
  <a href="terms-and-conditions.php">AGB</a>
  <span class="footer-sep">·</span>
  <a href="impressum.php">Impressum</a>
</div>

<script src="js/splash.js"></script>
<script src="js/access.js"></script>
<script type="text/plain" data-category="analytics" src="js/visitor-tracker-minimal.js"></script>
<script src="js/cookie-banner.js" defer></script>
</body>
</html>
