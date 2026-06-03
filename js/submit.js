'use strict';

document.addEventListener('DOMContentLoaded', () => {
  const submitButton = document.getElementById('sub-btn');
  const messageElement = document.getElementById('sub-msg');

  submitButton?.addEventListener('click', async () => {
    const businessName = document.getElementById('sub-biz').value.trim();
    messageElement.className = 'msg';

    if (!businessName) {
      messageElement.textContent = 'Business name is required';
      messageElement.classList.add('msg-error');
      return;
    }

    submitButton.disabled = true;

    try {
      const response = await fetch('api/submissions.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: businessName,
          submitted_name: document.getElementById('sub-name').value.trim(),
          category: document.getElementById('sub-cat').value,
          subcategory: document.getElementById('sub-sub').value.trim(),
          street: document.getElementById('sub-street').value.trim(),
          house_number: document.getElementById('sub-hnum').value.trim(),
          postal_code: document.getElementById('sub-zip').value.trim(),
          city: document.getElementById('sub-city').value.trim(),
          description: document.getElementById('sub-desc').value.trim(),
          website: document.getElementById('sub-web').value.trim(),
          halal_reason: document.getElementById('sub-halal').value.trim()
        })
      });
      const data = await response.json();
      if (!data.success) {
        messageElement.textContent = data.error || 'Submission failed';
        messageElement.classList.add('msg-error');
        return;
      }

      messageElement.textContent = 'Submission received! Our team will review it shortly.';
      messageElement.classList.add('msg-success');
      document.getElementById('sub-biz').value = '';
      document.getElementById('sub-desc').value = '';
      document.getElementById('sub-web').value = '';
      document.getElementById('sub-halal').value = '';
    } catch (error) {
      messageElement.textContent = 'Connection error';
      messageElement.classList.add('msg-error');
    } finally {
      submitButton.disabled = false;
    }
  });
});
