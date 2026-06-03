'use strict';

let allComplianceQuestions = [];

// --- Badge helpers ---
const BADGE_STYLES = {
  fully_halal: { bg: 'rgba(34,197,94,0.15)', color: '#16a34a', label: 'Fully Halal Certified' },
  mostly_halal: { bg: 'rgba(234,179,8,0.15)', color: '#ca8a04', label: 'Mostly Halal Compliant' },
  partial: { bg: 'rgba(249,115,22,0.15)', color: '#ea580c', label: 'Partial Compliance' },
  non_compliant: { bg: 'rgba(239,68,68,0.12)', color: '#dc2626', label: 'Non-Compliant' },
};

function getBadgeStyle(key) { return BADGE_STYLES[key] || BADGE_STYLES.non_compliant; }

// ===================== QUESTIONS =====================

async function loadComplianceQuestions() {
  try {
    const r = await fetch(API + 'compliance.php?action=questions');
    allComplianceQuestions = await r.json();
  } catch { allComplianceQuestions = []; }
  renderComplianceTable();
}

function renderComplianceTable() {
  const tbody = document.getElementById('compliance-table-body');
  const empty = document.getElementById('compliance-empty');
  if (!tbody) return;
  if (allComplianceQuestions.length === 0) { tbody.innerHTML = ''; empty.style.display = 'block'; return; }
  empty.style.display = 'none';
  tbody.innerHTML = allComplianceQuestions.map((q, i) => `
    <tr>
      <td style="font-size:11px;">${i + 1}</td>
      <td>
        <strong>${esc(q.question_text)}</strong>
        ${q.description ? '<br><span style="font-size:11px;color:var(--text-muted);">' + esc(q.description) + '</span>' : ''}
      </td>
      <td>${q.is_required ? '<span style="color:#22c55e;">&#10003;</span>' : '&mdash;'}</td>
      <td><span class="status-badge status-${q.is_active ? 'approved' : 'rejected'}">${q.is_active ? 'Yes' : 'No'}</span></td>
      <td class="actions-cell"><div class="action-btns">
        <button class="btn btn-sm" onclick="editComplianceQuestion('${q.id}')">Edit</button>
        <button class="btn btn-sm btn-danger" onclick="deleteComplianceQuestion('${q.id}')">Del</button>
        ${q.is_active
          ? `<button class="btn btn-sm" onclick="toggleComplianceQuestion('${q.id}', false)">Deactivate</button>`
          : `<button class="btn btn-sm btn-success" onclick="toggleComplianceQuestion('${q.id}', true)">Activate</button>`}
      </div></td>
    </tr>
  `).join('');
}

function openComplianceQuestionModal(question) {
  const overlay = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  const q = question || {};
  content.innerHTML = `
    <h2>${q.id ? 'Edit' : 'Add'} Compliance Question</h2>
    <label>Question Text *</label>
    <input id="cq-text" value="${esc(q.question_text || '')}" placeholder="e.g. Do you serve alcohol?" />
    <label>Description / Help Text</label>
    <textarea id="cq-desc" rows="2">${esc(q.description || '')}</textarea>
    <label>Correct (Halal-Compliant) Answer</label>
    <select id="cq-positive">
      <option value="yes" ${(q.positive_answer || 'yes') === 'yes' ? 'selected' : ''}>Yes</option>
      <option value="no" ${q.positive_answer === 'no' ? 'selected' : ''}>No</option>
    </select>
    <label style="display:flex;align-items:center;gap:8px;margin-top:8px;">
      <input type="checkbox" id="cq-required" ${q.is_required ? 'checked' : ''} />
      Required
    </label>
    <div class="modal-actions">
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveComplianceQuestion('${q.id || ''}')">Save</button>
    </div>
  `;
  overlay.classList.add('open');
}

async function saveComplianceQuestion(id) {
  const data = {
    question_text: document.getElementById('cq-text').value.trim(),
    description: document.getElementById('cq-desc').value.trim(),
    positive_answer: document.getElementById('cq-positive').value,
    is_required: document.getElementById('cq-required').checked,
  };
  if (!data.question_text) { alert('Question text is required'); return; }
  const method = id ? 'PUT' : 'POST';
  if (id) data.id = id;
  try {
    await secureFetch(API + 'compliance.php?action=question', {
      method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    });
    closeModal();
    loadComplianceQuestions();
  } catch { alert('Error saving question'); }
}

async function deleteComplianceQuestion(id) {
  if (!confirm('Delete this question? This will also remove all answers for it.')) return;
  try {
    await secureFetch(API + 'compliance.php?action=question', {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id })
    });
    loadComplianceQuestions();
  } catch { alert('Error deleting'); }
}

async function toggleComplianceQuestion(id, active) {
  try {
    await secureFetch(API + 'compliance.php?action=question', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, is_active: active })
    });
    loadComplianceQuestions();
  } catch { alert('Error toggling'); }
}

function editComplianceQuestion(id) {
  const q = allComplianceQuestions.find(x => x.id === id);
  if (q) openComplianceQuestionModal(q);
}

// ===================== SCORES =====================

async function loadComplianceScores() {
  try {
    const r = await fetch(API + 'compliance.php?action=all-scores&_=' + Date.now());
    const scores = await r.json();
    renderComplianceScores(scores);
  } catch { renderComplianceScores([]); }
}

function renderComplianceScores(scores) {
  const tbody = document.getElementById('compliance-scores-body');
  const empty = document.getElementById('compliance-scores-empty');
  if (!tbody) return;
  if (!scores || scores.length === 0) { tbody.innerHTML = ''; empty.style.display = 'block'; return; }
  empty.style.display = 'none';
  tbody.innerHTML = scores.map(s => {
    const score = s.total_score || 0;
    const badge = s.halal_badge || { key: 'non_compliant', label: 'Non-Compliant', color: 'red' };
    const bs = getBadgeStyle(badge.key);
    const answeredCount = s.details ? s.details.filter(d => d.answer).length : 0;
    const hasOverride = s.halal_badge && s.halal_badge.overridden;
    const hasComplianceData = answeredCount > 0 || hasOverride;
    const bizId = esc(s.business_id);
    const bizName = esc(s.business_name || s.business_id);

    let actionsHtml;
    if (hasComplianceData) {
      actionsHtml = '<div class="action-btns"><button class="btn btn-sm" onclick="openComplianceAnswersForBusiness(\'' + bizId + '\',\'' + bizName + '\')">Edit</button>'
        + '<button class="btn btn-sm" onclick="openOverrideModal(\'' + bizId + '\',\'' + bizName + '\',\'' + badge.key + '\')">Override</button></div>';
    } else {
      actionsHtml = '<div class="action-btns"><button class="btn btn-sm btn-primary" onclick="openComplianceAnswersForBusiness(\'' + bizId + '\',\'' + bizName + '\')">+ Add Score</button></div>';
    }

    return '<tr>'
      + '<td>' + bizName + '</td>'
      + '<td style="font-weight:700;font-size:13px;">' + score.toFixed(1) + ' / 5.0</td>'
      + '<td style="text-align:center;"><span class="hc-badge hc-badge-' + badge.key + '">' + esc(badge.label) + '</span></td>'
      + '<td style="font-size:11px;color:var(--text-muted);">' + answeredCount + '/' + (s.total_active_questions || 0) + '</td>'
      + '<td class="actions-cell">' + actionsHtml + '</td>'
      + '</tr>';
  }).join('');
}

// ===================== BUSINESS COMPLIANCE ANSWERS MODAL =====================

let currentComplianceBizId = '';
let currentComplianceQuestions = [];

async function openComplianceAnswersForBusiness(businessId, businessName) {
  currentComplianceBizId = businessId;
  const overlay = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  content.innerHTML = '<div style="text-align:center;padding:24px;"><div class="spinner"></div><p style="margin-top:12px;">Loading questions...</p></div>';
  overlay.classList.add('open');

  try {
    const ts = Date.now();
    const [qRes, aRes] = await Promise.all([
      fetch(API + 'compliance.php?action=questions&_=' + ts),
      fetch(API + 'compliance.php?action=answers&business_id=' + businessId + '&_=' + ts)
    ]);
    const questions = await qRes.json();
    currentComplianceQuestions = questions;
    const existingAnswers = await aRes.json();
    renderComplianceAnswerForm(content, businessName, questions, existingAnswers);
  } catch {
    content.innerHTML = '<div style="text-align:center;padding:24px;"><p style="color:var(--red);">Error loading compliance questions.</p><div class="modal-actions"><button class="btn" onclick="closeModal()">Close</button></div></div>';
  }
}

function renderComplianceAnswerForm(content, businessName, questions, existingAnswers) {
  const answerMap = {};
  existingAnswers.forEach(a => { answerMap[a.question_id] = a; });

  let html = '<h2>Compliance Answers: ' + esc(businessName) + '</h2>';
  html += '<p style="font-size:12px;color:var(--text-muted);margin-bottom:12px;">Answer the halal compliance questions for this business.</p>';
  html += '<div style="max-height:60vh;overflow-y:auto;">';

  questions.forEach(q => {
    const existing = answerMap[q.id] || {};
    const answerVal = existing.answer || '';
    html += '<div class="compliance-admin-q" style="border:1px solid var(--border);border-radius:6px;padding:10px;margin-bottom:10px;">';
    html += '<div style="font-weight:600;font-size:13px;margin-bottom:4px;">' + esc(q.question_text) + '</div>';
    if (q.description) html += '<div style="font-size:11px;color:var(--text-muted);margin-bottom:6px;">' + esc(q.description) + '</div>';
    html += '<div style="display:flex;gap:16px;">';
    html += '<label class="compliance-q-label" style="display:flex;align-items:center;gap:4px;font-size:13px;">'
      + '<input type="radio" name="cq_' + q.id + '" value="yes" ' + (answerVal === 'yes' ? 'checked' : '') + ' /> Yes</label>';
    html += '<label class="compliance-q-label" style="display:flex;align-items:center;gap:4px;font-size:13px;">'
      + '<input type="radio" name="cq_' + q.id + '" value="no" ' + (answerVal === 'no' ? 'checked' : '') + ' /> No</label>';
    html += '<label class="compliance-q-label" style="display:flex;align-items:center;gap:4px;font-size:13px;">'
      + '<input type="radio" name="cq_' + q.id + '" value="" ' + (!answerVal ? 'checked' : '') + ' /> Not Answered</label>';
    html += '</div></div>';
  });

  html += '</div>';
  html += '<div class="modal-actions" style="margin-top:12px;">';
  html += '<button class="btn" onclick="closeModal()">Cancel</button>';
  html += '<button class="btn btn-primary" onclick="saveComplianceAnswersForBusiness()">Save Answers</button>';
  html += '</div>';
  content.innerHTML = html;
}

async function saveComplianceAnswersForBusiness() {
  const bizId = currentComplianceBizId;
  if (!bizId) return;

  // Read answer values first (before showing spinner, which would remove the radio buttons)
  const questions = currentComplianceQuestions.length > 0
    ? currentComplianceQuestions
    : await (await fetch(API + 'compliance.php?action=questions&_=' + Date.now())).json();
  const answers = questions.map(q => {
    const selected = document.querySelector('input[name="cq_' + q.id + '"]:checked');
    const answerVal = selected ? selected.value : '';
    return {
      question_id: q.id,
      answer: answerVal || '',
      explanation: '',
    };
  });

  console.log('SAVE: bizId=' + bizId + ' questions=' + questions.length + ' answers=' + answers.filter(a => a.answer).length + '/' + answers.length);
  console.log('SAVE answers detail:', JSON.stringify(answers));

  const overlay = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  content.innerHTML = '<div style="text-align:center;padding:24px;"><div class="spinner"></div><p style="margin-top:12px;">Saving...</p></div>';

  try {
    const r = await secureFetch(API + 'compliance.php?action=answers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ business_id: bizId, answers: answers })
    });
    console.log('SAVE response status:', r.status);
    const d = await r.json();
    console.log('SAVE response data:', JSON.stringify(d));
    if (d.success) {
      console.log('SAVE success, score:', JSON.stringify(d.score));
      closeModal();
      loadComplianceScores();
    } else {
      alert(d.error || 'Failed to save');
      closeModal();
    }
  } catch (e) {
    console.error('SAVE error:', e);
    alert('Connection error: ' + (e.message || e));
    closeModal();
  }
}

async function refreshBizScore(businessId) {
  try {
    const r = await fetch(API + 'compliance.php?action=score&business_id=' + businessId);
    const d = await r.json();
    if (d && d.business_id) {
      loadComplianceScores();
    }
  } catch { /* ignore */ }
}

// ===================== OVERRIDE MODAL =====================

async function openOverrideModal(businessId, businessName, currentBadgeKey) {
  const overlay = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  const badgeOpts = Object.entries(BADGE_STYLES).map(([k, v]) =>
    '<option value="' + k + '" ' + (k === currentBadgeKey ? 'selected' : '') + '>' + v.label + '</option>'
  ).join('');
  content.innerHTML = `
    <h2>Override Badge for <br><span style="font-size:14px;color:var(--accent);">${esc(businessName)}</span></h2>
    <p style="font-size:12px;color:var(--text-muted);margin-bottom:12px;">Manually set the halal compliance badge for this business.</p>
    <label>Badge Level</label>
    <select id="ov-badge">${badgeOpts}</select>
    <div class="modal-actions">
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn btn-danger" onclick="clearOverride('${businessId}')">Clear Override</button>
      <button class="btn btn-primary" onclick="saveOverride('${businessId}','${esc(businessName)}')">Save Override</button>
    </div>
  `;
  overlay.classList.add('open');
}

async function saveOverride(businessId, businessName) {
  const badgeKey = document.getElementById('ov-badge').value;
  const bs = getBadgeStyle(badgeKey);
  try {
    const r = await secureFetch(API + 'compliance.php?action=admin-override', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        business_id: businessId,
        badge_key: badgeKey,
        badge_label: bs.label,
        badge_color: badgeKey,
      })
    });
    const d = await r.json();
    if (d.success) {
      closeModal();
      loadComplianceScores();
    } else { alert(d.error || 'Override failed'); }
  } catch (e) { alert('Connection error: ' + (e.message || e)); }
}

async function clearOverride(businessId) {
  if (!confirm('Clear the override and revert to calculated badge?')) return;
  try {
    const r = await secureFetch(API + 'compliance.php?action=clear-override', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ business_id: businessId })
    });
    const d = await r.json();
    if (d.success) {
      closeModal();
      loadComplianceScores();
    } else { alert(d.error || 'Failed to clear'); }
  } catch (e) { alert('Connection error: ' + (e.message || e)); }
}

// ===================== AUDIT LOG =====================

var auditEntries = [];

async function loadComplianceAudit() {
  try {
    const r = await fetch(API + 'compliance.php?action=audit');
    auditEntries = await r.json();
  } catch { auditEntries = []; }
  renderComplianceAudit();
}

function renderComplianceAudit() {
  const tbody = document.getElementById('compliance-audit-body');
  const empty = document.getElementById('compliance-audit-empty');
  const catFilter = document.getElementById('audit-cat-filter');
  const statusFilter = document.getElementById('audit-status-filter');
  const searchInput = document.getElementById('audit-search');
  if (!tbody) return;

  let entries = auditEntries;

  // Category filter
  const cat = catFilter ? catFilter.value : 'all';
  if (cat !== 'all') {
    entries = entries.filter(function(e) { return e.action === cat; });
  }

  // Status filter
  const st = statusFilter ? statusFilter.value : 'all';
  if (st !== 'all') {
    entries = entries.filter(function(e) { return (e.status || '').toLowerCase() === st; });
  }

  // Text search
  const q = searchInput ? searchInput.value.toLowerCase().trim() : '';
  if (q) {
    entries = entries.filter(function(e) {
      return (e.action || '').toLowerCase().indexOf(q) !== -1
        || (e.business_name || e.business_id || '').toLowerCase().indexOf(q) !== -1
        || (e.user_name || e.user_id || '').toLowerCase().indexOf(q) !== -1
        || (e.reason || '').toLowerCase().indexOf(q) !== -1;
    });
  }

  if (!entries || entries.length === 0) { tbody.innerHTML = ''; empty.style.display = 'block'; return; }
  empty.style.display = 'none';
  tbody.innerHTML = entries.slice(0, 100).map(function(e) {
    let detail = e.action === 'answers_updated'
      ? 'Updated ' + e.new_count + ' answers (was ' + e.previous_count + ')'
      : e.action === 'review_requested'
        ? 'Review requested: ' + esc(e.reason || 'No reason given')
        : e.action === 'badge_overridden'
          ? 'Badge set to ' + esc(e.badge_label || e.badge_key || '')
          : e.action;
    return '<tr>'
      + '<td style="font-size:11px;white-space:nowrap;">' + (e.created_at ? e.created_at.replace('T', ' ').substring(0, 19) : '') + '</td>'
      + '<td>' + esc(e.business_name || e.business_id || '') + '</td>'
      + '<td>' + esc(e.user_name || e.user_id || '') + '</td>'
      + '<td><span class="status-badge status-' + (e.action === 'answers_updated' ? 'approved' : e.action === 'review_requested' ? 'rejected' : '') + '">' + esc(e.action.replace(/_/g, ' ')) + '</span></td>'
      + '<td style="font-size:11px;color:var(--text-muted);">' + detail + '</td>'
      + '</tr>';
  }).join('');
}

async function clearAuditLog() {
  if (!confirm('Are you sure you want to clear the entire audit log?')) return;
  try {
    await secureFetch(API + 'compliance.php?action=audit-clear', { method: 'POST' });
    auditEntries = [];
    renderComplianceAudit();
  } catch (e) { alert('Error: ' + (e.message || e)); }
}

// ===================== INIT =====================
// Audit log loaded via admin-core.js switchTab
