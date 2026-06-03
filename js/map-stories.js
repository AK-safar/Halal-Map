'use strict';

function getYouTubeId(url) {
  if (!url) return null;
  const patterns = [
    /youtube\.com\/watch\?v=([^&]+)/,
    /youtu\.be\/([^?]+)/,
    /youtube\.com\/embed\/([^?]+)/,
    /youtube\.com\/shorts\/([^?]+)/,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
}

let currentStoryType = 'business';
let storyAdvancing = false;

// ====== Story Viewer ======
function openStoryViewer(id, type) {
  if (!type) type = 'business';
  closeVideoPopup();
  const storiesObj = type === 'event' ? eventStories : businessStories;
  const story = storiesObj[id];
  if (!story) return;
  const overlay = document.getElementById('story-viewer-overlay');
  if (!overlay) return;

  // Inline story data (legacy, e.g. from events JSON)
  if (story._inline) {
    currentStoryData = story;
    currentStoryIndex = 0;
    currentStoryBizId = id;
    currentStoryType = type;
    document.getElementById('story-biz-logo').src = story.business_logo || '';
    document.getElementById('story-biz-logo').alt = story.business_name || '';
    document.getElementById('story-biz-name').innerHTML = '<span class="ls-dot ls-live" style="vertical-align:middle;margin-right:4px;"></span> ' + (story.business_name || '');
    document.getElementById('story-biz-time').textContent = story.time_ago || '';
    const ring = document.getElementById('story-logo-ring');
    if (ring) ring.style.display = 'none';
    overlay.classList.add('show');
    startStoryTimeline();
    // Hide review bar for inline stories
    const reviewBar = document.getElementById('story-review-bar');
    if (reviewBar) reviewBar.style.display = 'none';
    const loginEl = document.getElementById('story-review-bar-login');
    if (loginEl) loginEl.remove();
    return;
  }

  // Fetch fresh story data with media
  const apiAction = type === 'event' ? 'event' : 'business';
  const apiIdParam = type === 'event' ? 'event_id' : 'business_id';
  fetch('api/stories.php?action=' + apiAction + '&' + apiIdParam + '=' + encodeURIComponent(id))
    .then(r => r.json())
    .then(data => {
      if (!data || !data.media_urls || data.media_urls.length === 0) {
        console.warn('No story data found');
        return;
      }
      currentStoryData = data;
      currentStoryIndex = 0;
      currentStoryBizId = id;
      currentStoryType = type;
      var container = document.getElementById('story-viewer-container');
      if (container) container.classList.toggle('story-viewer--event', type === 'event');
      var displayName = data.business_name || data.event_title || '';
      document.getElementById('story-biz-logo').src = data.business_logo || data.event_logo || '';
      document.getElementById('story-biz-logo').alt = displayName;
      document.getElementById('story-biz-name').innerHTML = '<span class="ls-dot ls-live" style="vertical-align:middle;margin-right:4px;"></span> ' + (displayName);
      document.getElementById('story-biz-time').textContent = data.time_ago || '';
      // Show ring if story is active
      const ring = document.getElementById('story-logo-ring');
      if (ring) ring.style.display = '';
      overlay.classList.add('show');
      startStoryTimeline();
      // Initialize review bar (only for business stories)
      if (type === 'business') {
        initStoryReviewBar(id);
      } else {
        const reviewBar = document.getElementById('story-review-bar');
        if (reviewBar) reviewBar.style.display = 'none';
      }
    })
    .catch(err => console.warn('Error loading story:', err));
}

function closeStoryViewer() {
  if (storyTimer) { clearInterval(storyTimer); storyTimer = null; }
  const overlay = document.getElementById('story-viewer-overlay');
  if (overlay) overlay.classList.remove('show');
  const container = document.getElementById('story-media-container');
  if (container) {
    const existingMedia = container.querySelector('.story-media');
    if (existingMedia) existingMedia.remove();
  }
  currentStoryData = null;
  currentStoryIndex = 0;
  currentStoryBizId = null;
  currentStoryType = 'business';
  storyAdvancing = false;
  // Clean up review bar
  const bar = document.getElementById('story-review-bar');
  if (bar) bar.style.display = 'none';
  const loginEl = document.getElementById('story-review-bar-login');
  if (loginEl) loginEl.remove();
  const msgEl = document.getElementById('story-review-msg');
  if (msgEl) msgEl.remove();
  // Remove event viewer class
  const viewerContainer = document.getElementById('story-viewer-container');
  if (viewerContainer) viewerContainer.classList.remove('story-viewer--event');
  // Hide story logo ring
  const ring = document.getElementById('story-logo-ring');
  if (ring) ring.style.display = 'none';
}

async function initStoryReviewBar(businessId) {
  const bar = document.getElementById('story-review-bar');
  const loginMsg = document.getElementById('story-review-bar-login');
  const starContainer = document.getElementById('story-review-stars');
  const input = document.getElementById('story-review-input');
  const sendBtn = document.getElementById('story-review-send');
  if (!bar) return;

  // Remove old login/msg elements
  const oldLogin = document.getElementById('story-review-bar-login');
  if (oldLogin) oldLogin.remove();
  const oldMsg = document.getElementById('story-review-msg');
  if (oldMsg) oldMsg.remove();

  if (!isUserLoggedIn || !storyCsrfToken) {
    // Re-check session in case the initial check hadn't completed
    try {
      const res = await fetch('api/users.php?action=check');
      const d = await res.json();
      isUserLoggedIn = !!(d.authenticated);
      storyCsrfToken = d.csrf_token || '';
      if (d.user) {
        currentUserId = d.user.id;
        currentUserName = d.user.name;
      }
    } catch {}
    if (!isUserLoggedIn) {
      bar.style.display = 'none';
      const loginEl = document.createElement('div');
      loginEl.id = 'story-review-bar-login';
      loginEl.className = 'story-review-bar-login';
      loginEl.innerHTML = '<a href="access.php">' + (LANG === 'de' ? 'Bitte einloggen' : 'Please login') + '</a> ' + (LANG === 'de' ? 'um eine Bewertung zu schreiben.' : 'to write a review.');
      bar.parentElement.appendChild(loginEl);
      return;
    }
  }

  bar.style.display = 'flex';
  let selectedRating = 0;

  // Reset stars
  if (starContainer) {
    const starEls = starContainer.querySelectorAll('.star-input');
    starEls.forEach(s => s.classList.remove('active'));
    starContainer._rating = 0;
    // Remove old listeners by cloning
    starContainer.querySelectorAll('.star-input').forEach(s => {
      s.onclick = (e) => {
        e.stopPropagation();
        const val = parseInt(s.dataset.val);
        selectedRating = val;
        starContainer._rating = val;
        starEls.forEach(st => st.classList.toggle('active', parseInt(st.dataset.val) <= val));
        sendBtn.disabled = false;
      };
    });
  }

  if (input) {
    input.value = '';
    input.style.display = '';
    input.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendBtn.click(); } };
  }
  if (sendBtn) {
    sendBtn.disabled = true;
    sendBtn.style.display = '';
    sendBtn.onclick = async () => {
      const rating = selectedRating || starContainer?._rating || 0;
      const comment = input ? input.value.trim() : '';
      if (rating < 1) return;
      sendBtn.disabled = true;
      try {
        const res = await fetch('api/reviews.php', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(storyCsrfToken ? { 'X-CSRF-Token': storyCsrfToken } : {}) },
          body: JSON.stringify({ business_id: businessId, rating, comment })
        });
        const data = await res.json();
        if (data.success) {
          if (input) { input.value = ''; input.style.display = 'none'; }
          if (starContainer) {
            starContainer.querySelectorAll('.star-input').forEach(st => st.classList.remove('active'));
            starContainer._rating = 0;
            selectedRating = 0;
          }
          sendBtn.disabled = true;
          const msgEl = document.createElement('div');
          msgEl.id = 'story-review-msg';
          msgEl.className = 'story-review-msg done';
          msgEl.textContent = LANG === 'de' ? 'Danke für deine Bewertung!' : 'Thanks for your review!';
          bar.parentElement.appendChild(msgEl);
          setTimeout(() => { msgEl.remove(); if (input) input.style.display = ''; }, 2500);
        } else {
          const msgEl = document.createElement('div');
          msgEl.id = 'story-review-msg';
          msgEl.className = 'story-review-msg error';
          msgEl.textContent = data.error || (LANG === 'de' ? 'Fehler' : 'Error');
          bar.parentElement.appendChild(msgEl);
          setTimeout(() => msgEl.remove(), 3000);
        }
      } catch {
        const msgEl = document.createElement('div');
        msgEl.id = 'story-review-msg';
        msgEl.className = 'story-review-msg error';
        msgEl.textContent = LANG === 'de' ? 'Fehler beim Senden' : 'Error submitting';
        bar.parentElement.appendChild(msgEl);
        setTimeout(() => msgEl.remove(), 3000);
      }
      sendBtn.disabled = false;
    };
  }
}

function startStoryTimeline() {
  if (!currentStoryData || !currentStoryData.media_urls) return;
  const mediaUrls = currentStoryData.media_urls;
  const bar = document.getElementById('story-progress-bar');
  if (!bar) return;

  bar.innerHTML = mediaUrls.map((url, i) => {
    const cls = i === 0 ? 'sp-fill active' : 'sp-fill';
    return '<div class="story-progress-segment" data-index="' + i + '"><div class="' + cls + '"></div></div>';
  }).join('');

  showCurrentStoryMedia();
}

function showCurrentStoryMedia() {
  const container = document.getElementById('story-media-container');
  if (!container || !currentStoryData) return;
  const mediaUrls = currentStoryData.media_urls;
  if (currentStoryIndex >= mediaUrls.length) {
    closeStoryViewer();
    return;
  }

  const existingMedia = container.querySelector('.story-media');
  if (existingMedia) existingMedia.remove();

  const url = mediaUrls[currentStoryIndex];
  const isVideo = currentStoryData.media_types
    ? currentStoryData.media_types[currentStoryIndex] === 'video'
    : currentStoryData.story_type === 'video';
  const segments = container.querySelectorAll('.story-progress-segment');
  segments.forEach((seg, i) => {
    const fill = seg.querySelector('.sp-fill');
    if (fill) {
      fill.classList.remove('active', 'complete');
      if (i < currentStoryIndex) fill.classList.add('complete');
      if (i === currentStoryIndex) fill.classList.add('active');
    }
  });

  if (isVideo) {
    const video = document.createElement('video');
    video.className = 'story-media';
    video.src = url;
    video.autoplay = true;
    video.playsInline = true;
    video.muted = false;
    container.insertBefore(video, container.firstChild);
    video.addEventListener('loadedmetadata', () => {
      startStoryProgress(video.duration * 1000);
    });
    video.addEventListener('ended', () => advanceStory());
    video.addEventListener('error', () => advanceStory());
  } else {
    const img = document.createElement('img');
    img.className = 'story-media';
    img.src = url;
    img.alt = '';
    container.insertBefore(img, container.firstChild);
    startStoryProgress(5000);
  }
}

function startStoryProgress(duration) {
  if (storyTimer) { clearInterval(storyTimer); storyTimer = null; }
  if (duration <= 0) { advanceStory(); return; }

  const segments = document.querySelectorAll('.story-progress-segment');
  const activeSeg = segments[currentStoryIndex];
  if (!activeSeg) { advanceStory(); return; }
  const fill = activeSeg.querySelector('.sp-fill');
  if (!fill) { advanceStory(); return; }

  const isVideo = currentStoryData && (currentStoryData.media_types
    ? currentStoryData.media_types[currentStoryIndex] === 'video'
    : currentStoryData.story_type === 'video');
  const videoEl = isVideo ? document.querySelector('.story-media') : null;
  const startTime = Date.now();
  let lastUpdate = 0;

  storyTimer = setInterval(() => {
    let elapsed;
    if (isVideo && videoEl && videoEl.duration) {
      elapsed = (videoEl.currentTime / videoEl.duration) * duration;
    } else {
      elapsed = Date.now() - startTime;
    }
    const pct = Math.min(100, (elapsed / duration) * 100);
    fill.style.width = pct + '%';
    if (pct >= 100) {
      clearInterval(storyTimer);
      storyTimer = null;
      advanceStory();
    }
  }, 50);
}

function advanceStory() {
  if (storyAdvancing) return;
  storyAdvancing = true;
  if (storyTimer) { clearInterval(storyTimer); storyTimer = null; }
  if (!currentStoryData) { storyAdvancing = false; return; }
  const mediaUrls = currentStoryData.media_urls;
  if (currentStoryIndex < mediaUrls.length - 1) {
    currentStoryIndex++;
    showCurrentStoryMedia();
  } else {
    nextBusinessStory();
  }
  storyAdvancing = false;
}

function nextBusinessStory() {
  if (!currentStoryData || !allBusinesses.length) { closeStoryViewer(); return; }
  const currentBizId = currentStoryType === 'event' ? currentStoryData.event_id : currentStoryData.business_id;
  if (currentStoryType === 'event') {
    if (!allEvents.length) { closeStoryViewer(); return; }
    const idx = allEvents.findIndex(e => e.id === currentBizId);
    if (idx === -1) { closeStoryViewer(); return; }
    for (let i = idx + 1; i < allEvents.length; i++) {
      const eid = allEvents[i].id;
      if (eventStories[eid]) {
        openStoryViewer(eid, 'event');
        return;
      }
    }
    closeStoryViewer();
    return;
  }
  const idx = allBusinesses.findIndex(b => b.id === currentBizId);
  if (idx === -1) { closeStoryViewer(); return; }
  for (let i = idx + 1; i < allBusinesses.length; i++) {
    const bid = allBusinesses[i].id;
    if (businessStories[bid]) {
      openStoryViewer(bid, 'business');
      return;
    }
  }
  closeStoryViewer();
}

function restartCurrentStoryMedia() {
  if (!currentStoryData) return;
  const isVideo = currentStoryData.media_types
    ? currentStoryData.media_types[currentStoryIndex] === 'video'
    : currentStoryData.story_type === 'video';
  if (isVideo) {
    const video = document.querySelector('.story-media');
    if (video && video.tagName === 'VIDEO') {
      video.currentTime = 0;
      video.play();
    }
  }
  // restart progress timer for both photos and videos
  const mediaUrls = currentStoryData.media_urls;
  const url = mediaUrls[currentStoryIndex];
  const duration = isVideo
    ? (document.querySelector('.story-media')?.duration || 30) * 1000
    : 5000;
  // reset progress bar
  const segments = document.querySelectorAll('.story-progress-segment');
  const activeSeg = segments[currentStoryIndex];
  if (activeSeg) {
    const fill = activeSeg.querySelector('.sp-fill');
    if (fill) fill.style.width = '0%';
  }
  startStoryProgress(duration);
}

function goToPrevStoryMedia() {
  if (storyTimer) { clearInterval(storyTimer); storyTimer = null; }
  if (!currentStoryData) return;
  if (currentStoryIndex > 0) {
    currentStoryIndex--;
    showCurrentStoryMedia();
  } else {
    prevBusinessStory();
  }
}

function prevBusinessStory() {
  if (!currentStoryData || !allBusinesses.length) { closeStoryViewer(); return; }
  const currentBizId = currentStoryType === 'event' ? currentStoryData.event_id : currentStoryData.business_id;
  if (currentStoryType === 'event') {
    if (!allEvents.length) { closeStoryViewer(); return; }
    const idx = allEvents.findIndex(e => e.id === currentBizId);
    if (idx === -1) { closeStoryViewer(); return; }
    for (let i = idx - 1; i >= 0; i--) {
      const eid = allEvents[i].id;
      if (eventStories[eid]) {
        openStoryViewer(eid, 'event');
        return;
      }
    }
    closeStoryViewer();
    return;
  }
  const idx = allBusinesses.findIndex(b => b.id === currentBizId);
  if (idx === -1) { closeStoryViewer(); return; }
  for (let i = idx - 1; i >= 0; i--) {
    const bid = allBusinesses[i].id;
    if (businessStories[bid]) {
      openStoryViewer(bid, 'business');
      return;
    }
  }
  closeStoryViewer();
}

// Story viewer event listeners
document.addEventListener('DOMContentLoaded', () => {
  const overlay = document.getElementById('story-viewer-overlay');
  if (!overlay) return;

  // Close button
  document.getElementById('story-viewer-close')?.addEventListener('click', closeStoryViewer);

  // Logo click — close story and open business/event popup
  document.getElementById('story-biz-logo')?.addEventListener('click', () => {
    const id = currentStoryBizId;
    const type = currentStoryType;
    closeStoryViewer();
    if (!id) return;
    if (type === 'event') {
      var evt = allEvents.find(function(e) { return e.id === id; });
      if (evt) { setListState('collapsed'); closeSidebar(); openEventVideoPopup(evt); }
    } else {
      const biz = allBusinesses.find(b => b.id === id);
      if (biz) { setListState('collapsed'); closeSidebar(); openVideoPopup(biz); }
    }
  });

  // Tap zones: left 1/3 = prev, center = pause/play, right 1/3 = next
  // Nav buttons are positioned at left/right edges; center is the remaining area
  document.getElementById('story-nav-prev')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (currentStoryIndex === 0) {
      restartCurrentStoryMedia();
    } else {
      goToPrevStoryMedia();
    }
  });
  document.getElementById('story-nav-center')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!currentStoryData) return;
    var isVideo = currentStoryData.media_types
      ? currentStoryData.media_types[currentStoryIndex] === 'video'
      : currentStoryData.story_type === 'video';
    if (isVideo) {
      var v = document.querySelector('.story-media');
      if (v && v.tagName === 'VIDEO') {
        if (v.paused) { v.play(); } else { v.pause(); }
      }
    }
  });
  document.getElementById('story-nav-next')?.addEventListener('click', (e) => {
    e.stopPropagation();
    advanceStory();
  });

  // Swipe down to close, swipe left/right to navigate
  const container = document.getElementById('story-viewer-container');
  let storySwipeActive = false;
  let storyDragMoved = false;
  let storyPointerDown = false;
  if (container) {
    // Touch
    container.addEventListener('touchstart', (e) => {
      storyTouchStartX = e.touches[0].clientX;
      storyTouchStartY = e.touches[0].clientY;
      storyDragMoved = false;
      storySwipeActive = true;
      storyPointerDown = true;
    }, { passive: true });
    container.addEventListener('touchmove', (e) => {
      if (!storyPointerDown) return;
      const dx = e.touches[0].clientX - storyTouchStartX;
      const dy = e.touches[0].clientY - storyTouchStartY;
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) storyDragMoved = true;
      if (Math.abs(dy) > Math.abs(dx) && dy > 0) {
        container.style.transform = 'translateY(' + dy + 'px)';
      } else if (Math.abs(dx) > Math.abs(dy)) {
        container.style.transform = 'translateX(' + dx + 'px)';
      }
    }, { passive: true });
    container.addEventListener('touchend', (e) => {
      if (!storyPointerDown) return;
      const dx = e.changedTouches[0].clientX - storyTouchStartX;
      const dy = e.changedTouches[0].clientY - storyTouchStartY;
      container.style.transform = '';
      if (storyDragMoved) {
        if (dy > 80) { closeStoryViewer(); }
        else if (dx < -60) { advanceStory(); }
        else if (dx > 60) { goToPrevStoryMedia(); }
      }
      storyTouchStartX = 0;
      storyTouchStartY = 0;
      storySwipeActive = false;
      storyDragMoved = false;
      storyPointerDown = false;
    });
    // Mouse drag — only activates when mouse actually moves past threshold
    container.addEventListener('mousedown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      storyTouchStartX = e.clientX;
      storyTouchStartY = e.clientY;
      storyDragMoved = false;
      storySwipeActive = true;
      storyPointerDown = true;
    });
    document.addEventListener('mousemove', (e) => {
      if (!storyPointerDown) return;
      const dx = e.clientX - storyTouchStartX;
      const dy = e.clientY - storyTouchStartY;
      if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
        storyDragMoved = true;
        if (Math.abs(dy) > Math.abs(dx) && dy > 0) {
          container.style.transform = 'translateY(' + dy + 'px)';
        } else if (Math.abs(dx) > Math.abs(dy)) {
          container.style.transform = 'translateX(' + dx + 'px)';
        }
      }
    });
    document.addEventListener('mouseup', (e) => {
      if (!storyPointerDown) return;
      const dx = e.clientX - storyTouchStartX;
      const dy = e.clientY - storyTouchStartY;
      container.style.transform = '';
      if (storyDragMoved) {
        if (dy > 80) { closeStoryViewer(); }
        else if (dx < -60) { advanceStory(); }
        else if (dx > 60) { goToPrevStoryMedia(); }
      }
      storyTouchStartX = 0;
      storyTouchStartY = 0;
      storySwipeActive = false;
      storyDragMoved = false;
      storyPointerDown = false;
    });
  }

  // Keyboard support
  document.addEventListener('keydown', (e) => {
    if (!overlay.classList.contains('show')) return;
    if (e.key === 'Escape') closeStoryViewer();
    if (e.key === 'ArrowLeft') goToPrevStoryMedia();
    if (e.key === 'ArrowRight') advanceStory();
  });
});

window.businessStories = businessStories;
window.eventStories = eventStories;
window.openStoryViewer = openStoryViewer;
window.startStoryTimeline = startStoryTimeline;
window.getYouTubeId = getYouTubeId;
window.populateEventStories = function(events) {
  if (!events) return;
  events.forEach(function(evt) {
    if (evt.stories && evt.stories.length && evt.stories.some(function(s) { return s.media_urls && s.media_urls.length; })) {
      var allMedia = [];
      evt.stories.forEach(function(s) {
        if (s.media_urls) {
          s.media_urls.forEach(function(url) {
            allMedia.push(url);
          });
        }
      });
      var storyData = {
        event_id: evt.id,
        media_urls: allMedia,
        story_type: evt.stories[0].type || 'photos',
        business_name: evt.title,
        business_logo: evt.logo || evt.thumbnail_image_url || '',
        time_ago: '',
        is_active: true,
        _inline: true
      };
      eventStories[evt.id] = storyData;
    }
  });
};

// ====== Story Report System ======
const STORY_REPORT_REASONS = [
  { value: 'inappropriate_content', label: 'Inappropriate Content' },
  { value: 'non_halal', label: 'Non-Halal Content' },
  { value: 'offensive_language', label: 'Offensive Language' },
  { value: 'hate_speech', label: 'Hate Speech' },
  { value: 'spam_scam', label: 'Spam or Scam' },
  { value: 'misleading', label: 'Misleading Information' },
  { value: 'copyright_violation', label: 'Copyright Violation' },
  { value: 'violence', label: 'Violence' },
  { value: 'illegal_activity', label: 'Illegal Activity' },
  { value: 'other', label: 'Other' }
];

let isUserLoggedIn = false;
let currentUserId = null;
let currentUserName = '';
let reportStoryId = null;
let storyCsrfToken = '';

function checkStorySession() {
  fetch('api/users.php?action=check')
    .then(r => r.json())
    .then(d => {
      isUserLoggedIn = !!(d.authenticated);
      storyCsrfToken = d.csrf_token || '';
      if (d.user) {
        currentUserId = d.user.id;
        currentUserName = d.user.name;
      }
    })
    .catch(() => { isUserLoggedIn = false; });
}
checkStorySession();

document.addEventListener('DOMContentLoaded', function() {
  const reportBtn = document.getElementById('story-report-btn');
  const reportOverlay = document.getElementById('story-report-overlay');
  if (!reportBtn || !reportOverlay) return;

  // Open report modal
  reportBtn.addEventListener('click', function() {
    if (!isUserLoggedIn) {
      alert('Please log in to report this story.');
      return;
    }
    if (!currentStoryData) return;
    reportStoryId = currentStoryData.id;

    // Check if already reported
    fetch('api/story-reports.php?action=check-story&story_id=' + encodeURIComponent(reportStoryId))
      .then(r => r.json())
      .then(d => {
        if (d.reported) {
          alert('You have already reported this story.');
          return;
        }
        openStoryReportModal();
      })
      .catch(() => openStoryReportModal());
  });

  // Build reason list
  const reasonsContainer = document.getElementById('story-report-reasons');
  if (reasonsContainer) {
    reasonsContainer.innerHTML = STORY_REPORT_REASONS.map(r =>
      '<label><input type="radio" name="report-reason" value="' + r.value + '"> ' + r.label + '</label>'
    ).join('');
  }

  // Reason selection enables submit
  reasonsContainer.addEventListener('change', function(e) {
    if (e.target.name === 'report-reason') {
      document.getElementById('story-report-submit').disabled = false;
    }
  });

  // Character count
  const commentField = document.getElementById('story-report-comment');
  const charCount = document.getElementById('story-report-char-count');
  if (commentField && charCount) {
    commentField.addEventListener('input', function() {
      charCount.textContent = this.value.length + ' / 500';
    });
  }

  // Close handlers
  function closeReportModal() {
    reportOverlay.classList.remove('show');
    document.getElementById('story-report-error').style.display = 'none';
    document.getElementById('story-report-success').style.display = 'none';
    document.getElementById('story-report-submit').disabled = true;
    document.querySelector('input[name="report-reason"]:checked') && (document.querySelector('input[name="report-reason"]:checked').checked = false);
    document.getElementById('story-report-comment').value = '';
    document.getElementById('story-report-char-count').textContent = '0 / 500';
  }

  document.getElementById('story-report-close').addEventListener('click', closeReportModal);
  document.getElementById('story-report-cancel').addEventListener('click', closeReportModal);
  reportOverlay.addEventListener('click', function(e) {
    if (e.target === reportOverlay) closeReportModal();
  });

  // Submit report
  document.getElementById('story-report-submit').addEventListener('click', function() {
    const reason = document.querySelector('input[name="report-reason"]:checked');
    if (!reason) return;
    const comment = document.getElementById('story-report-comment').value.trim();
    const submitBtn = document.getElementById('story-report-submit');
    const errEl = document.getElementById('story-report-error');
    const successEl = document.getElementById('story-report-success');

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';
    errEl.style.display = 'none';
    successEl.style.display = 'none';

    fetch('api/story-reports.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(storyCsrfToken ? { 'X-CSRF-Token': storyCsrfToken } : {}) },
      body: JSON.stringify({
        story_id: reportStoryId,
        reason: reason.value,
        comment: comment
      })
    })
    .then(r => r.json())
    .then(d => {
      if (d.success) {
        successEl.textContent = 'Report submitted. Thank you for helping keep HALAL MAP safe.';
        successEl.style.display = 'block';
        submitBtn.textContent = 'Reported';
      } else {
        errEl.textContent = d.error || 'Failed to submit report.';
        errEl.style.display = 'block';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Report';
      }
    })
    .catch(err => {
      errEl.textContent = 'Connection error: ' + (err.message || 'unknown');
      errEl.style.display = 'block';
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Report';
    });
  });
});

function openStoryReportModal() {
  document.getElementById('story-report-error').style.display = 'none';
  document.getElementById('story-report-success').style.display = 'none';
  document.getElementById('story-report-submit').disabled = true;
  document.getElementById('story-report-submit').textContent = 'Submit Report';
  document.getElementById('story-report-comment').value = '';
  document.getElementById('story-report-char-count').textContent = '0 / 500';
  var checked = document.querySelector('input[name="report-reason"]:checked');
  if (checked) checked.checked = false;
  document.getElementById('story-report-overlay').classList.add('show');
}
