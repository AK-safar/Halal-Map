'use strict';

// ====== Stories ======
async function loadDailyStatus() {
  const form = $('story-form');
  const noBiz = $('story-no-business');

  try {
    const r = await fetch(API + 'user-businesses.php');
    const businesses = await r.json();
    const approved = Array.isArray(businesses) ? businesses.filter(b => b.approval_status === 'approved') : [];

    if (approved.length === 0) {
      form.style.display = 'none';
      noBiz.style.display = 'flex';
      return;
    }

    noBiz.style.display = 'none';
    form.style.display = 'block';
    $('story-business-id').value = approved[0].id;

    try {
      const sr = await fetch(API + 'stories.php?all=1');
      const allStories = await sr.json();
      const bizIds = approved.map(b => b.id);
      const myStories = Array.isArray(allStories) ? allStories.filter(s => bizIds.includes(s.business_id)) : [];
      renderMyStoriesList(myStories, approved);
    } catch {}
  } catch (e) {
    console.warn('loadDailyStatus error:', e);
    form.style.display = 'none';
    noBiz.style.display = 'flex';
  }
}

function formatRemaining(secs) {
  if (secs <= 0) return 'Expired';
  var h = Math.floor(secs / 3600);
  var m = Math.floor((secs % 3600) / 60);
  if (h >= 24) return '24h';
  if (h > 0) return h + 'h ' + m + 'm remaining';
  return m + 'm remaining';
}

function toggleStoryType() {
  const isPhotos = document.querySelector('input[name="story-type"]:checked').value === 'photos';
  document.querySelectorAll('.story-type-pill').forEach(el => {
    el.classList.toggle('active', el.querySelector('[name="story-type"]')?.value === (isPhotos ? 'photos' : 'video'));
  });
  $('story-photos-field').style.display = isPhotos ? 'block' : 'none';
  $('story-video-field').style.display = isPhotos ? 'none' : 'block';
}

// Preview selected photos
$('story-photos')?.addEventListener('change', function() {
  const preview = $('story-photos-preview');
  preview.innerHTML = '';
  for (const file of this.files) {
    const reader = new FileReader();
    reader.onload = function(e) {
      const img = document.createElement('img');
      img.src = e.target.result;
      img.style.cssText = 'width:60px;height:60px;border-radius:6px;object-fit:cover;border:1px solid var(--border);';
      preview.appendChild(img);
    };
    reader.readAsDataURL(file);
  }
});

// Video trim controls with visual timeline + frame preview
function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  if (bytes < 1073741824) return (bytes / 1048576).toFixed(1) + ' MB';
  return (bytes / 1073741824).toFixed(2) + ' GB';
}

$('story-video')?.addEventListener('change', function() {
  const list = document.getElementById('user-video-trim-list');
  list.innerHTML = '';
  for (let i = 0; i < Math.min(this.files.length, 5); i++) {
    const file = this.files[i];
    const div = document.createElement('div');
    div.style.cssText = 'padding:12px;border:1px solid var(--border);border-radius:8px;background:var(--surface);';
    div.innerHTML = '<div style="font-size:13px;font-weight:600;margin-bottom:4px;">Video ' + (i + 1) + ': ' + esc(file.name) + ' <span style="font-weight:400;color:var(--text-muted);font-size:12px;">(' + formatFileSize(file.size) + ')</span></div>'
      + '<div id="uv-dur-' + i + '" style="font-size:11px;color:var(--text-muted);margin-bottom:8px;">Loading preview...</div>'
      + '<div class="uv-track-' + i + '" style="position:relative;height:70px;border-radius:8px;background:#0d0d1a;border:1px solid rgba(255,255,255,0.1);cursor:pointer;user-select:none;touch-action:none;overflow:hidden;">'
        + '<div class="uv-loadbar-' + i + '" style="position:absolute;bottom:0;left:0;height:3px;background:linear-gradient(90deg,#007aff,#00d4ff);border-radius:2px;width:0%;z-index:4;transition:width 0.3s;"></div>'
        + '<canvas class="uv-canvas-' + i + '" style="width:100%;height:100%;display:block;position:absolute;top:0;left:0;z-index:0;"></canvas>'
        + '<div class="uv-range-' + i + '" style="position:absolute;top:0;bottom:0;left:0;right:0;background:rgba(0,122,255,0.25);border-radius:8px;pointer-events:none;z-index:1;"></div>'
        + '<div class="uv-hl-start uv-hl-' + i + '" style="position:absolute;top:0;bottom:0;width:4px;margin-left:-2px;left:0%;z-index:3;cursor:ew-resize;">'
          + '<div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:22px;height:22px;border-radius:50%;background:#007aff;box-shadow:0 1px 4px rgba(0,0,0,0.5);"></div>'
        + '</div>'
        + '<div class="uv-hr-end uv-hr-' + i + '" style="position:absolute;top:0;bottom:0;width:4px;margin-right:-2px;right:0%;z-index:3;cursor:ew-resize;">'
          + '<div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:22px;height:22px;border-radius:50%;background:#007aff;box-shadow:0 1px 4px rgba(0,0,0,0.5);"></div>'
        + '</div>'
      + '</div>'
      + '<div style="display:flex;justify-content:space-between;font-size:12px;margin-top:5px;color:var(--text);">'
        + '<span class="uv-t-start-' + i + '">0.0s</span>'
        + '<span style="color:var(--text-muted);font-size:11px;">&#9664; drag handles &#9654;</span>'
        + '<span class="uv-t-end-' + i + '">0.0s</span>'
      + '</div>'
      + '<input type="hidden" id="uv-start-' + i + '" value="0">'
      + '<input type="hidden" id="uv-end-' + i + '" value="">';
    list.appendChild(div);

    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.src = url;

    video.onloadedmetadata = function() {
      const dur = video.duration;
      const durEl = document.getElementById('uv-dur-' + i);
      if (durEl) durEl.textContent = 'Duration: ' + dur.toFixed(1) + 's (trim max 30s)';

      const canvas = div.querySelector('.uv-canvas-' + i);
      const track = div.querySelector('.uv-track-' + i);
      const hEnd = div.querySelector('.uv-hr-' + i);
      const hStart = div.querySelector('.uv-hl-' + i);
      const range = div.querySelector('.uv-range-' + i);
      const tStart = div.querySelector('.uv-t-start-' + i);
      const tEnd = div.querySelector('.uv-t-end-' + i);
      const inEnd = document.getElementById('uv-end-' + i);

      // ---- Sample frames onto canvas -----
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
        const loadBar = div.querySelector('.uv-loadbar-' + i);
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

        // ---- Drag logic -----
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
          document.getElementById('uv-start-' + i).value = startTime.toFixed(1);
          document.getElementById('uv-end-' + i).value = endTime.toFixed(1);
        }
        function onDown(e) {
          e.preventDefault();
          const el = e.target.closest('[class^="uv-hl-"], [class^="uv-hr-"]');
          if (!el) return;
          dragging = el.classList.contains('uv-hl-' + i) ? 'start' : 'end';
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

async function loadMyReviews() {
  const tbody = $('reviews-table-body');
  const empty = $('reviews-empty');
  if (!tbody) return;
  try {
    const r = await fetch(API + 'reviews.php?action=my-reviews');
    const reviews = await r.json();
    const table = $('reviews-table');
    if (!Array.isArray(reviews) || reviews.length === 0) {
      table.classList.add('is-hidden');
      empty.style.display = 'block';
      return;
    }
    table.classList.remove('is-hidden');
    empty.style.display = 'none';
    tbody.innerHTML = reviews.map(rv => {
      const statusClass = rv.status === 'approved' ? 'status-approved' : rv.status === 'pending' ? 'status-pending' : 'status-rejected';
      return `<tr>
        <td>${esc(rv.business_name || rv.business_id)}</td>
        <td>${esc(rv.user_name)}</td>
        <td>${'★'.repeat(Math.round(rv.rating))} ${rv.rating}</td>
        <td style="max-width:250px;">${esc(rv.comment || '')}</td>
        <td><span class="status-badge ${statusClass}">${rv.status}</span></td>
        <td style="font-size:11px;">${rv.created_at ? new Date(rv.created_at).toLocaleDateString() : ''}</td>
        <td><div class="action-btns"><button class="btn btn-sm btn-danger" onclick="deleteReview('${esc(rv.id)}')">Delete</button></div></td>
      </tr>`;
    }).join('');
    // mark as read
    fetch(API + 'reviews.php?action=mark-read', { method: 'GET' }).catch(() => {});
  } catch {
    if (tbody) tbody.innerHTML = '';
  }
}

async function deleteReview(id) {
  if (!confirm('Delete this review?')) return;
  try {
    const r = await secureFetch(API + 'reviews.php', {
      method: 'DELETE', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({id})
    });
    const d = await r.json();
    if (d.success) loadMyReviews();
    else alert(d.error || 'Delete failed');
  } catch { alert('Error deleting review'); }
}

async function trimVideoClientSide(file, index) {
  if (file.size <= 1 * 1024 * 1024) return file;
  if (typeof MediaRecorder === 'undefined' || typeof HTMLVideoElement.prototype.captureStream === 'undefined') {
    return file;
  }

  var startEl = document.getElementById('uv-start-' + index);
  var endEl = document.getElementById('uv-end-' + index);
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

async function handleStorySubmit(e) {
  e.preventDefault();
  const submitBtn = $('story-submit-btn');
  const progressEl = document.getElementById('story-processing');
  const progressBar = document.getElementById('story-progress-bar');
  const progressText = document.getElementById('story-progress-text');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Posting...';
  progressEl.style.display = 'block';
  progressBar.style.animation = 'loadingPulse 1.5s infinite';

  const cancelBtn = document.getElementById('story-cancel-btn');
  const controller = new AbortController();
  let cancelled = false;
  cancelBtn.style.display = '';
  cancelBtn.onclick = function () {
    cancelled = true;
    controller.abort();
    cancelBtn.style.display = 'none';
    progressText.textContent = 'Cancelling...';
  };

  const errEl = $('story-form-error');
  const successEl = $('story-form-success');
  errEl.style.display = 'none';
  successEl.style.display = 'none';

  const businessId = $('story-business-id').value;
  const storyType = document.querySelector('input[name="story-type"]:checked').value;
  const formData = new FormData();
  formData.append('business_id', businessId);
  formData.append('story_type', storyType);

  if (storyType === 'photos') {
    const fileInput = $('story-photos');
    if (!fileInput.files || fileInput.files.length === 0) {
      errEl.textContent = 'Please select at least one photo.';
      errEl.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.textContent = 'Post Story';
      progressEl.style.display = 'none';
      return;
    }
    if (fileInput.files.length > 5) {
      errEl.textContent = 'Maximum 5 photos allowed.';
      errEl.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.textContent = 'Post Story';
      progressEl.style.display = 'none';
      return;
    }
    for (const file of fileInput.files) {
      formData.append('media[]', file);
    }
    progressText.textContent = 'Uploading photos...';
  } else {
    const fileInput = $('story-video');
    if (!fileInput.files || fileInput.files.length === 0) {
      errEl.textContent = 'Please select at least one video.';
      errEl.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.textContent = 'Post Story';
      progressEl.style.display = 'none';
      return;
    }
    // Client-side size check (server limit is ~20MB, check at 18MB)
    for (const f of fileInput.files) {
      if (f.size > 450 * 1024 * 1024) {
        errEl.textContent = 'Video "' + f.name + '" is too large (' + (f.size / 1024 / 1024).toFixed(1) + 'MB). Maximum file size is 450MB. Please use a smaller video or reduce quality before uploading.';
        errEl.style.display = 'block';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Post Story';
        progressEl.style.display = 'none';
        return;
      }
    }
    var videoCount = fileInput.files.length;
    var processedVideos = [];
    for (let i = 0; i < videoCount; i++) {
      progressText.textContent = 'Processing video ' + (i + 1) + ' of ' + videoCount + '...';
      var blob = await trimVideoClientSide(fileInput.files[i], i);
      processedVideos.push(blob);
      var startEl = document.getElementById('uv-start-' + i);
      var endEl = document.getElementById('uv-end-' + i);
      formData.append('start_time[]', startEl ? startEl.value : '0');
      formData.append('end_time[]', endEl ? endEl.value : '');
    }
    for (var vi = 0; vi < processedVideos.length; vi++) {
      var fname = 'video_' + vi + '.webm';
      formData.append('media[]', processedVideos[vi], fname);
    }
    progressText.textContent = 'Uploading ' + videoCount + ' optimized video(s)...';
  }

  try {
    progressText.textContent = 'Compressing and processing...';
    const r = await secureFetch(API + 'stories.php', {
      method: 'POST',
      body: formData,
      signal: controller.signal
    });
    const d = await r.json();
    progressEl.style.display = 'none';
    if (d.success) {
      successEl.textContent = 'Story posted successfully! It will appear on the map for 24 hours.';
      successEl.style.display = 'block';
      $('story-photos').value = '';
      $('story-photos-preview').innerHTML = '';
      $('story-video').value = '';
      document.getElementById('user-video-trim-list').innerHTML = '';
      try { await loadDailyStatus(); } catch(e) { console.warn('loadDailyStatus failed:', e); }
      try { await loadMyStoriesList(); } catch(e) { console.warn('loadMyStoriesList failed:', e); }
      // Refresh notifications immediately
      try { await loadNotifCenter('notif-center-list'); } catch(e) { console.warn('notif refresh failed:', e); }
    } else {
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
  submitBtn.disabled = false;
  submitBtn.textContent = 'Post Story';
}

// Stories list table
function renderMyStoriesList(stories, approvedBiz) {
  const wrap = document.getElementById('story-list-wrap');
  const tbody = document.getElementById('user-stories-body');
  const empty = document.getElementById('user-stories-empty');
  if (!tbody || !empty || !wrap) return;

  if (!stories || stories.length === 0) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    wrap.style.display = '';
    return;
  }

  empty.style.display = 'none';
  wrap.style.display = '';

  var now = new Date().getTime();

  tbody.innerHTML = stories.map(function(s) {
    var urls = Array.isArray(s.media_urls) ? s.media_urls : [];
    var typeLabel = s.story_type === 'video' ? 'Video' : urls.length + ' photo' + (urls.length !== 1 ? 's' : '');
    var mediaPreview = s.story_type === 'video'
      ? '<video src="' + esc(urls[0] || '') + '" style="width:40px;height:50px;border-radius:4px;object-fit:cover;" muted></video>'
      : urls.slice(0, 3).map(function(u) { return '<img src="' + esc(u) + '" style="width:40px;height:40px;border-radius:4px;object-fit:cover;" />'; }).join('');

    // Compute remaining seconds from expires_at (server uses UTC)
    var remainingSecs = 0;
    if (s.expires_at) {
      var expiresMs = new Date(s.expires_at.replace(' ', 'T') + 'Z').getTime();
      remainingSecs = Math.max(0, Math.floor((expiresMs - now) / 1000));
    }

    // Status: online (active + not hidden), blocked (auto_hidden or inactive)
    var isOnline = s.is_active && !s.auto_hidden && remainingSecs > 0;
    var statusHtml = isOnline
      ? '<span style="color:var(--green);font-weight:600;">Online</span>'
      : '<span style="color:var(--red);font-weight:600;">Blocked</span>';

    return '<tr>'
      + '<td>' + typeLabel + '</td>'
      + '<td style="display:flex;gap:4px;">' + mediaPreview + '</td>'
      + '<td>' + timeAgo(s.created_at) + '</td>'
      + '<td>' + formatRemaining(remainingSecs) + '</td>'
      + '<td>' + statusHtml + '</td>'
      + '<td><button class="btn btn-sm" style="color:var(--red);border-color:rgba(239,68,68,0.3);font-size:11px;padding:4px 10px;" onclick="deleteStoryFromList(\'' + esc(s.id) + '\')">Delete</button></td>'
      + '</tr>';
  }).join('');
}

async function loadMyStoriesList() {
  try {
    const br = await fetch(API + 'user-businesses.php');
    const businesses = await br.json();
    const approved = Array.isArray(businesses) ? businesses.filter(function(b) { return b.approval_status === 'approved'; }) : [];
    if (approved.length === 0) {
      var wrap = document.getElementById('story-list-wrap');
      if (wrap) wrap.style.display = 'none';
      return;
    }
    const sr = await fetch(API + 'stories.php?all=1');
    const allStories = await sr.json();
    const bizIds = approved.map(function(b) { return b.id; });
    const myStories = Array.isArray(allStories) ? allStories.filter(function(s) { return bizIds.indexOf(s.business_id) !== -1; }) : [];
    renderMyStoriesList(myStories, approved);
  } catch (e) {
    console.warn('loadMyStoriesList error:', e);
  }
}

async function deleteStoryFromList(storyId) {
  if (!confirm('Delete this story permanently?')) return;
  try {
    const r = await secureFetch(API + 'stories.php', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: storyId })
    });
    const d = await r.json();
    if (d.success) {
      loadMyStoriesList();
      loadDailyStatus();
    } else {
      alert(d.error || 'Delete failed');
    }
  } catch (err) {
    alert('Error: ' + (err.message || 'unknown'));
  }
}

// Upload area click → trigger file input (admin-aligned)
(function wireUserUploadAreas() {
  function wire(areaId, inputId) {
    var area = document.getElementById(areaId);
    var input = document.getElementById(inputId);
    if (!area || !input) return;
    area.addEventListener('click', function() { input.click(); });
    input.addEventListener('change', function() {
      if (this.files && this.files.length > 0) {
        area.classList.add('has-file');
        var count = this.files.length;
        var txt = area.querySelector('.story-upload-text');
        if (txt) txt.textContent = count + ' file' + (count > 1 ? 's' : '') + ' selected';
        var ico = area.querySelector('.story-upload-icon');
        if (ico) ico.style.display = 'none';
      } else {
        area.classList.remove('has-file');
        var txt = area.querySelector('.story-upload-text');
        if (txt) txt.textContent = areaId === 'story-photos-upload' ? 'Click to upload photos' : 'Click to upload videos';
        var ico = area.querySelector('.story-upload-icon');
        if (ico) ico.style.display = '';
      }
    });
  }
  wire('story-photos-upload', 'story-photos');
  wire('story-video-upload', 'story-video');
})();
