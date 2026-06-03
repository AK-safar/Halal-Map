<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Email Verification – HALAL MAP</title>
<link rel="icon" type="image/x-icon" href="media/logos/favicon.ico" />
<link rel="icon" type="image/png" sizes="32x32" href="media/logos/favicon-32x32.png" />
<link rel="icon" type="image/png" sizes="16x16" href="media/logos/favicon-16x16.png" />
<link rel="apple-touch-icon" sizes="180x180" href="media/logos/apple-touch-icon.png" />
<link rel="manifest" href="media/logos/site.webmanifest" />
<link rel="stylesheet" href="css/user-dashboard.css">
<link rel="stylesheet" href="css/verify.css">
</head>
<body>
<div class="verify-card">
  <div id="loading-state">
    <div class="spinner"></div>
    <p>Verifying your email...</p>
  </div>

  <div id="success-state" class="hidden">
    <div class="icon icon-success">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
    </div>
    <h1>Email Verified!</h1>
    <p>Your email has been successfully verified. You can now sign in to your account.</p>
    <a href="access.php" class="btn btn-primary">Go to Sign In</a>
  </div>

  <div id="error-state" class="hidden">
    <div class="icon icon-error">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
    </div>
    <h1 id="error-title">Verification Failed</h1>
    <p id="error-message">The verification link is invalid or has expired.</p>
    <button class="btn btn-primary hidden" id="resend-btn">Resend Verification</button>
    <a href="access.php" class="btn btn-outline btn-margin-top">Back to Sign In</a>
  </div>
</div>

<script src="js/verify.js"></script>
<script src="js/visitor-tracker-minimal.js"></script>
</body>
</html>
