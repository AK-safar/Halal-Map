const { test, expect } = require('@playwright/test');

test.describe('Halal Map API smoke tests', () => {
  test('GET /api/auth.php?action=csrf returns CSRF token', async ({ request }) => {
    const response = await request.get('/api/auth.php?action=csrf');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toHaveProperty('csrf_token');
    expect(typeof body.csrf_token).toBe('string');
    expect(body.csrf_token.length).toBeGreaterThan(0);
  });

  test('GET /api/auth.php?action=check returns unauthenticated state', async ({ request }) => {
    const response = await request.get('/api/auth.php?action=check');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toHaveProperty('authenticated');
    expect(body.authenticated).toBe(false);
  });

  test('GET /api/businesses.php returns an array of entries', async ({ request }) => {
    const response = await request.get('/api/businesses.php');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(Array.isArray(body)).toBe(true);
  });

  test('GET /api/auth.php?action=admins requires auth', async ({ request }) => {
    const response = await request.get('/api/auth.php?action=admins');
    expect(response.status()).toBe(401);
    const body = await response.json();
    expect(body).toHaveProperty('error');
  });

  test('POST /api/auth.php?action=login authenticates admin and allows admin API access', async ({ page }) => {
    const csrfRes = await page.request.get('/api/auth.php?action=csrf');
    expect(csrfRes.status()).toBe(200);
    const csrfBody = await csrfRes.json();
    expect(csrfBody).toHaveProperty('csrf_token');

    const loginRes = await page.request.post('/api/auth.php?action=login', {
      headers: {
        'X-CSRF-Token': csrfBody.csrf_token,
      },
      data: JSON.stringify({
        username: 'admin',
        password: 'admin',
      }),
    });

    expect(loginRes.status()).toBe(200);
    const loginBody = await loginRes.json();
    expect(loginBody).toHaveProperty('success', true);
    expect(loginBody).toHaveProperty('username', 'admin');

    const adminRes = await page.request.get('/api/auth.php?action=admins');
    expect(adminRes.status()).toBe(200);
    const adminBody = await adminRes.json();
    expect(Array.isArray(adminBody)).toBe(true);
    expect(adminBody[0]).toHaveProperty('username');
  });
});
