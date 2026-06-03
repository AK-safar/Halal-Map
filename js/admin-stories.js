'use strict';

// ====== Admin Stories ======
function timeAgo(dateStr) {
  if (!dateStr) return '';
  var s = dateStr;
  if (s.indexOf('Z') === -1 && s.indexOf('+') === -1) s = s.replace(' ', 'T') + 'Z';
  const diff = (Date.now() - new Date(s).getTime()) / 1000;
  if (diff < 60) return Math.floor(diff) + 's ago';
  if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
  if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
  return Math.floor(diff / 86400) + 'd ago';
}

function remainingSeconds(expiresAt) {
  if (!expiresAt) return 86400;
  var s = expiresAt;
  if (s.indexOf('Z') === -1 && s.indexOf('+') === -1) s = s.replace(' ', 'T') + 'Z';
  return Math.max(0, Math.floor((new Date(s).getTime() - Date.now()) / 1000));
}

let allStories = [];

function renderStoryRows(stories) {
  return stories.map(s => {
    const urls = Array.isArray(s.media_urls) ? s.media_urls : [];
    const typeLabel = s.type === 'event' ? 'Event' : 'Business';
    const targetName = s.event_title || s.business_name || s.business_id || '';
    const mediaPreview = s.story_type === 'video'
      ? '<video src="' + esc(urls[0] || '') + '" style="width:40px;height:50px;border-radius:4px;object-fit:cover;" muted></video>'
      : urls.slice(0, 3).map(u => '<img src="' + esc(u) + '" style="width:40px;height:40px;border-radius:4px;object-fit:cover;" />').join('');
    return '<tr>'
      + '<td><span class="story-target-badge story-target-badge--' + s.type + '">' + typeLabel + '</span> ' + esc(targetName) + '</td>'
      + '<td>' + (s.story_type === 'video' ? 'Video' : urls.length + ' photo' + (urls.length !== 1 ? 's' : '')) + '</td>'
      + '<td style="display:flex;gap:4px;">' + mediaPreview + '</td>'
      + '<td>' + timeAgo(s.created_at) + '</td>'
      + '<td>' + formatRemaining(remainingSeconds(s.expires_at)) + '</td>'
      + '<td><button class="btn btn-sm" style="color:var(--red);border-color:rgba(239,68,68,0.3);" onclick="adminDeleteStory(\'' + esc(s.id) + '\')">Delete</button></td>'
      + '</tr>';
  }).join('');
}

async function loadAdminStories() {
  try {
    const r = await fetch('api/stories.php?all=1');
    const data = await r.json();
    allStories = Array.isArray(data) ? data : [];
    resetFilters();
    applyStoryFilters();
  } catch (e) { console.warn('loadAdminStories error:', e); }
}

function resetFilters() {
  var typeSelect = document.getElementById('stories-type-filter');
  if (typeSelect) typeSelect.value = 'all';
  var searchInput = document.getElementById('stories-search-input');
  if (searchInput) searchInput.value = '';
  var dateSort = document.getElementById('stories-date-sort');
  if (dateSort) dateSort.value = 'latest';
}

function filterStories(type) {
  applyStoryFilters();
}

function applyStoryFilters() {
  var typeFilter = 'all';
  var typeSelect = document.getElementById('stories-type-filter');
  if (typeSelect) typeFilter = typeSelect.value;

  var searchTerm = '';
  var searchInput = document.getElementById('stories-search-input');
  if (searchInput) searchTerm = searchInput.value.toLowerCase().trim();

  var dateSort = 'latest';
  var dateSelect = document.getElementById('stories-date-sort');
  if (dateSelect) dateSort = dateSelect.value;

  var filtered = allStories.slice();

  if (typeFilter !== 'all') {
    filtered = filtered.filter(function(s) { return s.type === typeFilter; });
  }

  if (searchTerm) {
    filtered = filtered.filter(function(s) {
      var name = (s.event_title || s.business_name || s.business_id || '').toLowerCase();
      return name.indexOf(searchTerm) !== -1;
    });
  }

  if (dateSort === 'oldest') {
    filtered.sort(function(a, b) { return new Date(a.created_at) - new Date(b.created_at); });
  } else {
    filtered.sort(function(a, b) { return new Date(b.created_at) - new Date(a.created_at); });
  }

  renderFilteredStories(filtered);
}

function renderFilteredStories(stories) {
  var tbody = document.getElementById('admin-stories-body');
  if (!tbody) return;
  tbody.innerHTML = stories.length > 0 ? renderStoryRows(stories) : '';
}

async function populateStoryBizSelect() {
  const sel = document.getElementById('admin-story-business');
  if (!sel) return;
  try {
    const r = await fetch('api/businesses.php');
    const biz = await r.json();
    if (!Array.isArray(biz)) return;
    sel.innerHTML = '<option value="">-- Select --</option>'
      + biz.filter(b => b.approval_status === 'approved' || !b.approval_status)
        .map(b => '<option value="' + esc(b.id) + '">' + esc(b.name || b.id) + '</option>').join('');
  } catch {}
}

async function populateStoryEventSelect() {
  const sel = document.getElementById('admin-story-event');
  if (!sel) return;
  try {
    const r = await fetch('api/events.php');
    const events = await r.json();
    if (!Array.isArray(events)) return;
    sel.innerHTML = '<option value="">-- Select --</option>'
      + events.map(e => '<option value="' + esc(e.id) + '">' + esc(e.title || e.id) + '</option>').join('');
  } catch {}
}

function updateStoryTarget() {
  const target = document.querySelector('input[name="admin-story-target"]:checked').value;
  document.querySelectorAll('.story-target-option').forEach(el => {
    el.classList.toggle('active', el.dataset.target === target);
  });
  const bizField = document.getElementById('admin-story-target-business');
  const evtField = document.getElementById('admin-story-target-event');
  const bizSel = document.getElementById('admin-story-business');
  const evtSel = document.getElementById('admin-story-event');
  if (target === 'business') {
    bizField.style.display = '';
    evtField.style.display = 'none';
    bizSel.required = true;
    evtSel.required = false;
  } else {
    bizField.style.display = 'none';
    evtField.style.display = '';
    bizSel.required = false;
    evtSel.required = true;
  }
}

function toggleAdminStoryType() {
  const isPhotos = document.querySelector('input[name="admin-story-type"]:checked').value === 'photos';
  document.querySelectorAll('.story-type-pill').forEach(el => {
    el.classList.toggle('active', el.querySelector('[name="admin-story-type"]')?.value === (isPhotos ? 'photos' : 'video'));
  });
  document.getElementById('admin-story-photos-field').style.display = isPhotos ? 'block' : 'none';
  document.getElementById('admin-story-video-field').style.display = isPhotos ? 'none' : 'block';
}

function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1073741824) return (bytes / 1048576).toFixed(1) + ' MB';
  return (bytes / 1073741824).toFixed(2) + ' GB';
}

document.getElementById('admin-story-video')?.addEventListener('change', function() {
  const list = document.getElementById('admin-video-trim-list');
  list.innerHTML = '';
  for (let i = 0; i < Math.min(this.files.length, 5); i++) {
    const file = this.files[i];
    const div = document.createElement('div');
    div.style.cssText = 'padding:12px;border:1px solid var(--border);border-radius:8px;background:var(--surface);';
    div.innerHTML = '<div style="font-size:13px;font-weight:600;margin-bottom:4px;">Video ' + (i + 1) + ': ' + esc(file.name) + ' <span style="font-weight:400;color:var(--text-muted);font-size:12px;">(' + formatFileSize(file.size) + ')</span></div>'
      + '<div id="av-dur-' + i + '" style="font-size:11px;color:var(--text-muted);margin-bottom:8px;">Loading preview...</div>'
      + '<div class="av-track-' + i + '" style="position:relative;height:70px;border-radius:8px;background:#0d0d1a;border:1px solid rgba(255,255,255,0.1);cursor:pointer;user-select:none;touch-action:none;overflow:hidden;">'
        + '<div class="av-loadbar-' + i + '" style="position:absolute;bottom:0;left:0;height:3px;background:linear-gradient(90deg,#007aff,#00d4ff);border-radius:2px;width:0%;z-index:4;transition:width 0.3s;"></div>'
        + '<canvas class="av-canvas-' + i + '" style="width:100%;height:100%;display:block;position:absolute;top:0;left:0;z-index:0;"></canvas>'
        + '<div class="av-range-' + i + '" style="position:absolute;top:0;bottom:0;left:0;right:0;background:rgba(0,122,255,0.25);border-radius:8px;pointer-events:none;z-index:1;"></div>'
        + '<div class="av-hl-start av-hl-' + i + '" style="position:absolute;top:0;bottom:0;width:4px;margin-left:-2px;left:0%;z-index:3;cursor:ew-resize;">'
          + '<div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:22px;height:22px;border-radius:50%;background:#007aff;box-shadow:0 1px 4px rgba(0,0,0,0.5);"></div>'
        + '</div>'
        + '<div class="av-hr-end av-hr-' + i + '" style="position:absolute;top:0;bottom:0;width:4px;margin-right:-2px;right:0%;z-index:3;cursor:ew-resize;">'
          + '<div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:22px;height:22px;border-radius:50%;background:#007aff;box-shadow:0 1px 4px rgba(0,0,0,0.5);"></div>'
        + '</div>'
      + '</div>'
      + '<div style="display:flex;justify-content:space-between;font-size:12px;margin-top:5px;color:var(--text);">'
        + '<span class="av-t-start-' + i + '">0.0s</span>'
        + '<span style="color:var(--text-muted);font-size:11px;">&#9664; drag handles &#9654;</span>'
        + '<span class="av-t-end-' + i + '">0.0s</span>'
      + '</div>'
      + '<input type="hidden" id="av-start-' + i + '" value="0">'
      + '<input type="hidden" id="av-end-' + i + '" value="">';
    list.appendChild(div);

    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.src = url;

    video.onloadedmetadata = function() {
      const dur = video.duration;
      const durEl = document.getElementById('av-dur-' + i);
      if (durEl) durEl.textContent = 'Duration: ' + dur.toFixed(1) + 's (trim max 30s)';

      const canvas = div.querySelector('.av-canvas-' + i);
      const track = div.querySelector('.av-track-' + i);
      const hEnd = div.querySelector('.av-hr-' + i);
      const hStart = div.querySelector('.av-hl-' + i);
      const range = div.querySelector('.av-range-' + i);
      const tStart = div.querySelector('.av-t-start-' + i);
      const tEnd = div.querySelector('.av-t-end-' + i);
      const inEnd = document.getElementById('av-end-' + i);

      function sampleFrames() {
        const cw = track.offsetWidth;
        const ch = track.offsetHeight;
        if (cw === 0) { setTimeout(sampleFrames, 50); return; }
        canvas.width = cw * 2;
        canvas.height = ch * 2;
        const ctx = canvas.getContext('2d');
        ctx.scale(2, 2);
        ctx.fillStyle = '#0d0d1a';
        ctx.fillRect(0, 0, cw, ch);

        const numFrames = 12;
        const frameW = cw / numFrames;
        const loadBar = div.querySelector('.av-loadbar-' + i);
        let frameIdx = 0;

        function onSeeked() {
          ctx.drawImage(video, frameIdx * frameW, 0, frameW, ch);
          frameIdx++;
          if (loadBar) loadBar.style.width = Math.round((frameIdx / numFrames) * 100) + '%';
          if (frameIdx >= numFrames) {
            video.removeEventListener('seeked', onSeeked);
            if (loadBar) loadBar.style.display = 'none';
            finishSetup();
          } else {
            video.currentTime = (frameIdx / numFrames) * dur;
          }
        }
        video.addEventListener('seeked', onSeeked);
        video.currentTime = 0;
      }

      function finishSetup() {
        const maxDur = Math.min(30, dur);
        const endPct = ((dur - maxDur) / dur) * 100;
        if (endPct > 0) hEnd.style.right = endPct + '%';
        tEnd.textContent = maxDur.toFixed(1) + 's';
        if (inEnd) inEnd.value = maxDur.toFixed(1);

        let dragging = null;
        function getPct(clientX) {
          const rect = track.getBoundingClientRect();
          return Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
        }
        function updateRange() {
          const sl = parseFloat(hStart.style.left) || 0;
          const sr = parseFloat(hEnd.style.right) || 0;
          range.style.left = sl + '%';
          range.style.right = sr + '%';
          const startTime = (sl / 100) * dur;
          const endTime = dur - (sr / 100) * dur;
          tStart.textContent = startTime.toFixed(1) + 's';
          tEnd.textContent = endTime.toFixed(1) + 's';
          document.getElementById('av-start-' + i).value = startTime.toFixed(1);
          document.getElementById('av-end-' + i).value = endTime.toFixed(1);
        }
        function onDown(e) {
          e.preventDefault();
          const el = e.target.closest('[class^="av-hl-"], [class^="av-hr-"]');
          if (!el) return;
          dragging = el.classList.contains('av-hl-' + i) ? 'start' : 'end';
          document.addEventListener('mousemove', onMove);
          document.addEventListener('mouseup', onUp);
          document.addEventListener('touchmove', onMove, { passive: false });
          document.addEventListener('touchend', onUp);
        }
        function onMove(e) {
          e.preventDefault();
          const t = e.touches ? e.touches[0] : e;
          const pct = getPct(t.clientX);
          if (dragging === 'start') {
            const endLeft = 100 - (parseFloat(hEnd.style.right) || 0);
            hStart.style.left = Math.min(pct, Math.max(0, endLeft - 2)) + '%';
          } else {
            const startLeft = parseFloat(hStart.style.left) || 0;
            hEnd.style.right = Math.max(0, 100 - Math.max(pct, startLeft + 2)) + '%';
          }
          updateRange();
        }
        function onUp() {
          dragging = null;
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          document.removeEventListener('touchmove', onMove);
          document.removeEventListener('touchend', onUp);
        }
        hStart.addEventListener('mousedown', onDown);
        hEnd.addEventListener('mousedown', onDown);
        hStart.addEventListener('touchstart', onDown, { passive: false });
        hEnd.addEventListener('touchstart', onDown, { passive: false });

        URL.revokeObjectURL(url);
      }

      sampleFrames();
    };
  }
});

/**
 * Trim a video file client-side to the selected segment using MediaRecorder.
 * Only processes files over 50MB — smaller files return as-is.
 * Falls back to original file if the API is unavailable.
 */
async function trimVideoClientSide(file, index) {
  if (file.size <= 1 * 1024 * 1024) return file;
  if (typeof MediaRecorder === 'undefined' || typeof HTMLVideoElement.prototype.captureStream === 'undefined') {
    return file;
  }

  var startEl = document.getElementById('av-start-' + index);
  var endEl = document.getElementById('av-end-' + index);
  var startTime = parseFloat(startEl ? startEl.value : '0');
  var endTime = parseFloat(endEl ? endEl.value : '30');
  var segmentDuration = Math.max(0.1, endTime - startTime);

  return new Promise(function(resolve) {
    var video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = URL.createObjectURL(file);

    var timeout = setTimeout(function() { resolve(file); }, 30000);

    video.onloadedmetadata = function() {
      var totalDuration = video.duration || 30;
      if (startTime <= 0 && endTime >= totalDuration) {
        URL.revokeObjectURL(video.src);
        clearTimeout(timeout);
        resolve(file);
        return;
      }

      video.currentTime = startTime;
      video.onseeked = function() {
        video.play().then(function() {
          try {
            var stream = video.captureStream();
            var mime = 'video/webm;codecs=vp8,opus';
            if (!MediaRecorder.isTypeSupported(mime)) {
              mime = 'video/webm';
            }
            var recorder = new MediaRecorder(stream, { mimeType: mime });
            var chunks = [];

            recorder.ondataavailable = function(e) {
              if (e.data && e.data.size > 0) chunks.push(e.data);
            };

            recorder.onstop = function() {
              URL.revokeObjectURL(video.src);
              video.pause();
              video.removeAttribute('src');
              clearTimeout(timeout);
              var blob = new Blob(chunks, { type: mime });
              if (blob.size > 100 * 1024 && blob.size < file.size) {
                resolve(blob);
              } else {
                resolve(file);
              }
            };

            recorder.onerror = function() {
              video.pause();
              URL.revokeObjectURL(video.src);
              video.removeAttribute('src');
              clearTimeout(timeout);
              resolve(file);
            };

            recorder.start();
            setTimeout(function() { recorder.stop(); }, Math.min(segmentDuration * 1000 + 500, 30000));
          } catch (e) {
            video.pause();
            URL.revokeObjectURL(video.src);
            video.removeAttribute('src');
            clearTimeout(timeout);
            resolve(file);
          }
        }).catch(function() {
          resolve(file);
        });
      };
    };

    video.onerror = function() { clearTimeout(timeout); resolve(file); };
  });
}

async function handleAdminStorySubmit(e) {
  e.preventDefault();
  const submitBtn = document.getElementById('admin-story-submit');
  const progressEl = document.getElementById('admin-story-processing');
  const progressBar = document.getElementById('admin-story-progress-bar');
  const progressText = document.getElementById('admin-story-progress-text');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Posting...';
  progressEl.style.display = 'block';
  progressBar.style.width = '30%';
  progressText.textContent = 'Preparing upload...';

  const cancelBtn = document.getElementById('admin-story-cancel-btn');
  const controller = new AbortController();
  let cancelled = false;
  cancelBtn.style.display = '';
  cancelBtn.onclick = function () {
    cancelled = true;
    controller.abort();
    cancelBtn.style.display = 'none';
    progressText.textContent = 'Cancelling...';
  };

  const errEl = document.getElementById('admin-story-error');
  const successEl = document.getElementById('admin-story-success');
  errEl.style.display = 'none';
  successEl.style.display = 'none';

  const targetType = document.querySelector('input[name="admin-story-target"]:checked').value;
  const storyType = document.querySelector('input[name="admin-story-type"]:checked').value;
  const businessId = document.getElementById('admin-story-business').value;
  const eventId = document.getElementById('admin-story-event').value;

  function cancelCleanup() {
    progressEl.style.display = 'none';
    cancelBtn.style.display = 'none';
    cancelBtn.onclick = null;
    submitBtn.disabled = false;
    submitBtn.textContent = 'Post Story';
  }

  if (targetType === 'business' && !businessId) {
    errEl.textContent = 'Please select a business.';
    errEl.style.display = 'block';
    cancelCleanup();
    return;
  }
  if (targetType === 'event' && !eventId) {
    errEl.textContent = 'Please select an event.';
    errEl.style.display = 'block';
    cancelCleanup();
    return;
  }

  const formData = new FormData();
  if (targetType === 'business') {
    formData.append('business_id', businessId);
    formData.append('type', 'business');
  } else {
    formData.append('event_id', eventId);
    formData.append('type', 'event');
  }
  formData.append('story_type', storyType);

  if (storyType === 'photos') {
    const fileInput = document.getElementById('admin-story-photos');
    if (!fileInput.files || fileInput.files.length === 0) {
      errEl.textContent = 'Please select at least one photo.';
      errEl.style.display = 'block';
      cancelCleanup();
      return;
    }
    for (const file of fileInput.files) {
      formData.append('media[]', file);
    }
    progressBar.style.width = '50%';
    progressText.textContent = 'Uploading photos...';
  } else {
    const fileInput = document.getElementById('admin-story-video');
    if (!fileInput.files || fileInput.files.length === 0) {
      errEl.textContent = 'Please select at least one video.';
      errEl.style.display = 'block';
      cancelCleanup();
      return;
    }
    var videoCount = fileInput.files.length;
    var processedVideos = [];
    for (let i = 0; i < videoCount; i++) {
      progressText.textContent = 'Processing video ' + (i + 1) + ' of ' + videoCount + '...';
      progressBar.style.width = Math.round(30 + (i / videoCount) * 20) + '%';
      var blob = await trimVideoClientSide(fileInput.files[i], i);
      processedVideos.push(blob);
      var startEl = document.getElementById('av-start-' + i);
      var endEl = document.getElementById('av-end-' + i);
      formData.append('start_time[]', startEl ? startEl.value : '0');
      formData.append('end_time[]', endEl ? endEl.value : '');
    }
    for (var vi = 0; vi < processedVideos.length; vi++) {
      var fname = 'video_' + vi + '.webm';
      formData.append('media[]', processedVideos[vi], fname);
    }
    progressBar.style.width = '50%';
    progressText.textContent = 'Uploading ' + videoCount + ' optimized video(s)...';
  }

  try {
    progressBar.style.width = '75%';
    progressText.textContent = 'Posting story...';
    const r = await secureFetch('api/stories.php', {
      method: 'POST', body: formData,
      signal: controller.signal
    });
    const d = await r.json();
    if (d.success) {
      progressBar.style.width = '100%';
      setTimeout(function() { progressEl.style.display = 'none'; }, 600);
      successEl.textContent = 'Story posted successfully!';
      successEl.style.display = 'block';
      document.getElementById('admin-story-photos').value = '';
      document.getElementById('admin-story-video').value = '';
      document.getElementById('admin-video-trim-list').innerHTML = '';
      // Reset upload areas
      ['admin-story-photos-area','admin-story-video-area'].forEach(function(id) {
        var area = document.getElementById(id);
        if (!area) return;
        area.classList.remove('has-file');
        var text = area.querySelector('.story-upload-text');
        if (text) text.textContent = id === 'admin-story-photos-area' ? 'Click to upload photos' : 'Click to upload videos';
        var icon = area.querySelector('.story-upload-icon');
        if (icon) icon.style.display = '';
      });
      loadAdminStories();
      resetFilters();
    } else {
      progressEl.style.display = 'none';
      errEl.textContent = d.error || 'Failed to post story.';
      errEl.style.display = 'block';
    }
  } catch (err) {
    progressEl.style.display = 'none';
    if (cancelled || err.name === 'AbortError') {
      errEl.textContent = 'Upload cancelled.';
    } else {
      errEl.textContent = 'Connection error: ' + (err.message || 'unknown');
    }
    errEl.style.display = 'block';
  }
  cancelBtn.onclick = null;
  cancelBtn.style.display = 'none';
  submitBtn.disabled = false;
  submitBtn.textContent = 'Post Story';
}

async function adminDeleteStory(storyId) {
  if (!confirm('Delete this story permanently?')) return;
  try {
    const r = await secureFetch('api/stories.php', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: storyId })
    });
    const d = await r.json();
    if (d.success) {
      loadAdminStories();
    } else {
      alert(d.error || 'Delete failed');
    }
  } catch (err) {
    alert('Error: ' + (err.message || 'unknown'));
  }
}

function formatRemaining(secs) {
  if (secs <= 0) return 'expired';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (h > 0) return h + 'h ' + m + 'm';
  return m + 'm';
}

// ====== Story Reports ======
const SR_REASONS = {
  inappropriate_content: 'Inappropriate Content', non_halal: 'Non-Halal Content',
  offensive_language: 'Offensive Language', hate_speech: 'Hate Speech',
  spam_scam: 'Spam or Scam', misleading: 'Misleading Information',
  copyright_violation: 'Copyright Violation', violence: 'Violence',
  illegal_activity: 'Illegal Activity', other: 'Other'
};
const SR_STATUS = {
  pending: 'Pending', reviewed: 'Reviewed', dismissed: 'Dismissed', story_removed: 'Story Removed'
};

let srLoading = false;
async function loadStoryReports() {
  if (srLoading) return;
  srLoading = true;
  try {
    const status = document.getElementById('sr-filter-status').value;
    const reason = document.getElementById('sr-filter-reason').value;
    const search = document.getElementById('sr-filter-search').value;
    let url = 'api/story-reports.php?';
    if (status) url += 'status=' + encodeURIComponent(status) + '&';
    if (reason) url += 'reason=' + encodeURIComponent(reason) + '&';
    if (search) url += 'search=' + encodeURIComponent(search) + '&';

    const r = await fetch(url);
    const reports = await r.json();
    if (!Array.isArray(reports)) { document.getElementById('sr-empty').style.display = 'block'; srLoading = false; return; }

    const tbody = document.getElementById('sr-table-body');
    const empty = document.getElementById('sr-empty');
    const countEl = document.getElementById('sr-count');
    if (countEl) countEl.textContent = reports.length > 0 ? '(' + reports.length + ') ' : '';

    if (reports.length === 0) {
      tbody.innerHTML = '';
      empty.style.display = 'block';
      srLoading = false;
      return;
    }
    empty.style.display = 'none';

    tbody.innerHTML = reports.map(r => {
      const reasonLabel = SR_REASONS[r.reason] || r.reason;
      const statusLabel = SR_STATUS[r.status] || r.status;
      const statusClass = r.status === 'pending' ? 'status-pending' : r.status === 'story_removed' ? 'status-removed' : r.status === 'dismissed' ? 'status-dismissed' : 'status-reviewed';
      const date = new Date(r.created_at).toLocaleDateString();
      const bizName = esc(r.business_name || 'Unknown');
      const reporter = esc(r.reported_by_name || 'Unknown');
      const comment = r.comment ? esc(r.comment) : '<span style="color:var(--text-muted);">—</span>';
      const safeId = r.id.replace(/'/g, "\\'");
      const noteBtnLabel = r.admin_notes ? 'Edit Note' : 'Notes';
      const actions = '<button class="btn btn-xs btn-success" onclick="moderateReport(\'' + safeId + '\',\'reviewed\')">Mark Reviewed</button>'
        + ' <button class="btn btn-xs btn-warning" onclick="moderateReport(\'' + safeId + '\',\'dismissed\')">Dismiss</button>'
        + ' <button class="btn btn-xs btn-danger" onclick="moderateReport(\'' + safeId + '\',\'story_removed\')">Remove Story</button>'
        + ' <button class="btn btn-xs" onclick="srAddNotes(\'' + safeId + '\')">' + noteBtnLabel + '</button>';
      return '<tr>'
        + '<td style="white-space:nowrap;font-size:12px;">' + date + '</td>'
        + '<td><strong>' + bizName + '</strong></td>'
        + '<td><span class="sr-reason-tag">' + reasonLabel + '</span></td>'
        + '<td>' + reporter + '</td>'
        + '<td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + comment + '</td>'
        + '<td><span class="sr-status ' + statusClass + '">' + statusLabel + '</span></td>'
        + '<td style="white-space:nowrap;">' + actions + '</td>'
        + '</tr>';
    }).join('');
  } catch (err) {
    document.getElementById('sr-empty').innerHTML = '<p>Error loading reports: ' + (err.message || 'unknown') + '</p>';
    document.getElementById('sr-empty').style.display = 'block';
  }
  srLoading = false;
}

async function moderateReport(reportId, newStatus) {
  let confirmMsg = '';
  if (newStatus === 'dismissed') confirmMsg = 'Dismiss this report?';
  else if (newStatus === 'story_removed') confirmMsg = 'Remove this story permanently? All media will be deleted and all related reports will be marked as resolved.';
  else confirmMsg = 'Mark this report as reviewed?';
  if (!confirm(confirmMsg)) return;

  // Prompt for admin notes so the business user gets an explanation
  let adminNotes = '';
  if (newStatus === 'story_removed' || newStatus === 'dismissed') {
    adminNotes = prompt('Add a note to explain this action to the business owner (optional):');
    if (adminNotes === null) return;
  }

  const body = { id: reportId, status: newStatus };
  const trimmedNotes = adminNotes.trim();
  if (trimmedNotes) body.admin_notes = trimmedNotes;

  try {
    const r = await secureFetch('api/story-reports.php', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const d = await r.json();
    if (d.success) {
      loadStoryReports();
      if (newStatus === 'story_removed') {
        loadAdminStories();
      }
    } else {
      alert(d.error || 'Action failed');
    }
  } catch (err) {
    alert('Error: ' + (err.message || 'unknown'));
  }
}

function srAddNotes(reportId) {
  const notes = prompt('Enter admin notes for this report:');
  if (notes === null) return;
  fetch('api/story-reports.php', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: reportId, admin_notes: notes.trim() })
  })
  .then(r => r.json())
  .then(d => { if (d.success) loadStoryReports(); else alert(d.error || 'Failed'); })
  .catch(err => alert('Error: ' + (err.message || 'unknown')));
}

// ====== Story Form UI Enhancements ======
document.addEventListener('DOMContentLoaded', function() {
  // Target option cards → click selects radio
  document.querySelectorAll('.story-target-option').forEach(function(card) {
    card.addEventListener('click', function() {
      var radio = this.querySelector('input[type="radio"]');
      if (radio) { radio.checked = true; radio.dispatchEvent(new Event('change')); }
    });
  });

  // Content type pills → click selects radio
  document.querySelectorAll('.story-type-pill').forEach(function(pill) {
    pill.addEventListener('click', function() {
      var radio = this.querySelector('input[type="radio"]');
      if (radio) { radio.checked = true; radio.dispatchEvent(new Event('change')); }
    });
  });

  // Upload area click → trigger file input
  function wireUploadArea(areaId, inputId) {
    var area = document.getElementById(areaId);
    var input = document.getElementById(inputId);
    if (!area || !input) return;
    area.addEventListener('click', function() { input.click(); });
    input.addEventListener('change', function() {
      if (this.files && this.files.length > 0) {
        area.classList.add('has-file');
        var count = this.files.length;
        area.querySelector('.story-upload-text').textContent = count + ' file' + (count > 1 ? 's' : '') + ' selected';
        area.querySelector('.story-upload-icon').style.display = 'none';
      } else {
        area.classList.remove('has-file');
        area.querySelector('.story-upload-text').textContent = areaId === 'admin-story-photos-area' ? 'Click to upload photos' : 'Click to upload videos';
        area.querySelector('.story-upload-icon').style.display = '';
      }
    });
  }
  wireUploadArea('admin-story-photos-area', 'admin-story-photos');
  wireUploadArea('admin-story-video-area', 'admin-story-video');
});
