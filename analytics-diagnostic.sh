#!/bin/bash
# Halal Map Analytics - Quick Diagnostic Script
# Usage: bash analytics-diagnostic.sh

BASE_URL="${1:-http://localhost/halal-map-standalone}"
TEMP_DIR="/tmp/halal-map-diagnostics"
mkdir -p "$TEMP_DIR"

echo "🔍 Halal Map Analytics Diagnostic Tool"
echo "======================================"
echo "Testing: $BASE_URL"
echo ""

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

pass() { echo -e "${GREEN}✓ PASS${NC} $1"; }
fail() { echo -e "${RED}✗ FAIL${NC} $1"; }
warn() { echo -e "${YELLOW}⚠ WARN${NC} $1"; }

# Test 1: Check if analytics.php exists and accepts POST
echo "Test 1: Analytics endpoint reachable?"
RESPONSE=$(curl -s -X POST "$BASE_URL/api/analytics.php" \
  -H "Content-Type: application/json" \
  -d '{"page_url":"test"}' \
  -w "\n%{http_code}")

STATUS=$(echo "$RESPONSE" | tail -n1)
if [ "$STATUS" = "400" ]; then
    pass "Analytics POST endpoint responds (returns 400 for invalid data, which is expected)"
elif [ "$STATUS" = "200" ]; then
    pass "Analytics POST endpoint responds with 200"
else
    fail "Analytics endpoint returned $STATUS"
fi
echo ""

# Test 2: Check if cookie consent file exists
echo "Test 2: Cookie banner script exists?"
if [ -f "${BASE_URL%/*}/js/cookie-banner.js" ] || curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/js/cookie-banner.js" | grep -q "200"; then
    pass "cookie-banner.js found"
else
    warn "cookie-banner.js not found or returning non-200"
fi
echo ""

# Test 3: Check if visitor data file exists and has content
echo "Test 3: Visitor data file?"
VISITORS_FILE="${BASE_URL%/*}/data/visitors.json"
if [ -f "$VISITORS_FILE" ]; then
    COUNT=$(grep -o "{" "$VISITORS_FILE" 2>/dev/null | wc -l)
    if [ "$COUNT" -gt 0 ]; then
        pass "visitors.json exists with $COUNT entries"
    else
        warn "visitors.json exists but is empty or malformed"
    fi
else
    warn "visitors.json not found (normal if no visits yet)"
fi
echo ""

# Test 4: Check analytics database exists
echo "Test 4: Analytics database?"
DB_FILE="${BASE_URL%/*}/data/analytics.db"
if [ -f "$DB_FILE" ]; then
    pass "analytics.db exists"
    if command -v sqlite3 &> /dev/null; then
        COUNT=$(sqlite3 "$DB_FILE" "SELECT COUNT(*) FROM analytics_events LIMIT 1" 2>/dev/null || echo "0")
        if [ "$COUNT" != "0" ] && [ "$COUNT" != "" ]; then
            pass "Database has $COUNT recorded visits"
        else
            warn "Database is empty (no visits recorded yet)"
        fi
    fi
else
    warn "analytics.db not found"
fi
echo ""

# Test 5: Check excluded IPs endpoint (requires auth)
echo "Test 5: Excluded IPs endpoint authorization?"
RESPONSE=$(curl -s "$BASE_URL/api/excluded-ips.php" -w "\n%{http_code}")
STATUS=$(echo "$RESPONSE" | tail -n1)
if [ "$STATUS" = "401" ]; then
    fail "Unauthorized (expected - requires admin login)"
    echo "   This is normal. You need to authenticate first."
elif [ "$STATUS" = "200" ]; then
    pass "Authorized (you're logged in)"
else
    warn "Unexpected status: $STATUS"
fi
echo ""

# Test 6: Check tracker script exists
echo "Test 6: Visitor tracker script?"
if curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/js/visitor-tracker-minimal.js" | grep -q "200"; then
    pass "visitor-tracker-minimal.js is accessible"
else
    fail "visitor-tracker-minimal.js returned non-200 status"
fi
echo ""

# Test 7: Try a direct analytics POST with full data
echo "Test 7: Full analytics POST test?"
POST_DATA=$(cat <<EOF
{
  "group": "diagnostic",
  "page": "test",
  "page_url": "$BASE_URL/test",
  "device_info": "DiagnosticScript/1.0",
  "browser_name": "curl",
  "os": "Linux",
  "device_type": "desktop",
  "screen_res": "1920x1080",
  "ip_address": "127.0.0.1",
  "country": "Local",
  "city": "Test",
  "language": "en",
  "referrer_url": "",
  "traffic_source": "diagnostic",
  "session_id": "diag_session_$(date +%s)",
  "session_start": "$(date -u +'%Y-%m-%dT%H:%M:%SZ')",
  "timestamp": "$(date -u +'%Y-%m-%dT%H:%M:%SZ')"
}
EOF
)

RESPONSE=$(curl -s -X POST "$BASE_URL/api/analytics.php" \
  -H "Content-Type: application/json" \
  -d "$POST_DATA" \
  -w "\n%{http_code}")

BODY=$(echo "$RESPONSE" | head -n -1)
STATUS=$(echo "$RESPONSE" | tail -n1)

if [ "$STATUS" = "200" ] && echo "$BODY" | grep -q '"success":true'; then
    pass "Analytics tracking POST successful"
    if echo "$BODY" | grep -q '"filtered"'; then
        FILTER=$(echo "$BODY" | grep -o '"filtered":"[^"]*"' | cut -d'"' -f4)
        warn "Visit was filtered: $FILTER (might be bot, cooldown, or excluded IP)"
    fi
else
    fail "Analytics tracking POST failed (HTTP $STATUS)"
    echo "   Response: $BODY"
fi
echo ""

# Test 8: Check map.html includes tracker
echo "Test 8: Tracker included in map.html?"
MAP_FILE="${BASE_URL%/*}/map.html"
if grep -q "visitor-tracker-minimal.js" "$MAP_FILE" 2>/dev/null; then
    if grep -q 'data-category="analytics"' "$MAP_FILE" 2>/dev/null; then
        warn "Tracker is included but requires cookie consent (data-category='analytics')"
        echo "   → Users must accept analytics consent for tracking to work"
    else
        pass "Tracker is included and should load automatically"
    fi
else
    fail "Tracker script not found in map.html"
fi
echo ""

# Summary
echo "📋 DIAGNOSTIC SUMMARY"
echo "===================="
echo ""
echo "Most likely causes of issues:"
echo ""
echo "❌ NO VISITS SHOWING:"
echo "   1. Check if you accepted 'Analytics' in cookie consent"
echo "   2. Open browser DevTools → Console → Look for errors"
echo "   3. Check browser DevTools → Network → Look for failed requests to analytics.php"
echo "   4. Make sure you're not reloading the same page within 30 minutes"
echo ""
echo "❌ EXCLUDE APIs UNAUTHORIZED:"
echo "   1. You must login as admin first"
echo "   2. Check that your admin session is valid"
echo "   3. Verify your IP isn't in an IP allowlist that blocks you"
echo ""
echo "📝 Next steps:"
echo "   1. Check ANALYTICS_DEBUG_GUIDE.md for detailed troubleshooting"
echo "   2. Run: sqlite3 data/analytics.db \"SELECT * FROM analytics_events LIMIT 5;\""
echo "   3. Check browser console for JavaScript errors"
echo ""
