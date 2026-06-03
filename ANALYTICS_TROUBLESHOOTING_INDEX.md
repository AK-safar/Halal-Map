# Halal Map Analytics - Troubleshooting Index

## 📋 Overview

You reported two analytics issues:
1. ❌ **"Exclude APIs" returns unauthorized**
2. ❌ **Page visits aren't showing in analytics**

I've analyzed your codebase and created comprehensive debugging resources.

---

## 📚 Documentation Files Created

### 1. **START HERE** → [QUICK_FIXES.md](QUICK_FIXES.md)
**Best for**: Getting a quick fix immediately  
**Contains**:
- One-line explanations of each problem
- Copy-paste fix commands
- Browser console tests
- Verification checklist

**Time to read**: 5 minutes

---

### 2. **Detailed Guide** → [ANALYTICS_DEBUG_GUIDE.md](ANALYTICS_DEBUG_GUIDE.md)
**Best for**: Step-by-step troubleshooting  
**Contains**:
- Complete root cause explanations
- Fix steps for each issue
- How to debug each component
- Configuration recommendations
- Testing workflow
- Debugging checklist

**Time to read**: 15 minutes

---

### 3. **Technical Analysis** → [TECHNICAL_ANALYSIS.md](TECHNICAL_ANALYSIS.md)
**Best for**: Understanding the code internals  
**Contains**:
- Exact code locations and line numbers
- Data flow diagrams
- Verification matrix
- Configuration points
- Complete test commands

**Time to read**: 10 minutes

---

### 4. **Automated Diagnostic** → [analytics-diagnostic.sh](analytics-diagnostic.sh)
**Best for**: Running automated checks  
**Usage**:
```bash
bash analytics-diagnostic.sh http://localhost/halal-map-standalone
```

**What it checks**:
- ✓ Analytics endpoint reachability
- ✓ Cookie banner existence
- ✓ Visitor data file status
- ✓ Database integrity
- ✓ Excluded IPs endpoint authorization
- ✓ Tracker script accessibility
- ✓ Full analytics POST test

**Time to run**: < 1 minute

---

## 🎯 Quick Navigation by Problem

### "Exclude APIs" Returns Unauthorized
1. **Quick fix**: [QUICK_FIXES.md → Issue 1](QUICK_FIXES.md#%E2%9C%A1-issue-1-exclude-apis-unauthorized---quick-fix)
2. **Details**: [ANALYTICS_DEBUG_GUIDE.md → Issue 1](ANALYTICS_DEBUG_GUIDE.md#-issue-1-exclude-apis-returns-unauthorized)
3. **Code analysis**: [TECHNICAL_ANALYSIS.md → Issue 1](TECHNICAL_ANALYSIS.md#issue-1-exclude-apis-returns-unauthorized-)

**Root cause**: No admin session token provided  
**Fix time**: < 2 minutes

---

### Page Visits Not Showing
1. **Quick fixes**: [QUICK_FIXES.md → Issue 2](QUICK_FIXES.md#%E2%9C%A1-issue-2-page-visits-not-showing---quick-fixes)
2. **Details**: [ANALYTICS_DEBUG_GUIDE.md → Issue 2](ANALYTICS_DEBUG_GUIDE.md#-issue-2-page-visits-not-showing-in-analytics)
3. **Code analysis**: [TECHNICAL_ANALYSIS.md → Issue 2](TECHNICAL_ANALYSIS.md#issue-2-page-visits-not-showing-in-analytics-)

**Root causes** (check each):
1. Cookie consent not accepted → Tracker script doesn't run
2. 30-minute cooldown active → Visits filtered if reloaded too soon
3. Your IP excluded → Visits from your IP filtered
4. Browser ad blocker → Requests blocked
5. Script error → Check browser console

**Fix time**: 5-15 minutes depending on cause

---

## 🚀 Step-By-Step for Complete Troubleshooting

### If You Have < 5 Minutes
1. Run: `bash analytics-diagnostic.sh http://localhost/halal-map-standalone`
2. Read output (tells you which issue is most likely)
3. Jump to matching quick fix in [QUICK_FIXES.md](QUICK_FIXES.md)

### If You Have 15 Minutes
1. Read [QUICK_FIXES.md](QUICK_FIXES.md) completely
2. Apply the relevant quick fix
3. Test using the provided verification checklist

### If You Have 30+ Minutes (Full Debugging)
1. Read [ANALYTICS_DEBUG_GUIDE.md](ANALYTICS_DEBUG_GUIDE.md) completely
2. Follow the troubleshooting workflow section
3. Use [TECHNICAL_ANALYSIS.md](TECHNICAL_ANALYSIS.md) for code reference
4. Run diagnostic script to validate fixes

---

## 🔍 Issue Summary

### Issue #1: "Exclude APIs" Unauthorized

| Aspect | Details |
|--------|---------|
| **File** | `api/excluded-ips.php` |
| **Line** | 13 |
| **Problem** | Requires admin authentication |
| **Error Code** | 401 Unauthorized |
| **Root Cause** | Missing/invalid session token |
| **Solution** | Provide `X-Session-Token` header with valid admin session |
| **Effort** | ⭐ Easy (1-2 min) |

---

### Issue #2: Page Visits Not Showing

| Aspect | Details |
|--------|---------|
| **Files** | `js/visitor-tracker-minimal.js`, `api/analytics.php`, `map.html` |
| **Multiple Causes** | See checklist below |
| **Root Cause A** | Tracking script requires cookie consent (`data-category="analytics"`) |
| **Root Cause B** | 30-minute cooldown filters repeated views |
| **Root Cause C** | Your IP may be in excluded IPs list |
| **Root Cause D** | Browser ad blocker |
| **Root Cause E** | Script execution error |
| **Effort** | ⭐⭐ Medium (5-15 min) |

---

## ✅ Verification Commands

### Verify Issue #1 is Fixed
```bash
# Get admin token
TOKEN=$(curl -s -X POST http://localhost/halal-map-standalone/api/auth.php \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin"}' | jq -r '.token')

# Use token to access excluded IPs
curl -H "X-Session-Token: $TOKEN" \
  http://localhost/halal-map-standalone/api/excluded-ips.php

# Should return: {"success": true, "data": [...]}
```

### Verify Issue #2 is Fixed
```bash
# Check if data is being stored
sqlite3 data/analytics.db "SELECT COUNT(*) FROM analytics_events;"

# Check if visitors.json has entries
cat data/visitors.json | jq '. | length'

# Both should show > 0 if tracking is working
```

---

## 📞 Support Info

### Browser Developer Tools Checklist
- [ ] Open DevTools (F12)
- [ ] Go to Console tab
- [ ] Look for red error messages
- [ ] Go to Network tab
- [ ] Filter for "analytics.php"
- [ ] Check HTTP response codes (should be 200)
- [ ] Check response body (should be `{"success": true}`)

### Database Commands
```bash
# Count total visits
sqlite3 data/analytics.db "SELECT COUNT(*) FROM analytics_events;"

# See recent visits
sqlite3 data/analytics.db "SELECT page_name, country, timestamp FROM analytics_events ORDER BY timestamp DESC LIMIT 10;"

# Check excluded IPs
sqlite3 data/analytics.db "SELECT ip, label FROM excluded_ips;"

# Check if cooldown is blocking you
sqlite3 data/analytics.db "SELECT * FROM page_view_cooldown ORDER BY viewed_at DESC LIMIT 5;"
```

---

## 📋 Reading Order (Recommended)

1. **First**: This file (you're reading it now) ← Overview
2. **Second**: [QUICK_FIXES.md](QUICK_FIXES.md) ← Immediate solutions
3. **If needed**: [ANALYTICS_DEBUG_GUIDE.md](ANALYTICS_DEBUG_GUIDE.md) ← Detailed walkthrough
4. **For reference**: [TECHNICAL_ANALYSIS.md](TECHNICAL_ANALYSIS.md) ← Code deep-dive
5. **To automate**: Run [analytics-diagnostic.sh](analytics-diagnostic.sh) ← Auto-detection

---

## 🎓 Key Findings

### Issue #1: Auth Problem (Expected Behavior ✓)
- ✅ The excluded-ips endpoint **should** require authentication
- ❌ But you need to provide a valid session token
- 🔧 Quick fix: Login and pass token in `X-Session-Token` header

### Issue #2: Multi-Cause Problem
- ❌ Cause A: Tracker script requires cookie consent acceptance
- ❌ Cause B: 30-minute cooldown prevents rapid testing
- ❌ Cause C: Your IP might be in excluded list
- ❌ Cause D: Browser extensions might block requests
- ❌ Cause E: JavaScript errors preventing tracking

---

## 🛠️ Files Involved

```
Halal Map Analytics System
├── 📄 Frontend (Client-side Tracking)
│   ├── map.html (line 1854) - includes tracker
│   └── js/visitor-tracker-minimal.js - tracking logic
│
├── 📄 Backend (Server-side)
│   ├── api/analytics.php - receives & stores visits
│   ├── api/analytics-report.php - generates reports
│   ├── api/excluded-ips.php - manages IP filtering
│   ├── api/auth.php - authentication
│   └── api/db.php - database functions
│
├── 💾 Data Storage
│   ├── data/analytics.db - SQLite database
│   ├── data/visitors.json - JSON backup
│   └── data/admin.json - admin credentials
│
└── 📋 Config
    └── api/config.php - settings
```

---

## 💡 Pro Tips

1. **For testing**: Use incognito window to bypass 30-minute cooldown
2. **For debugging**: Check browser Network tab for actual request/response
3. **For quick fixes**: Copy commands from QUICK_FIXES.md and modify BASE_URL
4. **For automation**: Run diagnostic script before each test
5. **For production**: Keep cooldown at 30 minutes, keep auth required

---

## ❓ Still Have Questions?

1. Check [ANALYTICS_DEBUG_GUIDE.md](ANALYTICS_DEBUG_GUIDE.md#-still-have-questions) for FAQ
2. Run [analytics-diagnostic.sh](analytics-diagnostic.sh) to identify the specific issue
3. Cross-reference error message with [TECHNICAL_ANALYSIS.md](TECHNICAL_ANALYSIS.md)

---

**Created**: May 17, 2026  
**For**: Halal Map Standalone Analytics System  
**Version**: 1.0  
**Status**: Ready for troubleshooting
