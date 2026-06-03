'use strict';

// === User Compliance Profile Banner ===
async function checkUserComplianceStatus() {
  try {
    const [qR, bR] = await Promise.all([
      fetch(API + 'compliance.php?action=questions'),
      fetch(API + 'user-businesses.php')
    ]);
    const questions = await qR.json();
    const businesses = await bR.json();
    const banner = $('compliance-banner');
    if (!banner) return;
    const activeQ = Array.isArray(questions) ? questions.filter(q => q.is_active !== false) : [];
    if (activeQ.length === 0) { banner.style.display = 'none'; return; }
    const myBiz = Array.isArray(businesses) && businesses.length > 0 ? businesses[0] : null;
    if (!myBiz) { banner.style.display = 'none'; return; }
    const aR = await fetch(API + 'compliance.php?action=answers&business_id=' + myBiz.id);
    const existing = await aR.json();
    const answerMap = Array.isArray(existing) ? existing.reduce(function(m, a) { m[a.question_id] = a; return m; }, {}) : {};
    const answeredCount = activeQ.filter(function(q) { return answerMap[q.id]; }).length;
    const completed = answeredCount >= activeQ.length;
    var score;
    try {
      var sR = await fetch(API + 'compliance.php?action=score&business_id=' + myBiz.id);
      score = await sR.json();
    } catch {}
    if (completed) {
      var badgeHtml = '';
      if (score && score.halal_badge) {
        badgeHtml = '<span class="hc-badge hc-badge-' + score.halal_badge.key + '">' + esc(score.halal_badge.label) + '</span>';
      }
      banner.style.display = 'block';
      banner.innerHTML = '<div style="display:flex;align-items:center;gap:10px;background:linear-gradient(135deg,#059669,#10b981);color:#fff;border-radius:8px;padding:10px 14px;">'
        + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:20px;height:20px;flex-shrink:0;"><polyline points="20 6 9 17 4 12"/></svg>'
        + '<div style="flex:1;"><div style="font-weight:600;font-size:13px;">Compliance Completed</div><div style="font-size:11px;opacity:0.9;">Your halal compliance score: ' + (score ? score.total_score.toFixed(1) + '/5.0 ' : '') + badgeHtml + '</div></div>'
        + '<button class="btn" style="background:rgba(255,255,255,0.2);color:#fff;font-weight:600;font-size:11px;padding:5px 12px;border:1px solid rgba(255,255,255,0.3);border-radius:6px;cursor:pointer;flex-shrink:0;" onclick="switchTab(\'my-compliance\')">Edit</button>'
        + '</div>';
    } else {
      banner.style.display = 'block';
      banner.innerHTML = '<div style="display:flex;align-items:center;gap:10px;background:linear-gradient(135deg,#dc2626,#ef4444);color:#fff;border-radius:8px;padding:10px 14px;">'
        + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:20px;height:20px;flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
        + '<div style="flex:1;"><div style="font-weight:600;font-size:13px;">Complete Your Compliance</div><div style="font-size:11px;opacity:0.9;">Answer ' + (activeQ.length - answeredCount) + ' remaining questions to earn your halal compliance badge.</div></div>'
        + '<button class="btn" style="background:rgba(255,255,255,0.2);color:#fff;font-weight:600;font-size:11px;padding:5px 12px;border:1px solid rgba(255,255,255,0.3);border-radius:6px;cursor:pointer;flex-shrink:0;" onclick="switchTab(\'my-compliance\')">Get Started</button>'
        + '</div>';
    }
  } catch {
    var banner = $('compliance-banner');
    if (banner) banner.style.display = 'none';
  }
}

// ===================== LIVE SCORE CALCULATION =====================

function calcLiveScore() {
  var questions = document.querySelectorAll('.compliance-q-item');
  var answered = 0;
  var correctCount = 0;
  questions.forEach(function(q) {
    var checked = q.querySelector('input[type="radio"]:checked');
    if (checked) {
      answered++;
      var positiveAnswer = q.getAttribute('data-positive') || 'yes';
      if (checked.value === positiveAnswer) correctCount++;
    }
  });
  return { answered: answered, total: questions.length, correctCount: correctCount, score: correctCount * 0.5 };
}

function updateLivePreview() {
  var result = calcLiveScore();
  var total = result.total;

  // Update progress
  var progressEl = document.getElementById('hc-progress-text');
  if (progressEl) progressEl.textContent = result.answered + '/' + total + ' answered';

  // Update score
  var scoreEl = document.getElementById('hc-score-value');
  if (scoreEl) scoreEl.textContent = result.score.toFixed(1) + ' / 5.0';

  // Update meter bar
  var fillEl = document.getElementById('hc-meter-fill');
  if (fillEl) {
    var pct = total > 0 ? (result.score / 5.0) * 100 : 0;
    fillEl.style.width = Math.min(pct, 100) + '%';
    var badgeInfo = getBadgeInfo(result.score);
    fillEl.style.background = badgeInfo.color;
  }

  // Update badge preview
  var badgeInfo = getBadgeInfo(result.score);
  var badgeEl = document.getElementById('hc-current-badge');
  var descEl = document.getElementById('hc-current-desc');
  if (badgeEl) {
    badgeEl.textContent = badgeInfo.label;
    badgeEl.style.color = badgeInfo.color;
  }
  if (descEl) {
    var desc = result.correctCount + '/' + total + ' correct answers = ' + result.score.toFixed(1) + ' / 5.0';
    descEl.textContent = desc;
  }

  // Show/hide review request section
  var reviewSection = document.getElementById('hc-review-section');
  if (reviewSection) {
    if (result.score <= 3.0 && result.answered === total) {
      reviewSection.classList.add('visible');
    } else {
      reviewSection.classList.remove('visible');
    }
  }
}

function getBadgeInfo(score) {
  if (score >= 5.0) return { label: 'Fully Halal Certified', key: 'fully_halal', color: '#4ade80' };
  if (score >= 3.5) return { label: 'Mostly Halal Compliant', key: 'mostly_halal', color: '#facc15' };
  if (score >= 1.0) return { label: 'Partial Compliance', key: 'partial', color: '#fb923c' };
  return { label: 'Non-Compliant', key: 'non_compliant', color: '#f87171' };
}

// ===================== MAIN COMPLIANCE FORM =====================

async function loadMyCompliance() {
  var container = $('compliance-questions-container');
  if (!container) return;
  container.innerHTML = '<p>Loading questions...</p>';

  try {
    var [qR, bR] = await Promise.all([
      fetch(API + 'compliance.php?action=questions'),
      fetch(API + 'user-businesses.php')
    ]);
    var questions = await qR.json();
    var businesses = await bR.json();
    var myBiz = Array.isArray(businesses) && businesses.length > 0 ? businesses[0] : null;

    if (!myBiz) {
      container.innerHTML = '<p class="empty-state">Please create your business profile first.</p>';
      return;
    }
    if (!Array.isArray(questions) || questions.length === 0) {
      container.innerHTML = '<p class="empty-state">No compliance questions available yet.</p>';
      return;
    }

    var activeQ = questions.filter(function(q) { return q.is_active !== false; });
    if (activeQ.length === 0) {
      container.innerHTML = '<p class="empty-state">No compliance questions available yet.</p>';
      return;
    }

    // Load existing answers
    var aR = await fetch(API + 'compliance.php?action=answers&business_id=' + myBiz.id);
    var existing = await aR.json();
    var answerMap = {};
    if (Array.isArray(existing)) existing.forEach(function(a) { answerMap[a.question_id] = a; });

    var html = '';

    // --- Live score meter ---
    html += '<div class="hc-meter-wrap">'
      + '<div class="hc-meter-header">'
        + '<span class="hc-progress" id="hc-progress-text">0/' + activeQ.length + ' answered</span>'
        + '<span class="hc-score" id="hc-score-value">0.0 / 5.0</span>'
      + '</div>'
      + '<div class="hc-meter-bar"><div class="hc-meter-fill" id="hc-meter-fill" style="width:0%;background:#f87171;"></div></div>'
      + '<div class="hc-meter-labels"><span>0</span><span>1.0</span><span>2.0</span><span>3.0</span><span>4.0</span><span>5.0</span></div>'
      + '</div>';

    // --- Live badge preview ---
    html += '<div class="hc-badge-preview">'
      + '<div class="hc-current-badge" id="hc-current-badge" style="color:#f87171;">Non-Compliant</div>'
      + '<div class="hc-current-desc" id="hc-current-desc">0/10 correct answers = 0.0 / 5.0</div>'
      + '</div>';

    // --- Form ---
    html += '<form id="compliance-form">';

    activeQ.forEach(function(q, i) {
      var val = answerMap[q.id] || {};
      var ans = val.answer || '';
      var expl = val.explanation || '';
      var positive = q.positive_answer || 'yes';
      html += '<div class="compliance-q-item" data-positive="' + positive + '" data-qid="' + q.id + '">'
        + '<div class="compliance-q-text">' + (i + 1) + '. ' + esc(q.question_text)
        + (q.is_required ? ' <span style="color:var(--accent);font-size:11px;">*</span>' : '')
        + '</div>'
        + (q.description ? '<div class="compliance-q-desc">' + esc(q.description) + '</div>' : '')
        + '<div class="compliance-q-options">'
        + '<label class="compliance-q-label"><input type="radio" name="cq-' + q.id + '" value="yes" ' + (ans === 'yes' ? 'checked' : '') + ' onchange="updateLivePreview()"> ' + (window.LANG === 'de' ? 'Ja' : 'Yes') + '</label>'
        + '<label class="compliance-q-label"><input type="radio" name="cq-' + q.id + '" value="no" ' + (ans === 'no' ? 'checked' : '') + ' onchange="updateLivePreview()"> ' + (window.LANG === 'de' ? 'Nein' : 'No') + '</label>'
        + '</div>'
        + '<div class="compliance-q-explanation">'
        + '<input type="text" name="explain-' + q.id + '" value="' + esc(expl) + '" placeholder="Explain your answer (optional)" />'
        + '</div>'
        + '</div>';
    });

    html += '<div class="compliance-actions">'
      + '<button type="submit" class="btn btn-primary">' + (window.LANG === 'de' ? 'Speichern' : 'Save Answers') + '</button>'
      + ' <span id="compliance-save-msg" style="font-size:13px;"></span>'
      + '</div>'
      + '</form>';

    // --- Review request section ---
    html += '<div class="hc-review-section" id="hc-review-section">'
      + '<div style="font-size:12px;font-weight:600;color:#f87171;">Your score is 3.0 or below. Request a manual review?</div>'
      + '<textarea id="hc-review-reason" placeholder="Explain why you believe your score should be reviewed..." rows="2"></textarea>'
      + '<div style="margin-top:8px;"><button class="btn" onclick="requestManualReview(\'' + myBiz.id + '\')" style="border-color:#f87171;color:#f87171;">Request Manual Review</button>'
      + ' <span id="hc-review-msg" style="font-size:11px;"></span></div>'
      + '</div>';

    container.innerHTML = html;

    // Update live preview with existing answers
    updateLivePreview();

    // Submit handler
    $('compliance-form').addEventListener('submit', async function(e) {
      e.preventDefault();
      var msg = $('compliance-save-msg');
      msg.textContent = 'Saving...';
      msg.style.color = 'var(--text-muted)';
      var qItems = document.querySelectorAll('.compliance-q-item');
      var answerArr = [];
      var allAnswered = true;
      qItems.forEach(function(item) {
        var qId = item.getAttribute('data-qid');
        var checked = item.querySelector('input[type="radio"]:checked');
        var explanation = item.querySelector('input[name="explain-' + qId + '"]');
        if (checked) {
          answerArr.push({ question_id: qId, answer: checked.value, explanation: explanation ? explanation.value : '' });
        } else {
          // Check if required
          var isRequired = item.querySelector('.compliance-q-text span');
          if (isRequired) allAnswered = false;
        }
      });
      if (!allAnswered) {
        msg.textContent = 'Please answer all required questions.';
        msg.style.color = 'var(--red)';
        return;
      }
      try {
        var r = await fetch(API + 'compliance.php?action=answers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ business_id: myBiz.id, answers: answerArr })
        });
        var d = await r.json();
        if (d.success) {
          msg.textContent = 'Compliance answers saved! Score: ' + (d.score ? d.score.total_score.toFixed(1) + '/5.0' : '');
          msg.style.color = 'var(--green)';
          checkUserComplianceStatus();
          loadMyCompliance();
        } else {
          msg.textContent = d.error || 'Save failed';
          msg.style.color = 'var(--red)';
        }
      } catch {
        msg.textContent = 'Connection error';
        msg.style.color = 'var(--red)';
      }
    });
  } catch {
    container.innerHTML = '<p>Error loading compliance data.</p>';
  }
}

// ===================== REQUEST MANUAL REVIEW =====================

async function requestManualReview(businessId) {
  var reason = document.getElementById('hc-review-reason');
  var msg = document.getElementById('hc-review-msg');
  if (!reason || !msg) return;
  if (!reason.value.trim()) {
    msg.textContent = 'Please provide a reason for the review.';
    msg.style.color = 'var(--red)';
    return;
  }
  msg.textContent = 'Submitting...';
  msg.style.color = 'var(--text-muted)';
  try {
    var r = await fetch(API + 'compliance.php?action=request-review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ business_id: businessId, reason: reason.value.trim() })
    });
    var d = await r.json();
    if (d.success) {
      msg.textContent = d.message || 'Review requested!';
      msg.style.color = 'var(--green)';
      reason.value = '';
    } else {
      msg.textContent = d.error || 'Failed to submit.';
      msg.style.color = 'var(--red)';
    }
  } catch {
    msg.textContent = 'Connection error.';
    msg.style.color = 'var(--red)';
  }
}
