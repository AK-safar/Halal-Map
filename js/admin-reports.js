'use strict';

async function loadStoryReports() {
  const tbody = document.getElementById('sr-table-body');
  const empty = document.getElementById('sr-empty');
  if (!tbody) return;
  try {
    const status = document.getElementById('sr-filter-status')?.value || '';
    const reason = document.getElementById('sr-filter-reason')?.value || '';
    const search = document.getElementById('sr-filter-search')?.value || '';
    let url = 'api/story-reports.php';
    const params = [];
    if (status) params.push('status=' + encodeURIComponent(status));
    if (reason) params.push('reason=' + encodeURIComponent(reason));
    if (search) params.push('search=' + encodeURIComponent(search));
    if (params.length) url += '?' + params.join('&');
    const r = await fetch(url);
    const reports = await r.json();
    if (!Array.isArray(reports) || reports.length === 0) {
      tbody.innerHTML = '';
      if (empty) empty.style.display = 'block';
      return;
    }
    if (empty) empty.style.display = 'none';
    tbody.innerHTML = reports.map(rpt => {
      const date = rpt.created_at ? rpt.created_at.slice(0, 10) : '-';
      const reasonLabel = esc(rpt.reason || '').replace(/_/g, ' ');
      const statusClass = rpt.status === 'pending' ? 'pending' : rpt.status === 'dismissed' ? 'rejected' : 'approved';
      const bizName = esc(rpt.business_name || rpt.business_id || '-');
      const notesVal = rpt.admin_notes ? esc(rpt.admin_notes) : '';
      const safeId = rpt.id.replace(/'/g, "\\'");
      return '<tr>'
        + '<td style="white-space:nowrap;font-size:11px;">' + date + '</td>'
        + '<td>' + bizName + '</td>'
        + '<td style="font-size:11px;text-transform:capitalize;">' + reasonLabel + '</td>'
        + '<td>' + esc(rpt.reported_by_name || '-') + '</td>'
        + '<td style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(rpt.comment || '') + '</td>'
        + '<td><span class="status-badge status-' + statusClass + '">' + esc(rpt.status) + '</span></td>'
        + '<td style="max-width:160px;font-size:12px;color:var(--text-secondary);white-space:pre-wrap;">'
        + '<span id="note-display-' + safeId + '" onclick="editNote(\'' + safeId + '\')" style="cursor:pointer;">' + (notesVal || '<span style="color:var(--text-muted)">—</span>') + '</span>'
        + '<span id="note-edit-' + safeId + '" style="display:none;">'
        + '<input id="note-input-' + safeId + '" type="text" style="width:110px;font-size:11px;padding:2px 4px;" value="' + notesVal + '" />'
        + '<button onclick="saveReportNote(\'' + safeId + '\')" style="font-size:10px;padding:2px 5px;margin-left:2px;">Save</button>'
        + '</span>'
        + '</td>'
        + '<td class="actions-cell" style="white-space:nowrap;">'
        + '<div style="display:flex;gap:8px;">'
        + '<button class="btn btn-sm btn-success" onclick="moderateReport(\'' + safeId + '\',\'reviewed\')">Review</button>'
        + '<button class="btn btn-sm btn-danger" onclick="moderateReport(\'' + safeId + '\',\'story_removed\')">Remove</button>'
        + '<button class="btn btn-sm" onclick="deleteReport(\'' + safeId + '\')">Delete</button>'
        + '</div>'
        + '</td></tr>';
    }).join('');
  } catch(e) {
    console.error('loadStoryReports error', e);
    if (tbody) tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:20px;color:var(--red);font-size:13px;">Error loading reports</td></tr>';
  }
}

function editNote(id) {
  document.getElementById('note-display-' + id).style.display = 'none';
  const editSpan = document.getElementById('note-edit-' + id);
  editSpan.style.display = 'inline';
  const inp = document.getElementById('note-input-' + id);
  if (inp) { inp.focus(); inp.select(); }
}

async function moderateReport(id, status) {
  if (status === 'story_removed' && !confirm('Remove the reported story permanently? This cannot be undone.')) return;
  try {
    const r = await fetch('api/story-reports.php', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status })
    });
    const d = await r.json();
    if (d.success) loadStoryReports();
    else alert(d.error || 'Failed');
  } catch { alert('Error moderating report'); }
}

async function deleteReport(id) {
  if (!confirm('Delete this report permanently?')) return;
  try {
    const r = await fetch('api/story-reports.php', {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    const d = await r.json();
    if (d.success) loadStoryReports();
    else alert(d.error || 'Failed');
  } catch { alert('Error deleting report'); }
}

async function saveReportNote(id) {
  const noteInput = document.getElementById('note-input-' + id);
  const admin_notes = noteInput ? noteInput.value.trim() : '';
  try {
    const r = await fetch('api/story-reports.php', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status: 'pending', admin_notes })
    });
    const d = await r.json();
    if (d.success) loadStoryReports();
    else alert(d.error || 'Failed');
  } catch { alert('Error saving note'); }
}
