'use strict';

let _adminUsernameTimer = null;

async function loadAdminProfile() {
  var suc = document.getElementById('admin-prof-success');
  var err = document.getElementById('admin-prof-error');
  if (suc) suc.style.display = 'none';
  if (err) err.style.display = 'none';
  try {
    var r = await fetch(API + 'users.php?action=me');
    var d = await r.json();
    if (d.user) {
      document.getElementById('admin-prof-first-name').value = d.user.first_name || '';
      document.getElementById('admin-prof-last-name').value = d.user.last_name || '';
      document.getElementById('admin-prof-email').value = d.user.email || '';
      document.getElementById('admin-prof-username').value = d.user.username || '';
      var statusEl = document.getElementById('admin-prof-username-status');
      if (statusEl) { statusEl.textContent = ''; statusEl.className = 'username-status'; }
      previewAdminAvatarUrl(d.user.avatar || '');
      updateAdminCornerAvatar(d.user.avatar || '');
    }
  } catch {}
}

async function saveAdminProfile(e) {
  e.preventDefault();
  var suc = document.getElementById('admin-prof-success');
  var err = document.getElementById('admin-prof-error');
  if (suc) { suc.textContent = ''; suc.style.display = 'none'; }
  if (err) { err.textContent = ''; err.style.display = 'none'; }

  var firstName = document.getElementById('admin-prof-first-name').value.trim();
  var lastName = document.getElementById('admin-prof-last-name').value.trim();
  if (!firstName && !lastName) {
    if (err) { err.textContent = 'First name or last name is required.'; err.style.display = 'block'; }
    return false;
  }

  var avatarFile = document.getElementById('admin-prof-avatar-file');
  var hasAvatar = avatarFile && avatarFile.files && avatarFile.files.length > 0;

  var data = {
    first_name: firstName,
    last_name: lastName,
    email: document.getElementById('admin-prof-email').value.trim(),
    username: document.getElementById('admin-prof-username').value.trim()
  };

  try {
    var r;
    if (hasAvatar) {
      var fd = new FormData();
      fd.append('first_name', data.first_name);
      fd.append('last_name', data.last_name);
      fd.append('email', data.email);
      fd.append('username', data.username);
      fd.append('avatar_file', avatarFile.files[0]);
      r = await secureFetch(API + 'users.php?action=profile', { method: 'POST', body: fd });
    } else {
      r = await secureFetch(API + 'users.php?action=profile', {
        method: 'PUT', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(data)
      });
    }
    var d = await r.json();
    if (d.success) {
      if (suc) { suc.textContent = 'Profile updated successfully!'; suc.style.display = 'block'; }
      if (d.avatar) previewAdminAvatarUrl(d.avatar);
      updateAdminCornerAvatar(d.avatar);
      var nameEl = document.querySelector('.admin-user-name');
      var fullName = [data.first_name, data.last_name].filter(Boolean).join(' ');
      if (nameEl && fullName) nameEl.textContent = fullName;
    } else {
      if (err) { err.textContent = d.error || 'Update failed'; err.style.display = 'block'; }
    }
  } catch {
    if (err) { err.textContent = 'Connection error'; err.style.display = 'block'; }
  }
  return false;
}

function checkAdminUsernameAvailability() {
  if (_adminUsernameTimer) clearTimeout(_adminUsernameTimer);
  _adminUsernameTimer = setTimeout(async () => {
    var input = document.getElementById('admin-prof-username');
    var status = document.getElementById('admin-prof-username-status');
    if (!input || !status) return;
    var val = input.value.trim();
    if (val.length < 3) {
      status.textContent = val.length === 0 ? '' : 'Min 3 characters';
      status.style.color = '#ef4444';
      return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(val)) {
      status.textContent = 'Letters, numbers & underscores only';
      status.style.color = '#ef4444';
      return;
    }
    try {
      var r = await fetch(API + 'users.php?action=check-username&username=' + encodeURIComponent(val));
      var d = await r.json();
      if (d.available) {
        status.textContent = 'Available';
        status.style.color = '#22c55e';
      } else {
        status.textContent = d.error || 'Not available';
        status.style.color = '#ef4444';
      }
    } catch {
      status.textContent = '';
    }
  }, 400);
}

function previewAdminAvatar(e) {
  var file = e.target.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function (ev) {
    var img = document.querySelector('#admin-prof-avatar-preview img');
    if (img) { img.src = ev.target.result; img.style.display = 'inline-block'; }
  };
  reader.readAsDataURL(file);
}

function updateAdminCornerAvatar(url) {
  if (!url) return;
  var container = document.querySelector('.admin-user-avatar');
  if (container) container.innerHTML = '<img src="' + url.replace(/"/g,'&quot;') + '" alt="" />';
}

function previewAdminAvatarUrl(url) {
  var img = document.querySelector('#admin-prof-avatar-preview img');
  if (img) {
    if (url) { img.src = url; img.style.display = 'inline-block'; }
    else { img.style.display = 'none'; }
  }
}

async function changePassword() {
  var pass = document.getElementById('settings-new-pass').value;
  var confirm = document.getElementById('settings-confirm-pass').value;
  var msg = document.getElementById('settings-msg');
  if (pass.length < 4) { msg.innerHTML = '<span class="badge badge-red">Too short</span>'; return; }
  if (pass !== confirm) { msg.innerHTML = '<span class="badge badge-red">Passwords do not match</span>'; return; }
  try {
    var r = await fetch(API + 'auth.php', {
      method: 'PUT', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({password: pass})
    });
    var d = await r.json();
    if (d.success) {
      msg.innerHTML = '<span class="badge badge-green">Password updated</span>';
      document.getElementById('settings-new-pass').value = '';
      document.getElementById('settings-confirm-pass').value = '';
    } else {
      msg.innerHTML = '<span class="badge badge-red">' + (d.error || 'Failed') + '</span>';
    }
  } catch { msg.innerHTML = '<span class="badge badge-red">Error</span>'; }
}
