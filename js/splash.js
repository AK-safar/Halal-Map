(function () {
  'use strict';

  var splash = document.getElementById('splash');
  if (!splash) return;

  var redirectTarget = splash.getAttribute('data-redirect') || '';
  var isInline = !redirectTarget || redirectTarget === '#';
  var duration = parseInt(splash.getAttribute('data-duration'), 10) || 5500;
  var transitioning = false;
  var audioPlayed = false;
  var timer;

  // ---- Audio ----
  var sfx = document.getElementById('introSfx');

  function playSfx() {
    if (audioPlayed || !sfx) return;
    try {
      sfx.muted = false;
      sfx.volume = 0.5;
      sfx.currentTime = 0;
      var p = sfx.play();
      if (p && typeof p.then === 'function') {
        p.then(function () { audioPlayed = true; }).catch(function () {});
      } else {
        audioPlayed = true;
      }
    } catch (_) {}
  }

  // ---- Navigation ----
  function startTransition() {
    if (transitioning) return;
    transitioning = true;
    clearTimeout(timer);
    splash.classList.add('outro');
    setTimeout(function () {
      if (isInline) {
        splash.classList.add('splash-hidden');
        document.documentElement.classList.add('splash-done');
        document.body.classList.add('splash-done');
      } else {
        window.location.assign(redirectTarget);
      }
    }, 600);
  }

  function handleVisibility() {
    if (document.hidden) {
      var elapsed = Date.now() - startedAt;
      remaining = Math.max(0, duration - elapsed);
      clearTimeout(timer);
    } else {
      startedAt = Date.now();
      timer = setTimeout(startTransition, remaining);
      playSfx();
    }
  }

  // ---- Init ----
  splash.style.opacity = '1';

  // First user interaction of ANY kind triggers audio
  var unlockEvents = ['pointerdown', 'touchstart', 'keydown'];
  function onFirstInteraction(e) {
    unlockEvents.forEach(function (t) { document.removeEventListener(t, onFirstInteraction, true); });
    playSfx();
  }
  unlockEvents.forEach(function (t) { document.addEventListener(t, onFirstInteraction, true); });

  // Immediate autoplay attempts (works in some browsers)
  playSfx();
  document.addEventListener('DOMContentLoaded', playSfx);
  window.addEventListener('load', playSfx);
  setTimeout(playSfx, 300);
  setTimeout(playSfx, 800);
  setTimeout(playSfx, 1500);

  // Auto-redirect timer
  var remaining = duration;
  var startedAt = Date.now();
  timer = setTimeout(startTransition, duration);

  document.addEventListener('visibilitychange', handleVisibility);

  // Tap anywhere: first tap plays audio, second tap skips
  splash.addEventListener('click', function () {
    if (!audioPlayed) { playSfx(); return; }
    startTransition();
  });

  splash.addEventListener('touchend', function (e) {
    if (!audioPlayed) { playSfx(); e.preventDefault(); return; }
    startTransition();
  }, { passive: false });

  window.skipSplash = startTransition;

})();
