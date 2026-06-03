# Halal Map Analytics - Debug Guide

## 🔴 Issue 1: "Exclude APIs" Returns Unauthorized

### Root Cause
The `/api/excluded-ips.php` endpoint requires **admin authentication**:
```php
$user = requireAuth('admin');  // Line 13 in excluded-ips.php
```

This check applies to ALL methods (GET, POST, PUT, DELETE).

### Why It's Failing
1. **No session token provided** - You must send a valid `X-Session-Token` header
2. **IP allowlist may be blocking you** - Check if `ALLOWLIST_ENABLED` is set in `config.php`
3. **Session expired** - Admin sessions expire after configured duration

### ✅ Fix Steps

#### Step 1: Verify You're Logged In
First, check if you have a valid admin session:
```bash
curl -i http://localhost/halal-map-standalone/api/auth.php?action=check
```

Should return: `{"authenticated": true, "username": "admin"}`

If it returns `false`, login first:
```bash
curl -X POST http://localhost/halal-map-standalone/api/auth.php \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "YOUR_PASSWORD"}' \
  -c cookies.txt
```

#### Step 2: Use Session Token or Cookies
**Option A: With Session Token (recommended)**
```bash
curl -H "X-Session-Token: YOUR_TOKEN_HERE" \
  http://localhost/halal-map-standalone/api/excluded-ips.php
```

**Option B: With Cookies**
```bash
curl -b cookies.txt \
  http://localhost/halal-map-standalone/api/excluded-ips.php
```

#### Step 3: Check IP Allowlist
In `api/config.php`, verify:
```php
define('ALLOWLIST_ENABLED', false);  // Should be false if you're testing
```

If enabled, your IP must be in:
```php
define('ALLOWED_IPS', ['127.0.0.1', 'YOUR_IP_HERE']);
```

---

## 🔴 Issue 2: Page Visits Not Showing in Analytics

### Root Cause Analysis

#### A. Tracker Script May Not Be Running
The tracker in [map.html](map.html#L1854) has `data-category="analytics"`:
```html
<script type="text/plain" data-category="analytics" src="js/visitor-tracker-minimal.js"></script>
```

This means it requires **cookie consent** to execute.

#### B. Cookie Consent Not Accepted
Check [js/cookie-banner.js](js/cookie-banner.js) - if user hasn't accepted analytics cookies, the tracker won't load.

#### C. 30-Minute Cooldown Active
In [api/analytics.php](api/analytics.php#L60-L70), there's anti-spam logic:
```php
$cooldownMinutes = 30;
// ... check if same session+page viewed within 30 minutes
if ($existing) {
    jsonResponse(['success' => true, 'filtered' => 'cooldown']);
}
```

If you reload the same page multiple times, visits after the first are ignored for 30 minutes.

#### D. Your IP May Be Excluded
Check if your IP is in the excluded list. Visit:
```
http://localhost/halal-map-standalone/admin.html
```
Navigate to "Analytics Settings" → "Excluded IPs" and verify your IP isn't there.

### ✅ Fix Steps

#### Step 1: Enable Tracking Script Manually (For Testing)

**Option A: Disable Consent Requirement**
Edit [js/visitor-tracker-minimal.js](js/visitor-tracker-minimal.js#L1) and change script loading:

Find the cookie check that's blocking script execution and temporarily remove it, or:

**Option B: Accept Analytics Consent**
1. Open your site in incognito window
2. Check cookie banner consent settings
3. Accept "Analytics" category
4. Reload page

#### Step 2: Test with Different IP/Session

To bypass the 30-minute cooldown, use either:
- **Different browser session**: Open incognito/private window
- **Disable cooldown temporarily**: Edit [api/analytics.php](api/analytics.php#L60) cooldown check:
  ```php
  // Temporarily comment out for testing
  // if ($existing) {
  //     jsonResponse(['success' => true, 'filtered' => 'cooldown']);
  // }
  ```

#### Step 3: Verify Data Is Being Received

Check if POST requests are actually hitting your server:

**Option A: Check visitor data file**
```bash
tail -f data/visitors.json
```

**Option B: Query database directly**
```bash
sqlite3 data/analytics.db "SELECT COUNT(*) as visit_count FROM analytics_events;"
```

**Option C: Enable PHP error logging**
Add to [api/analytics.php](api/analytics.php#L1):
```php
error_log(json_encode([
    'method' => $_SERVER['REQUEST_METHOD'],
    'input' => $input ?? 'none',
    'ip' => getClientIP()
]));
```

#### Step 4: Test Tracking Script Directly

Run this in your browser console:
```javascript
// Check if tracker is initialized
console.log(window._tracker);  // Should not be null

// Check session ID
console.log(sessionStorage.getItem('ase_session_id'));

// Manually trigger a test visit
if (window._tracker) {
    window._tracker.trackVisitor().then(() => {
        console.log('Visit tracked successfully');
    }).catch(err => {
        console.error('Tracking failed:', err);
    });
}
```

---

## 🧪 Quick Sanity Checks

### Check 1: Verify Analytics Endpoint Accepts Unauthenticated Posts
```bash
curl -X POST http://localhost/halal-map-standalone/api/analytics.php \
  -H "Content-Type: application/json" \
  -d '{
    "group": "website",
    "page": "home",
    "page_url": "http://localhost/halal-map-standalone/map.html",
    "device_info": "Test Browser",
    "browser_name": "Chrome",
    "os": "Linux",
    "device_type": "desktop",
    "screen_res": "1920x1080",
    "ip_address": "192.168.1.100",
    "country": "Test Country",
    "city": "Test City",
    "language": "en",
    "referrer_url": "",
    "traffic_source": "direct",
    "session_id": "test_session_123",
    "session_start": "2024-01-01T00:00:00Z",
    "timestamp": "2024-01-01T00:00:01Z"
  }'
```

Should return: `{"success": true}`

### Check 2: Verify Database Tables Exist
```bash
sqlite3 data/analytics.db ".tables"
```

Should show: `analytics_events`, `page_view_cooldown`, `excluded_ips`, etc.

### Check 3: Verify Visitor File Is Being Updated
```bash
ls -la data/visitors.json
cat data/visitors.json | jq '. | length'  # Show number of records
```

---

## 🔧 Configuration Recommendations

### For Development/Testing
Edit `api/config.php`:
```php
// Disable IP allowlist
define('ALLOWLIST_ENABLED', false);

// Reduce cooldown to 1 minute for testing
// (You'll need to modify analytics.php line 54)

// Disable bot filtering for manual test requests
// (Comment out the bot detection section in analytics.php)
```

### For Production
```php
// Enable allowlist if behind proxy
define('ALLOWLIST_ENABLED', true);
define('ALLOWED_IPS', ['127.0.0.1', '192.168.x.x']);

// Keep 30-minute cooldown
// Keep bot filtering enabled
```

---

## 📊 Testing Workflow

1. **Clear all tracking data** (for fresh test):
   ```bash
   rm -f data/visitors.json
   sqlite3 data/analytics.db "DELETE FROM analytics_events; DELETE FROM page_view_cooldown;"
   ```

2. **Open site in incognito window** (new session)
   - Accept analytics consent if prompted
   - Visit pages

3. **Monitor in real-time**:
   ```bash
   watch -n 1 'tail -5 data/visitors.json | jq'
   ```

4. **Check admin dashboard**:
   - Go to `admin.html`
   - Navigate to Analytics
   - Verify visits appear within 1-2 minutes

---

## 📋 Debugging Checklist

- [ ] Auth works: Can login to admin.html
- [ ] Can call excluded-ips endpoint with valid session token
- [ ] Cookie consent allows analytics tracking
- [ ] Tracking script runs (check browser console)
- [ ] POST to analytics.php succeeds
- [ ] Data appears in visitors.json or database
- [ ] 30-minute cooldown isn't blocking test visits
- [ ] Your IP isn't in excluded IPs list
- [ ] No CORS/network errors in browser console
