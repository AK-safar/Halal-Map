# Analytics Tracking - Halal-Map-Standalone Only

## ✅ What Gets Tracked

**Only pages from the halal-map-standalone folder:**
- ✅ `/halal-map-standalone/map.html`
- ✅ `/halal-map-standalone/admin.html`
- ✅ `/halal-map-standalone/register.html`
- ✅ `/halal-map-standalone/submit.html`
- ✅ `/halal-map-standalone/user.html`
- ✅ `/halal-map-standalone/verify.html`
- ✅ `/halal-map-standalone/access.html`
- ✅ Any other files inside `/halal-map-standalone/` folder

## ❌ What Gets EXCLUDED

**Anything outside the halal-map-standalone folder:**
- ❌ `/aplus_studios/...` (all pages)
- ❌ Any pages outside the folder
- ❌ Direct access to any non-halal-map-standalone URLs

---

## 🔧 How It Works

### Client-Side Check (visitor-tracker-minimal.js)
```javascript
isWithinAllowedFolder() {
  // Only tracks if URL contains "halal-map-standalone"
  const pathname = window.location.pathname;
  const url = window.location.href;
  
  return pathname.includes("/halal-map-standalone/") || 
         url.includes("/halal-map-standalone/");
}
```

### Server-Side Check (analytics.php)
```php
// Only accept tracking from halal-map-standalone folder
if (strpos($pageUrl, 'halal-map-standalone') === false) {
    jsonResponse(['success' => true, 'filtered' => 'outside_allowed_folder']);
}
```

---

## 📊 Viewing Analytics

### Count Only Halal-Map Visits
```bash
sqlite3 data/analytics.db \
  "SELECT COUNT(*) FROM analytics_events 
   WHERE page_url LIKE '%halal-map-standalone%';"
```

### Get Page Breakdown
```bash
sqlite3 data/analytics.db \
  "SELECT page_name, COUNT(*) as visits FROM analytics_events 
   WHERE page_url LIKE '%halal-map-standalone%' 
   GROUP BY page_name ORDER BY visits DESC;"
```

### Via API
```bash
curl "http://localhost/halal-map-standalone/api/page-stats.php"
```

---

## ✨ Changes Made

1. **visitor-tracker-minimal.js**
   - Added `isWithinAllowedFolder()` method
   - Checks if page is within halal-map-standalone folder before tracking
   - Returns false if outside folder → tracking is skipped

2. **analytics.php**
   - Added server-side validation
   - Rejects tracking requests from URLs not containing "halal-map-standalone"
   - Returns `{"success": true, "filtered": "outside_allowed_folder"}` for excluded URLs

---

## 🧪 Testing

### Test 1: Track Halal-Map Page (Should Work)
```bash
curl -X POST http://localhost/halal-map-standalone/api/analytics.php \
  -H "Content-Type: application/json" \
  -d '{
    "page_url": "http://localhost/halal-map-standalone/map.html",
    "page": "map",
    "group": "website",
    "device_info": "test"
  }'
```
Expected: `{"success": true}`

### Test 2: Track Outside Folder (Should Be Filtered)
```bash
curl -X POST http://localhost/halal-map-standalone/api/analytics.php \
  -H "Content-Type: application/json" \
  -d '{
    "page_url": "http://localhost/aplus_studios/index.html",
    "page": "index",
    "group": "aplus_studio",
    "device_info": "test"
  }'
```
Expected: `{"success": true, "filtered": "outside_allowed_folder"}`

---

## 📋 Database Check

### See All Tracked Pages (should only show halal-map-standalone URLs)
```bash
sqlite3 data/analytics.db \
  "SELECT DISTINCT page_url FROM analytics_events LIMIT 20;"
```

All results should contain `/halal-map-standalone/` in the URL.

---

## 🎯 Summary

- **Client-side**: Tracking script checks if page is within halal-map-standalone before sending data
- **Server-side**: Analytics endpoint validates page_url contains "halal-map-standalone"
- **Result**: Only pages from `/halal-map-standalone/` folder are tracked
- **Everything else**: Automatically filtered and excluded

Your analytics dashboard now shows **only halal-map-standalone page visits**! 🎉
