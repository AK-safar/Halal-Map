'use strict';

/* ===== Theme Initialization ===== */
(function () {
  var theme = localStorage.getItem('aplus-theme') || localStorage.getItem('theme') || 'dark';
  if (theme === 'light') document.documentElement.setAttribute('data-theme', 'light');
})();

/* ===== FAQ Accordion ===== */
document.addEventListener('DOMContentLoaded', function () {
  var faqContainer = document.querySelector('.legal-page');
  if (!faqContainer) return;

  /* Open initial items */
  document.querySelectorAll('.faq-item.open .faq-answer').forEach(function (el) {
    el.style.maxHeight = el.scrollHeight + 'px';
  });

  /* Delegated click handler */
  faqContainer.addEventListener('click', function (e) {
    var btn = e.target.closest('.faq-question');
    if (!btn) return;
    var item = btn.closest('.faq-item');
    if (!item) return;
    var answer = item.querySelector('.faq-answer');
    var isOpen = item.classList.contains('open');
    if (isOpen) {
      item.classList.remove('open');
      answer.style.maxHeight = '0';
    } else {
      item.classList.add('open');
      answer.style.maxHeight = answer.scrollHeight + 'px';
    }
  });
});

/* ===== Contact Form ===== */
document.addEventListener('DOMContentLoaded', function () {
  var form = document.getElementById('contact-form');
  if (!form) return;

  var successBox = document.getElementById('contact-success');
  var submitBtn = document.getElementById('contact-submit');

  function markGroup(id, error) {
    var g = document.getElementById(id);
    if (g) g.classList.toggle('has-error', !!error);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = document.getElementById('contact-name').value.trim();
    var email = document.getElementById('contact-email').value.trim();
    var subject = document.getElementById('contact-subject').value;
    var message = document.getElementById('contact-message').value.trim();
    var valid = true;

    if (!name) { markGroup('fg-name', true); valid = false; } else { markGroup('fg-name', false); }
    var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRe.test(email)) { markGroup('fg-email', true); valid = false; } else { markGroup('fg-email', false); }
    if (!subject) { markGroup('fg-subject', true); valid = false; } else { markGroup('fg-subject', false); }
    if (!message) { markGroup('fg-message', true); valid = false; } else { markGroup('fg-message', false); }
    if (!valid) return;

    submitBtn.disabled = true;
    submitBtn.textContent = 'Wird gesendet...';

    var entry = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: name,
      email: email,
      subject: subject,
      message: message,
      created_at: new Date().toISOString(),
      status: 'unread'
    };

    try {
      var existing = JSON.parse(localStorage.getItem('halal_contact_messages') || '[]');
      existing.unshift(entry);
      localStorage.setItem('halal_contact_messages', JSON.stringify(existing));
    } catch (err) {}

    submitBtn.disabled = false;
    submitBtn.textContent = 'Nachricht senden';
    form.reset();
    successBox.classList.add('show');
    document.querySelectorAll('.form-group').forEach(function (g) { g.classList.remove('has-error'); });
    setTimeout(function () { successBox.classList.remove('show'); }, 6000);
  });
});
