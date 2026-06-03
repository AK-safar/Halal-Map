/**
 * Registration page functionality
 * Handles user registration form submission
 */

document.addEventListener('DOMContentLoaded', () => {
  const regBtn = document.getElementById('reg-btn');
  const regPass = document.getElementById('reg-pass');

  if (regBtn) {
    regBtn.addEventListener('click', async () => {
      const name = document.getElementById('reg-name').value.trim();
      const email = document.getElementById('reg-email').value.trim();
      const password = document.getElementById('reg-pass').value;
      const msg = document.getElementById('reg-msg');
      
      msg.style.color = '';
      
      if (!name || !email || !password) {
        msg.textContent = 'All fields required';
        msg.style.color = '#ef4444';
        return;
      }
      
      try {
        const r = await fetch('api/users.php', {
          method: 'POST',
          headers: {'Content-Type':'application/json'},
          body: JSON.stringify({name, email, password})
        });
        const d = await r.json();
        
        if (d.success) {
          msg.textContent = 'Registration successful! You can now submit businesses.';
          msg.style.color = '#22c55e';
          document.getElementById('reg-name').value = '';
          document.getElementById('reg-email').value = '';
          document.getElementById('reg-pass').value = '';
        } else {
          msg.textContent = d.error || 'Registration failed';
          msg.style.color = '#ef4444';
        }
      } catch {
        msg.textContent = 'Connection error';
        msg.style.color = '#ef4444';
      }
    });
  }

  if (regPass) {
    regPass.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const regBtn = document.getElementById('reg-btn');
        if (regBtn) regBtn.click();
      }
    });
  }
});
