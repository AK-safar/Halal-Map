const { test, expect } = require('@playwright/test');

function uniqueEmail() {
  return `pw-test+${Date.now()}@example.com`;
}

test('Register, verify, and login flow (UI)', async ({ page }) => {
  const email = uniqueEmail();
  await page.goto('/access.php');

  // Switch to register mode
  await page.click('button[data-mode="register"]');

  await page.fill('#reg-name', 'Playwright Test User');
  await page.fill('#reg-email', email);
  await page.fill('#reg-password', 'password123');

  // Submit registration
  await Promise.all([
    page.waitForSelector('#check-email', { state: 'visible', timeout: 7000 }),
    page.click('#form-register .auth-submit')
  ]);

  // Grab developer verification link if present
  const devLink = await page.getAttribute('#check-email-dev-link a', 'href');
  expect(devLink).toBeTruthy();

  // Visit verification link
  await page.goto(devLink);
  await page.waitForSelector('#success-state', { state: 'visible', timeout: 7000 });

  // Go to sign in and login
  await page.goto('/access.php');
  await page.fill('#login-email', email);
  await page.fill('#login-password', 'password123');

  await Promise.all([
    page.waitForNavigation({ timeout: 7000 }),
    page.click('#form-login .auth-submit')
  ]);

  const url = page.url();
  expect(url).toMatch(/dashboard.php|user.php|admin.php/);
});
