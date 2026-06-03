# Analytics Issues - Technical Analysis

## 🔍 Issues Found

### ISSUE 1: "Exclude APIs" Returns Unauthorized ❌

#### Location
- File: `api/excluded-ips.php` line 13
- Endpoint: `/api/excluded-ips.php`

#### Root Cause
```php
// ALL HTTP methods require admin role
$user = requireAuth('admin');

// This check runs BEFORE any method handling:
if ($_SERVER['REQUEST_METHOD'] === 'GET') { ... }
if ($_SERVER['REQUEST_METHOD'] === 'POST') { ... }
if ($_SERVER['REQUEST_METHOD'] === 'PUT') { ... }
if ($_SERVER['REQUEST_METHOD'] === 'DELETE') { ... }
```

#### Why You Get "Unauthorized"
1. No valid session token provided (`X-Session-Token` header missing)
2. OR session has expired
3. OR you're not logged in with admin role
4. OR IP allowlist is enabled and your IP doesn't match

#### Related Code Flow
```
GET/POST/PUT/DELETE → requireAuth('admin') 
   → getSessionUser() [checks X-Session-Token header]
   → returns null if no session
   → jsonResponse(['error' => 'Unauthorized'], 401)
```

---

### ISSUE 2: Page Visits Not Showing in Analytics ❌

#### Multiple Root Causes (Check Each)

##### Cause A: Tracking Script Not Running
**Location**: `map.html` line 1854
```html
<script type="text/plain" data-category="analytics" src="js/visitor-tracker-minimal.js"></script>
```

**Problem**: Script has `type="text/plain"` and `data-category="analytics"`
- This requires a cookie consent manager to execute it
- If user hasn't accepted analytics cookies → script doesn't run
- Tracked in: `js/cookie-banner.js` (not found in current search, but referenced)

**Evidence**:
- Line 1854: `type="text/plain"` blocks execution
- Cookie banner must change to `type="text/javascript"` after consent

##### Cause B: 30-Minute Cooldown Active
**Location**: `api/analytics.php` lines 54-70
```php
$cooldownMinutes = 30;
$ipHash = hashIP($ip);
if ($sessionId && $page) {
    // Check if same session + page viewed in last 30 minutes
    $cdStmt = $db->prepare("SELECT id FROM page_view_cooldown 
        WHERE ip_hash = :hash 
        AND session_id = :sid 
        AND page_name = :page 
        AND viewed_at > datetime('now', '-30 minutes')");
    
    if ($existing) {
        jsonResponse(['success' => true, 'filtered' => 'cooldown']);
    }
}
```

**Problem**: Multiple reloads in 30 minutes get filtered
**Evidence**: 
- All visits return `{"success": true, "filtered": "cooldown"}`
- Data IS sent but not recorded

##### Cause C: Your IP Is Excluded
**Location**: `api/analytics.php` lines 45-48 & `api/db.php` lines 170-188
```php
// --- Excluded IP check ---
if (isIPExcluded($ip)) {
    jsonResponse(['success' => true, 'filtered' => 'excluded']);
}
```

**Check Query**:
```sql
SELECT ip, label FROM excluded_ips 
WHERE ip = '127.0.0.1' 
   OR ip = 'YOUR.IP.HERE'
```

**Evidence**:
- Response shows `{"success": true, "filtered": "excluded"}`
- You're in the excluded IPs list

##### Cause D: Bot Filtering
**Location**: `api/analytics.php` lines 35-42
```php
$bots = ['bot', 'crawler', 'spider', 'curl', 'wget', 'python-requests', 
         'headless', 'phantomjs', 'puppeteer', 'selenium', 'lighthouse', 
         'datadog', 'semrush', 'ahrefs'];

foreach ($bots as $b) {
    if (strpos($ua, $b) !== false) { 
        jsonResponse(['success' => true, 'filtered' => 'bot']);
    }
}
```

**Evidence**: If you're testing with curl or automation tools, requests are filtered

##### Cause E: Script Error or Network Failure
**Location**: `js/visitor-tracker-minimal.js` lines 180-195
```javascript
async trackVisitor() {
    // ... gather data ...
    const resp = await fetch(this.API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
    });
    
    if (!resp.ok) throw new Error("Server responded with " + resp.status);
}
```

**Symptoms**:
- Browser console shows errors
- Network tab shows failed/non-200 responses
- No tracking confirmation message

---

## 📊 Data Flow Analysis

### Tracking Data Journey
```
Browser
  ↓
[visitor-tracker-minimal.js] - REQUIRES CONSENT TO RUN
  ↓ fetch POST
[api/analytics.php]
  ↓
[Validation Checks]:
  - Is it a bot? → Filter as 'bot'
  - Is IP excluded? → Filter as 'excluded'
  - Session + page in last 30 min? → Filter as 'cooldown'
  - Valid data? → Accept & Store
  ↓
[Storage Options]:
  - SQLite: analytics_events table (primary)
  - JSON: data/visitors.json (backup)
  - Cooldown: page_view_cooldown table
```

### Admin Dashboard Data Retrieval
```
[admin.html] 
  ↓
[api/analytics-report.php?action=monthly]
  ↓ requireAuth('admin') 
[Must be authenticated]
  ↓
Query analytics_events table for date range
  ↓
[admin.html displays report]
```

---

## ✅ Verification Matrix

| Component | Status | Check | Fix If Failed |
|-----------|--------|-------|---------------|
| Tracking script included | ✅ | grep "visitor-tracker-minimal.js" map.html | Yes, line 1854 |
| Script requires consent | ✅ | grep "data-category" map.html | Expected behavior |
| Analytics POST accepts unauthenticated | ✅ | No requireAuth() on POST in analytics.php | Good design |
| Excluded IPs endpoint secured | ✅ | requireAuth('admin') in excluded-ips.php | Correct |
| Cooldown prevents spam | ✅ | 30-minute check in analytics.php | Working as designed |
| Reports require authentication | ✅ | requireAuth('viewer') in analytics-report.php | Correct |

---

## 🎯 Most Likely Scenario

Based on code analysis, **most likely problem combination**:

1. **Tracking script never runs** because:
   - User hasn't accepted analytics cookie consent, OR
   - Cookie consent manager isn't loaded, OR
   - Cookie banner isn't implemented in map.html

2. **Even if sent, gets filtered** by:
   - 30-minute cooldown on test reloads, OR
   - Your local IP (127.0.0.1) might be excluded

3. **"Exclude APIs" fails** because:
   - No admin session token provided
   - Session expired
   - Not logged in

---

## 🔧 Configuration Points

### In `api/config.php` (if exists):
```php
define('ALLOWLIST_ENABLED', false);  // Check this!
define('ALLOWED_IPS', ['127.0.0.1']);
define('ANALYTICS_COOLDOWN', 30);  // minutes
```

### In `api/db.php`:
```php
define('IDENTITY_SALT', '...');  // Used for IP hashing
define('LOGIN_BLOCK_MINUTES', 15);
define('MAX_LOGIN_ATTEMPTS', 5);
```

---

## 📈 What Should Happen (Correct Flow)

### For Visits to Show
1. ✅ User visits map.html
2. ✅ Cookie banner loads
3. ✅ User accepts "Analytics" category
4. ✅ Cookie banner changes `type="text/plain"` → `type="text/javascript"`
5. ✅ `visitor-tracker-minimal.js` executes
6. ✅ POST sent to `api/analytics.php`
7. ✅ Response: `{"success": true}` (or filtered reason)
8. ✅ Data stored in analytics_events table
9. ✅ Data appears in admin.html analytics dashboard after 1-2 minutes

### For Exclude APIs to Work
1. ✅ User logs into admin.html
2. ✅ Session token obtained
3. ✅ Token sent in `X-Session-Token` header
4. ✅ GET/POST/PUT/DELETE works on `/api/excluded-ips.php`
5. ✅ Returns 200 with IP list

---

## 🧪 How to Test Each Part

```bash
# Test 1: Analytics endpoint accepts POST
curl -X POST http://localhost/halal-map-standalone/api/analytics.php \
  -H "Content-Type: application/json" \
  -d '{"page_url": "test", "device_info": "test"}'
# Expected: {"success": true} or {"success": true, "filtered": "..."}

# Test 2: Excluded IPs requires auth
curl http://localhost/halal-map-standalone/api/excluded-ips.php
# Expected: {"error": "Unauthorized"}

# Test 3: Database has records
sqlite3 data/analytics.db "SELECT COUNT(*) FROM analytics_events;"

# Test 4: Visitors.json updated
tail data/visitors.json | jq . | head -20
```

---

## 📝 Summary Table

| Issue | Root Cause | Solution | Priority |
|-------|-----------|----------|----------|
| Exclude APIs 401 | No admin session token | Login & use X-Session-Token header | 🔴 |
| Visits not showing | Consent not accepted | Accept analytics in cookie banner | 🔴 |
| Visits not showing | 30-min cooldown | Use incognito window or wait 30 min | 🟡 |
| Visits not showing | IP excluded | Remove your IP from excluded list | 🟡 |
| Visits not showing | Script not loaded | Check browser console for errors | 🔴 |

