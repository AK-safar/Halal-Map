/**
 * Email verification page functionality
 * Handles email verification token validation and resend functionality
 */

const API = 'api/';
const params = new URLSearchParams(window.location.search);
const token = params.get('token');
const email = params.get('email');

async function verifyToken() {
  if (!token) {
    document.getElementById('loading-state').classList.add('hidden');
    document.getElementById('error-state').classList.remove('hidden');
    document.getElementById('error-message').textContent = 'No verification token found.';
    return;
  }

  try {
    const r = await fetch(API + 'users.php?action=verify&token=' + encodeURIComponent(token));
    const d = await r.json();
    document.getElementById('loading-state').classList.add('hidden');
    if (d.success) {
      document.getElementById('success-state').classList.remove('hidden');
    } else {
      document.getElementById('error-state').classList.remove('hidden');
      document.getElementById('error-message').textContent = d.error || 'Verification failed.';
      if (d.expired || d.email) {
        document.getElementById('resend-btn').style.display = 'inline-flex';
        document.getElementById('resend-btn').dataset.email = d.email || '';
      }
    }
  } catch {
    document.getElementById('loading-state').classList.add('hidden');
    document.getElementById('error-state').classList.remove('hidden');
    document.getElementById('error-message').textContent = 'Connection error. Please try again.';
  }
}

async function resendVerification() {
  const email = document.getElementById('resend-btn').dataset.email;
  if (!email) return;
  document.getElementById('resend-btn').disabled = true;
  document.getElementById('resend-btn').textContent = 'Sending...';
  try {
    const r = await fetch(API + 'users.php?action=resend-verification', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({email})
    });
    const d = await r.json();
    if (d.success) {
      document.getElementById('error-message').textContent = 'A new verification link has been sent to your email.';
      document.getElementById('resend-btn').textContent = 'Sent!';
    } else {
      document.getElementById('error-message').textContent = d.error || 'Failed to resend.';
      document.getElementById('resend-btn').disabled = false;
      document.getElementById('resend-btn').textContent = 'Resend Verification';
    }
  } catch {
    document.getElementById('error-message').textContent = 'Connection error.';
    document.getElementById('resend-btn').disabled = false;
    document.getElementById('resend-btn').textContent = 'Resend Verification';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const resendBtn = document.getElementById('resend-btn');
  if (resendBtn) {
    resendBtn.addEventListener('click', resendVerification);
  }
  verifyToken();
});
