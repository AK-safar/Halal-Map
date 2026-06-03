# Quick Fixes - Analytics Issues

## ⚡ Issue 1: "Exclude APIs" Unauthorized - QUICK FIX

### Problem
`/api/excluded-ips.php` requires admin authentication. Line 13:
```php
$user = requireAuth('admin');  // This runs for ALL methods
```

### Quick Fix Options

#### Option A: Bypass For Development (NOT recommended for production)
Edit [api/excluded-ips.php](api/excluded-ips.php#L1-L20):

```php
// Before line 13, add:
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { 
    http_response_code(204); 
    exit; 
}

// Comment out the auth check for development:
// $user = requireAuth('admin');

// Add this temporary check instead:
// REMOVE THIS IN PRODUCTION!
if (false) {  // Disabled for dev testing
    $user = requireAuth('admin');
}
```

#### Option B: Proper Fix - Use Session Token

1. **Get Admin Token**:
   ```bash
   curl -X POST http://localhost/halal-map-standalone/api/auth.php \
     -H "Content-Type: application/json" \
     -d '{"username":"admin","password":"admin"}' \
     -b /tmp/cookies.txt
   ```

2. **Use Token in Subsequent Requests**:
   ```bash
   curl -H "X-Session-Token: YOUR_TOKEN" \
     http://localhost/halal-map-standalone/api/excluded-ips.php
   ```

---

## ⚡ Issue 2: Page Visits Not Showing - QUICK FIXES

### Root Cause #1: Cookie Consent Not Accepted
The tracker script has `data-category="analytics"` which requires consent.

**Fix**: Accept consent in cookie banner, then reload page. Check map.html line 1854.

### Root Cause #2: 30-Minute Cooldown
Same page viewed twice in 30 minutes gets filtered.

**Temporary Fix for Testing**:
Edit [api/analytics.php](api/analytics.php#L54-L71), find this section:

```php
// --- Cooldown check (anti-spam): skip if same session+page viewed within 30 minutes ---
$cooldownMinutes = 30;
$ipHash = hashIP($ip);
if ($sessionId && $page) {
    $cdStmt = $db->prepare("SELECT id FROM page_view_cooldown WHERE ip_hash = :hash AND session_id = :sid AND page_name = :page AND viewed_at > datetime('now', '-" . $cooldownMinutes . " minutes')");
    $cdStmt->bindValue(':hash', $ipHash, SQLITE3_TEXT);
    $cdStmt->bindValue(':sid', $sessionId, SQLITE3_TEXT);
    $cdStmt->bindValue(':page', $page, SQLITE3_TEXT);
    $existing = $cdStmt->execute()->fetchArray();
    if ($existing) {
        jsonResponse(['success' => true, 'filtered' => 'cooldown']);
    }
}
```

**Replace with** (for testing only - change back afterward):

```php
// --- Cooldown check (anti-spam) - DISABLED FOR TESTING ---
// $cooldownMinutes = 30;
// $ipHash = hashIP($ip);
// ... commented out for development
```

### Root Cause #3: Your IP Is Excluded
Check if your IP is in the excluded list.

**Fix**: 
1. Go to `admin.html` → Analytics Settings → Excluded IPs
2. Remove your IP if it's there

**Or check directly**:
```bash
sqlite3 data/analytics.db "SELECT ip, label FROM excluded_ips WHERE ip LIKE '%127%' OR ip LIKE '%192.168%';"
```

### Root Cause #4: Browser Ad Blocker
Some ad blockers block analytics requests.

**Fix**: Disable ad blocker for your site, or test in incognito mode with extensions disabled.

---

## 🧪 Test Tracking Immediately

### In Browser Console:
```javascript
// 1. Check tracker exists
console.log('Tracker exists:', !!window._tracker);

// 2. Check session ID
console.log('Session ID:', sessionStorage.getItem('ase_session_id'));

// 3. Try manual track
if (window._tracker) {
    window._tracker.trackVisitor()
        .then(() => console.log('✓ Tracking succeeded'))
        .catch(err => console.error('✗ Tracking failed:', err));
}

// 4. Check network in DevTools → Network tab
// Look for POST requests to api/analytics.php
// Status should be 200
// Response should be: {"success": true}
```

### Via cURL:
```bash
curl -X POST http://localhost/halal-map-standalone/api/analytics.php \
  -H "Content-Type: application/json" \
  -d '{
    "group":"test",
    "page":"debug",
    "page_url":"http://test.local/page",
    "device_info":"curl",
    "browser_name":"Unknown",
    "os":"Unknown",
    "device_type":"desktop",
    "ip_address":"127.0.0.1",
    "timestamp":"'$(date -u +%Y-%m-%dT%H:%M:%SZ)'"
  }'
```

Expected: `{"success": true}` (or `{"success": true, "filtered": "..."}`)

---

## 📋 Verification Checklist

After applying fixes, verify:

- [ ] Can login to admin.html
- [ ] Cookie banner has "Analytics" checkbox
- [ ] Checked Analytics consent in cookie banner
- [ ] Manually triggered test from browser console
- [ ] Response shows `{"success": true}` 
- [ ] No errors in browser console (DevTools → Console)
- [ ] Network tab shows 200 responses
- [ ] Visits appear in admin.html Analytics dashboard
- [ ] Visits appear in visitors.json within 1-2 minutes
- [ ] visits appear in SQLite database

---

## 🚨 If Still Not Working

1. **Check PHP error logs**:
   ```bash
   tail -f /var/log/php-fpm.log
   # or
   tail -f /var/log/apache2/error.log
   ```

2. **Enable error reporting in analytics.php**:
   Add to line 1:
   ```php
   error_reporting(E_ALL);
   ini_set('display_errors', 1);
   ```

3. **Check database permissions**:
   ```bash
   ls -la data/analytics.db
   # Should be readable/writable by web server user
   chmod 666 data/analytics.db
   ```

4. **Check database schema**:
   ```bash
   sqlite3 data/analytics.db ".schema analytics_events"
   ```

5. **Check for CORS errors**:
   In browser DevTools → Network tab, look for requests to `api/analytics.php`
   Check response headers for CORS errors

---

## 📞 Getting Help

If issues persist, provide:
1. Browser console errors (screenshot)
2. Network tab showing analytics.php request/response
3. Output of: `curl http://localhost/halal-map-standalone/api/analytics.php`
4. Current logged-in user role (admin or viewer)
5. Your current IP address and whether it's in excluded IPs
