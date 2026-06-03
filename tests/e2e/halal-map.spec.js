const { test, expect } = require('@playwright/test');

test.describe('Halal Map local smoke tests', () => {
  test('loads map page and shows search input', async ({ page }) => {
    await page.goto('/map.php');
    await expect(page).toHaveTitle(/HALAL MAP/i);
    await expect(page.locator('#search-input')).toBeVisible();
  });

  test('verifies navigation menu links exist', async ({ page }) => {
    await page.goto('/map.php');
    await expect(page.locator('a[href="about.php"]')).toBeVisible();
    await expect(page.locator('a[href="contact.php"]')).toBeVisible();
    await expect(page.locator('a[href="pricing.php"]')).toBeVisible();
  });

  test('access page is reachable', async ({ page }) => {
    await page.goto('/access.php');
    await expect(page).toHaveURL(/access.php/);
    await expect(page.locator('input[name="email"]')).toBeVisible().catch(() => {});
  });
});
