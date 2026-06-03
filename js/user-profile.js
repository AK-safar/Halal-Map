'use strict';

// === Profile ===
async function loadProfile() {
  try {
    const r = await fetch(API + 'users.php?action=me');
    const d = await r.json();
    if (d.user) {
      if ($('prof-first-name')) $('prof-first-name').value = d.user.first_name || '';
      if ($('prof-last-name')) $('prof-last-name').value = d.user.last_name || '';
      if ($('prof-email')) $('prof-email').value = d.user.email || '';
      if ($('prof-phone')) $('prof-phone').value = d.user.phone || '';
      if ($('prof-avatar')) $('prof-avatar').value = d.user.avatar || '';
      if ($('prof-bio')) $('prof-bio').value = d.user.bio || '';

      if (currentUser) {
        if (d.user.avatar) currentUser.avatar = d.user.avatar;
        var fullName = [d.user.first_name, d.user.last_name].filter(Boolean).join(' ') || d.user.name || '';
        currentUser.name = fullName;
        currentUser.display_name = fullName;
      }
      showAvatarPreview(d.user.avatar || '');
    }
  } catch(e) { console.warn('loadProfile error:', e); }
  try { if ($('prof-success')) $('prof-success').style.display = 'none'; } catch(e) {}
  try { if ($('prof-error')) $('prof-error').style.display = 'none'; } catch(e) {}
  updateHeaderAvatar();
  var reviewsEl = $('reviews-section');
  if (reviewsEl) reviewsEl.style.display = (currentUser && currentUser.role === 'user') ? 'block' : 'none';
  if (currentUser && currentUser.role !== 'user' && typeof loadUserComplianceForm === 'function') loadUserComplianceForm();
}

async function handleProfileSubmit(e) {
  e.preventDefault();
  var errEl = $('prof-error');
  var successEl = $('prof-success');

  var firstName = $('prof-first-name');
  var lastName = $('prof-last-name');
  if (!firstName || !lastName) { if (errEl) errEl.textContent = 'Form error: profile fields missing'; if (errEl) errEl.style.display = 'block'; return; }
  firstName = firstName.value.trim();
  lastName = lastName.value.trim();
  if (!firstName && !lastName) { if (errEl) errEl.textContent = 'First name or last name is required.'; if (errEl) errEl.style.display = 'block'; return; }
  if (errEl) errEl.style.display = 'none';
  if (successEl) successEl.style.display = 'none';

  var avatarFileInput = $('prof-avatar-file');
  var hasAvatarFile = avatarFileInput && avatarFileInput.files && avatarFileInput.files.length > 0;

  if (hasAvatarFile) {
    var fd = new FormData();
    fd.append('first_name', firstName);
    fd.append('last_name', lastName);
    fd.append('email', $('prof-email').value.trim());
    fd.append('phone', $('prof-phone').value.trim());
    fd.append('avatar', $('prof-avatar').value.trim());
    if ($('prof-bio')) fd.append('bio', $('prof-bio').value.trim());
    fd.append('avatar_file', avatarFileInput.files[0]);

    try {
      var r = await secureFetch(API + 'users.php?action=profile', { method: 'POST', body: fd });
      if (!r.ok) { errEl.textContent = 'Server error (' + r.status + ')'; errEl.style.display = 'block'; return; }
      var d = await r.json();
      if (d.success) {
        successEl.textContent = 'Profile updated!';
        successEl.style.display = 'block';
        if (currentUser) {
          currentUser.avatar = d.avatar || $('prof-avatar').value.trim();
          updateHeaderAvatar();
          showAvatarPreview(currentUser.avatar);
        }
      } else {
        errEl.textContent = d.error || 'Update failed';
        errEl.style.display = 'block';
      }
    } catch(e) { errEl.textContent = 'Connection error: ' + (e.message || e); errEl.style.display = 'block'; }
  } else {
    var data = {
      first_name: firstName,
      last_name: lastName,
      email: $('prof-email').value.trim(),
      phone: $('prof-phone').value.trim()
    };
    if ($('prof-avatar').value) data.avatar = $('prof-avatar').value.trim();
    if ($('prof-bio')) data.bio = $('prof-bio').value.trim();

    try {
      var r = await secureFetch(API + 'users.php?action=profile', {
        method: 'PUT', headers: {'Content-Type':'application/json'},
        body: JSON.stringify(data)
      });
      if (!r.ok) { errEl.textContent = 'Server error (' + r.status + ')'; errEl.style.display = 'block'; return; }
      var d = await r.json();
      if (d.success) {
        successEl.textContent = 'Profile updated!';
        successEl.style.display = 'block';
        if (currentUser) {
          var fullName = [data.first_name, data.last_name].filter(Boolean).join(' ');
          currentUser.name = fullName;
          currentUser.display_name = fullName;
          if (d.avatar) currentUser.avatar = d.avatar;
          updateHeaderAvatar();
          if (d.avatar) showAvatarPreview(d.avatar);
        }
      } else {
        errEl.textContent = d.error || 'Update failed';
        errEl.style.display = 'block';
      }
    } catch(e) { errEl.textContent = 'Connection error: ' + (e.message || e); errEl.style.display = 'block'; }
  }
}
