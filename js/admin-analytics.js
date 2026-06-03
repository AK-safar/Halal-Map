'use strict';

// ===== ANALYTICS DASHBOARD =====
// These are declared in admin-core.js — do not redeclare

function clearAnalyticsUI() {
  const zeroData = {
    periods: {
      today: { views: 0, uniques: 0 },
      yesterday: { views: 0, uniques: 0 },
      '7days': { views: 0, uniques: 0 },
      '30days': { views: 0, uniques: 0 },
      thisMonth: { views: 0, uniques: 0 },
      prevMonth: { views: 0, uniques: 0 }
    },
    growth_percent: 0,
    top_pages: [],
    daily_trend: [],
    traffic_sources: [],
    diagnostics: null
  };
  renderAnalyticsSummary(zeroData);
  renderTopPages([]);
}

async function loadAnalytics() {
  try {
    const r = await fetch(API + 'analytics-report.php?action=dashboard&_t=' + Date.now(), { cache: 'no-store' });
    const d = await r.json();
    if (!d.success) { clearAnalyticsUI(); return; }
    renderAnalyticsSummary(d.data);
    renderTopPages(d.data.top_pages);
    renderTrendChart(d.data.daily_trend);
    renderSourcesChart(d.data.traffic_sources);
  } catch { clearAnalyticsUI(); }
  loadAnalyticsMonths();
  loadExcludedIPs();
  loadRecentVisitors();
}

// Auto-refresh analytics every 5 seconds when analytics tab is active
function startAnalyticsAutoRefresh() {
  if (analyticsAutoRefreshInterval) clearInterval(analyticsAutoRefreshInterval);
  analyticsAutoRefreshInterval = setInterval(loadAnalytics, 5000);
}

function stopAnalyticsAutoRefresh() {
  if (analyticsAutoRefreshInterval) clearInterval(analyticsAutoRefreshInterval);
  analyticsAutoRefreshInterval = null;
}

function renderAnalyticsSummary(data) {
  const p = data.periods;
  const set = (id, val, sub) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
    const subEl = document.getElementById(id + '-unique');
    if (subEl) subEl.textContent = sub || '';
  };
  set('a-today', p.today.views, p.today.uniques + ' unique');
  set('a-yesterday', p.yesterday.views, p.yesterday.uniques + ' unique');
  set('a-7days', p['7days'].views, p['7days'].uniques + ' unique');
  set('a-30days', p['30days'].views, p['30days'].uniques + ' unique');
  set('a-this-month', p.thisMonth.views, p.thisMonth.uniques + ' unique');
  set('a-prev-month', p.prevMonth.views, p.prevMonth.uniques + ' unique');

  const growthEl = document.getElementById('a-growth');
  const growthLabel = document.getElementById('a-growth-label');
  const g = data.growth_percent;
  if (growthEl) {
    growthEl.textContent = (g >= 0 ? '+' : '') + g + '%';
    growthEl.style.color = g >= 0 ? 'var(--green)' : 'var(--red)';
  }
  if (growthLabel) growthLabel.textContent = g >= 0 ? 'Up from previous period' : 'Down from previous period';
}

async function resetAnalyticsData() {
  if (!confirm('Reset all analytics events and monthly reports? This cannot be undone.')) return;
  try {
    const r = await secureFetch(API + 'analytics-report.php?action=reset&_t=' + Date.now(), { method: 'POST', cache: 'no-store' });
    const d = await r.json();
    if (!d.success) throw new Error(d.error || 'Reset failed');
    clearAnalyticsUI();
    await loadAnalytics();
    await loadOverviewAnalytics();
    alert('Analytics data reset successfully. Remaining rows: events=' + (d.remaining_events ?? '?') + ', monthly=' + (d.remaining_monthly_reports ?? '?') + ', cooldown=' + (d.remaining_cooldown ?? '?'));
  } catch (e) {
    alert(e?.message || 'Failed to reset analytics data');
  }
}

function renderTopPages(pages) {
  const tbody = document.getElementById('a-top-pages-body');
  const empty = document.getElementById('a-top-pages-empty');
  if (!tbody) return;
  if (!pages || pages.length === 0) { tbody.innerHTML = ''; if (empty) empty.style.display = 'block'; return; }
  if (empty) empty.style.display = 'none';
  tbody.innerHTML = pages.map(p => `<tr><td>${esc(p.page_name || '—')}</td><td><strong>${p.views}</strong></td><td>${p.uniques}</td></tr>`).join('');
}

function renderTrendChart(trend) {
  const canvas = document.getElementById('a-trend-canvas');
  if (!canvas || !trend || trend.length === 0) return;
  if (aChartTrend) { aChartTrend.destroy(); aChartTrend = null; }

  // Simple canvas bar chart without external libraries
  const ctx = canvas.getContext('2d');
  const W = canvas.parentElement.clientWidth || 400;
  const H = 180;
  canvas.width = W * 2; canvas.height = H * 2;
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  ctx.scale(2, 2);

  const pad = { top: 15, bottom: 25, left: 35, right: 10 };
  const chartW = W - pad.left - pad.right;
  const chartH = H - pad.top - pad.bottom;
  const maxVal = Math.max(...trend.map(d => d.views), 1);
  const isDark = document.documentElement.getAttribute('data-theme') === 'light' ? false : true;
  const textColor = isDark ? '#94a3b8' : '#64748b';
  const barColor = isDark ? 'rgba(34,211,238,0.6)' : 'rgba(6,182,212,0.5)';
  const barColorHover = isDark ? '#22d3ee' : '#0891b2';

  ctx.clearRect(0, 0, W, H);

  // Grid lines
  ctx.strokeStyle = isDark ? 'rgba(51,65,85,0.5)' : 'rgba(226,232,240,0.8)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.top + (chartH / 4) * i;
    ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(W - pad.right, y); ctx.stroke();
    ctx.fillStyle = textColor; ctx.font = '9px Poppins, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(Math.round(maxVal - (maxVal / 4) * i), pad.left - 5, y + 3);
  }

  // Bars
  const barW = Math.max(4, Math.min(20, chartW / trend.length - 2));
  const gap = Math.max(1, Math.min(4, (chartW - barW * trend.length) / (trend.length + 1)));
  let x = pad.left + gap;
  trend.forEach(d => {
    const h = (d.views / maxVal) * chartH;
    const y = pad.top + chartH - h;
    ctx.fillStyle = barColor;
    ctx.fillRect(x, y, barW, h);
    // Date label (show every ~5th)
    if (trend.indexOf(d) % Math.max(1, Math.floor(trend.length / 8)) === 0 || trend.indexOf(d) === trend.length - 1) {
      ctx.fillStyle = textColor; ctx.font = '7px Poppins, sans-serif';
      ctx.textAlign = 'center';
      const label = (d.day || '').substring(5);
      ctx.fillText(label, x + barW / 2, H - pad.bottom + 14);
    }
    x += barW + gap;
  });
}

function renderSourcesChart(sources) {
  const canvas = document.getElementById('a-sources-canvas');
  if (!canvas || !sources || sources.length === 0) return;
  if (aChartSources) { aChartSources.destroy(); aChartSources = null; }

  const ctx = canvas.getContext('2d');
  const W = canvas.parentElement.clientWidth || 350;
  const H = 180;
  canvas.width = W * 2; canvas.height = H * 2;
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  ctx.scale(2, 2);

  const colors = ['#22d3ee', '#22c55e', '#f59e0b', '#ef4444', '#a855f7', '#64748b', '#3b82f6'];
  const total = sources.reduce((sum, s) => sum + s.views, 0);
  const isDark = document.documentElement.getAttribute('data-theme') === 'light' ? false : true;
  const textColor = isDark ? '#94a3b8' : '#64748b';

  ctx.clearRect(0, 0, W, H);

  // Simple horizontal bar chart
  const pad = { top: 10, bottom: 10, left: 90, right: 40 };
  const chartW = W - pad.left - pad.right;
  const barH = Math.min(28, (H - pad.top - pad.bottom) / sources.length - 6);
  const maxVal = Math.max(...sources.map(s => s.views), 1);

  sources.forEach((s, i) => {
    const y = pad.top + i * (barH + 6);
    const w = (s.views / maxVal) * chartW;
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(pad.left, y, Math.max(w, 2), barH);
    ctx.fillStyle = textColor; ctx.font = '10px Poppins, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(s.traffic_source || 'direct', pad.left - 6, y + barH / 2 + 3);
    ctx.textAlign = 'left';
    ctx.fillStyle = isDark ? '#f1f5f9' : '#0f172a';
    ctx.font = '10px Poppins, sans-serif';
    ctx.fillText(s.views + ' (' + Math.round(s.views / total * 100) + '%)', pad.left + Math.max(w, 2) + 6, y + barH / 2 + 3);
  });
}

async function loadRecentVisitors() {
  try {
    const r = await fetch(API + 'analytics-report.php?action=recent&limit=50&_t=' + Date.now(), { cache: 'no-store' });
    const d = await r.json();
    const tbody = document.getElementById('a-recent-visitors-body');
    const empty = document.getElementById('a-recent-visitors-empty');
    if (!tbody) return;
    if (!d.success || !Array.isArray(d.data) || d.data.length === 0) {
      tbody.innerHTML = '';
      if (empty) empty.style.display = 'block';
      return;
    }
    if (empty) empty.style.display = 'none';
    tbody.innerHTML = d.data.map(v => {
      const location = [v.city || '', v.country || ''].filter(Boolean).join(', ') || '—';
      const device = [v.device_type || '', v.screen_res || ''].filter(Boolean).join(' / ') || '—';
      const browserOs = [v.browser_name || '', v.os || ''].filter(Boolean).join(' / ') || '—';
      const page = v.page_name || '—';
      const ip = v.ip_address || '—';
      const source = v.traffic_source || 'direct';
      const time = formatDate(v.timestamp || '');
      return `<tr>
        <td>${esc(time)}</td>
        <td title="${esc(v.page_url || '')}">${esc(page)}</td>
        <td style="font-family:monospace;font-size:11px;">${esc(ip)}</td>
        <td>${esc(location)}</td>
        <td>${esc(device)}</td>
        <td>${esc(browserOs)}</td>
        <td>${esc(source)}</td>
      </tr>`;
    }).join('');
  } catch {}
}

// ===== MONTHLY REPORTS =====
async function loadAnalyticsMonths() {
  try {
    const r = await fetch(API + 'analytics-report.php?action=months&_t=' + Date.now(), { cache: 'no-store' });
    const d = await r.json();
    if (!d.success || !d.data) return;
    const sel = document.getElementById('a-month-select');
    if (!sel) return;
    sel.innerHTML = d.data.map(m => `<option value="${m}" ${m === new Date().toISOString().substring(0,7) ? 'selected' : ''}>${m}</option>`).join('');
    loadMonthlyReport();
  } catch {}
}

async function loadMonthlyReport() {
  const sel = document.getElementById('a-month-select');
  if (!sel) return;
  const month = sel.value;
  if (!month) return;
  try {
    const r = await fetch(API + 'analytics-report.php?action=monthly&month=' + month + '&_t=' + Date.now(), { cache: 'no-store' });
    const d = await r.json();
    if (!d.success || !d.data) return;
    renderMonthlyReport(d.data);
  } catch {}
}

function renderMonthlyReport(data) {
  const div = document.getElementById('a-monthly-results');
  if (!div) return;
  const topPages = Object.entries(data.top_pages || {}).slice(0, 10);
  const daily = Object.entries(data.daily_breakdown || {});
  const prevTotal = 0; // We'd need to fetch previous month for comparison

  div.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:16px;">
      <div class="analytics-card"><div class="a-card-num">${data.total_views}</div><div class="a-card-label">Total Views</div></div>
      <div class="analytics-card"><div class="a-card-num">${data.unique_visitors}</div><div class="a-card-label">Unique Visitors</div></div>
      <div class="analytics-card"><div class="a-card-num">${daily.length}</div><div class="a-card-label">Active Days</div></div>
      <div class="analytics-card"><div class="a-card-num">${daily.length > 0 ? Math.round(data.total_views / daily.length) : 0}</div><div class="a-card-label">Avg Daily Views</div></div>
    </div>
    <h4 style="font-size:13px;font-weight:600;margin-bottom:8px;">Top Pages</h4>
    <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:16px;">
      <thead><tr><th style="text-align:left;padding:6px 10px;border-bottom:1px solid var(--border);color:var(--text-muted);font-size:10px;text-transform:uppercase;">Page</th><th style="text-align:right;padding:6px 10px;border-bottom:1px solid var(--border);color:var(--text-muted);font-size:10px;text-transform:uppercase;">Views</th></tr></thead>
      <tbody>${topPages.map(([page, views]) => `<tr><td style="padding:4px 10px;border-bottom:1px solid var(--border);">${esc(page)}</td><td style="padding:4px 10px;border-bottom:1px solid var(--border);text-align:right;font-weight:600;">${views}</td></tr>`).join('')}</tbody>
    </table>
    <h4 style="font-size:13px;font-weight:600;margin-bottom:8px;">Daily Breakdown</h4>
    <div style="max-height:200px;overflow-y:auto;font-size:11px;">
      <table style="width:100%;border-collapse:collapse;font-size:11px;">
        <thead><tr><th style="text-align:left;padding:4px 8px;border-bottom:1px solid var(--border);color:var(--text-muted);font-size:10px;">Date</th><th style="text-align:right;padding:4px 8px;border-bottom:1px solid var(--border);color:var(--text-muted);font-size:10px;">Views</th></tr></thead>
        <tbody>${daily.map(([day, views]) => `<tr><td style="padding:3px 8px;border-bottom:1px solid var(--border);">${day}</td><td style="padding:3px 8px;border-bottom:1px solid var(--border);text-align:right;">${views}</td></tr>`).join('')}</tbody>
      </table>
    </div>
  `;
}

async function exportMonthlyCSV() {
  const sel = document.getElementById('a-month-select');
  const month = sel ? sel.value : new Date().toISOString().substring(0, 7);
  window.open(API + 'analytics-report.php?action=export-csv&month=' + month, '_blank');
}

async function exportAnalyticsCSV() {
  window.open(API + 'analytics-report.php?action=export-csv&month=' + new Date().toISOString().substring(0, 7), '_blank');
}

// ===== EXCLUDED IPs MANAGEMENT =====
function editExcludedLabel(id, currentLabel) {
  showModal(`
    <div style="padding:24px;">
      <h3 style="margin:0 0 16px;font-size:16px;">Edit Excluded IP Label</h3>
      <div class="field">
        <label>Label</label>
        <input type="text" id="excl-edit-input" value="${esc(currentLabel)}" placeholder="e.g. Office Laptop" style="padding:10px 14px;font-size:13px;width:100%;">
      </div>
      <div style="display:flex;gap:8px;margin-top:20px;">
        <button class="btn btn-primary" onclick="updateExcludedLabel(${id})">Save</button>
        <button class="btn" onclick="closeModal()">Cancel</button>
      </div>
      <div id="excl-edit-msg" style="font-size:12px;margin-top:10px;display:none;"></div>
    </div>
  `);
  document.getElementById('excl-edit-input').focus();
}

async function updateExcludedLabel(id) {
  const label = document.getElementById('excl-edit-input').value.trim();
  const msgEl = document.getElementById('excl-edit-msg');
  msgEl.style.display = 'block';
  msgEl.textContent = 'Saving...';
  msgEl.style.color = 'var(--text-muted)';

  try {
    const r = await fetch(API + 'excluded-ips.php', {
      method: 'PUT', headers: {'Content-Type':'application/json', 'X-CSRF-Token': csrfToken},
      body: JSON.stringify({id, label})
    });
    const d = await r.json();
    if (d.success) {
      msgEl.textContent = 'Label updated successfully';
      msgEl.style.color = 'var(--green)';
      setTimeout(closeModal, 800);
      loadExcludedIPs();
    } else {
      msgEl.textContent = d.error || 'Failed to update label';
      msgEl.style.color = 'var(--red)';
    }
  } catch {
    msgEl.textContent = 'Failed to update label';
    msgEl.style.color = 'var(--red)';
  }
}

async function loadExcludedIPs() {
  try {
    const r = await fetch(API + 'excluded-ips.php');
    const d = await r.json();
    if (!d.success) return;
    const tbody = document.getElementById('a-excluded-ips-body');
    const empty = document.getElementById('a-excluded-ips-empty');
    if (!tbody) return;
    if (!d.data || d.data.length === 0) { tbody.innerHTML = ''; if (empty) empty.style.display = 'block'; return; }
    if (empty) empty.style.display = 'none';
    tbody.innerHTML = d.data.map(ip => `<tr>
      <td style="font-family:monospace;font-size:11px;">${esc(ip.ip)}</td>
      <td>${esc(ip.label || '—')}</td>
      <td style="font-size:11px;color:var(--text-muted)">${formatDate(ip.created_at)}</td>
      <td style="white-space:nowrap;">
        <button class="btn btn-sm" onclick="editExcludedLabel(${ip.id}, '${esc(ip.label || '')}')" style="margin-right:4px;">Edit</button>
        <button class="btn btn-sm btn-danger" onclick="removeExcludedIP(${ip.id})">Remove</button>
      </td>
    </tr>`).join('');
  } catch {}
}

async function removeExcludedIP(id) {
  if (!confirm('Remove this IP from the exclusion list?')) return;
  try {
    const r = await fetch(API + 'excluded-ips.php', {
      method: 'DELETE', headers: {'Content-Type':'application/json', 'X-CSRF-Token': csrfToken},
      body: JSON.stringify({id})
    });
    const d = await r.json();
    if (d.success) loadExcludedIPs();
  } catch {}
}

function showAddExcludedIP() {
  showModal(`
    <div style="padding:24px;">
      <h3 style="margin:0 0 16px;font-size:16px;">Add Excluded IP</h3>
      <div class="field">
        <label>IP Address</label>
        <input type="text" id="excl-ip-input" placeholder="e.g. 192.168.1.1 or ::1" style="padding:10px 14px;font-size:13px;width:100%;">
        <div id="excl-ip-error" style="font-size:11px;color:var(--red);margin-top:4px;display:none;"></div>
      </div>
      <div class="field" style="margin-top:12px;">
        <label>Label (optional)</label>
        <input type="text" id="excl-label-input" placeholder="e.g. Office Laptop" style="padding:10px 14px;font-size:13px;width:100%;">
      </div>
      <div style="display:flex;gap:8px;margin-top:20px;">
        <button class="btn btn-primary" onclick="addExcludedIP()">Add IP</button>
        <button class="btn" onclick="closeModal()">Cancel</button>
      </div>
      <div id="excl-msg" style="font-size:12px;margin-top:10px;display:none;"></div>
    </div>
  `);
  document.getElementById('excl-ip-input').focus();
}

async function addExcludedIP() {
  const ip = document.getElementById('excl-ip-input').value.trim();
  const label = document.getElementById('excl-label-input').value.trim();
  const errorEl = document.getElementById('excl-ip-error');
  const msgEl = document.getElementById('excl-msg');

  errorEl.style.display = 'none';
  msgEl.style.display = 'none';

  if (!ip) {
    errorEl.textContent = 'IP address is required';
    errorEl.style.display = 'block';
    return;
  }

  // Basic validation
  const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}$/;
  const ipv6Regex = /^([0-9a-fA-F]{0,4}:){2,7}[0-9a-fA-F]{0,4}$/;
  if (!ipv4Regex.test(ip) && !ipv6Regex.test(ip)) {
    errorEl.textContent = 'Invalid IP address';
    errorEl.style.display = 'block';
    return;
  }

  msgEl.style.display = 'block';
  msgEl.textContent = 'Saving...';
  msgEl.style.color = 'var(--text-muted)';

  try {
    const r = await fetch(API + 'excluded-ips.php', {
      method: 'POST', headers: {'Content-Type':'application/json', 'X-CSRF-Token': csrfToken},
      body: JSON.stringify({ip, label})
    });
    const d = await r.json();
    if (d.success) {
      msgEl.textContent = 'IP added successfully';
      msgEl.style.color = 'var(--green)';
      setTimeout(closeModal, 800);
      loadExcludedIPs();
    } else {
      msgEl.textContent = 'Error: ' + (d.error || 'Unknown server error');
      msgEl.style.color = 'var(--red)';
    }
    } catch (e) {
    msgEl.textContent = e?.message || 'Network error - check console';
    msgEl.style.color = 'var(--red)';
    console.error('addExcludedIP error:', e);
  }
}
