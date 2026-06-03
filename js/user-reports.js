'use strict';

function formatReportDate(d) {
  if (!d) return '-';
  try { return new Date(d).toLocaleDateString('de-DE', {year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}); } catch { return d; }
}

async function loadMyReports() {
  const tbody = document.getElementById('reports-table-body');
  const empty = document.getElementById('reports-empty');
  const table = document.getElementById('reports-table');
  if (!tbody) return;
  try {
    const r = await fetch('api/story-reports.php');
    const reports = await r.json();
    if (!Array.isArray(reports) || reports.length === 0) {
      tbody.innerHTML = '';
      if (table) table.classList.add('is-hidden');
      if (empty) { empty.style.display = 'block'; empty.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/></svg><p>No reports received.</p>'; }
      return;
    }
    if (table) table.classList.remove('is-hidden');
    if (empty) empty.style.display = 'none';
    tbody.innerHTML = reports.map(rpt => {
      const date = formatReportDate(rpt.created_at);
      const reasonLabel = esc(rpt.reason || '').replace(/_/g, ' ');
      const comment = rpt.comment ? esc(rpt.comment) : '<span style="color:var(--text-muted);font-size:11px;">—</span>';
      const adminNote = rpt.admin_notes ? '<div style="font-size:11px;color:var(--text-secondary);margin-top:2px;">Admin: ' + esc(rpt.admin_notes) + '</div>' : '';
      let statusLabel = esc(rpt.status || 'pending').replace(/_/g, ' ');
      const statusClass = rpt.status === 'pending' ? 'pending' : rpt.status === 'dismissed' ? 'rejected' : 'approved';
      const isRemoved = rpt.status === 'story_removed';
      const reviewedAt = rpt.reviewed_at ? '<div style="font-size:10px;color:var(--text-muted);margin-top:2px;">' + formatReportDate(rpt.reviewed_at) + '</div>' : '';
      return '<tr>'
        + '<td style="white-space:nowrap;font-size:11px;">' + date + '</td>'
        + '<td>' + esc(rpt.business_name || rpt.business_id || '-') + '</td>'
        + '<td style="font-size:11px;text-transform:capitalize;">' + reasonLabel + '</td>'
        + '<td>' + esc(rpt.reported_by_name || '-') + '</td>'
        + '<td style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + comment + adminNote + '</td>'
        + '<td><span class="status-badge status-' + statusClass + '" style="' + (isRemoved ? 'background:rgba(239,68,68,0.15);color:#ef4444;' : '') + '">' + statusLabel + '</span>' + reviewedAt + '</td>'
        + '<td><div class="action-btns"><button class="btn btn-sm btn-danger" onclick="deleteReport(\'' + rpt.id + '\')">Delete</button></div></td>'
        + '</tr>';
    }).join('');
  } catch {
    if (tbody) tbody.innerHTML = '';
    if (empty) empty.style.display = 'block';
  }
}

async function deleteReport(id) {
  if (!confirm('Delete this report?')) return;
  try {
    const r = await secureFetch('api/story-reports.php', {
      method: 'DELETE', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id})
    });
    const d = await r.json();
    if (d.success) loadMyReports();
    else alert(d.error || 'Delete failed');
  } catch { alert('Error deleting report'); }
}
