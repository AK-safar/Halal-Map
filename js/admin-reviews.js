'use strict';

async function loadReviews() {
  try {
    const [r1, r2] = await Promise.all([
      fetch(API + 'reviews.php'),
      fetch(API + 'business-feedback.php?all=1')
    ]);
    const reviews = await r1.json();
    const feedback = await r2.json();
    const fbReviews = (Array.isArray(feedback) ? feedback : []).map(f => ({
      id: f.id,
      business_id: f.business_id,
      user_name: f.user_name,
      rating: f.rating,
      comment: f.comment || '',
      status: f.approved ? 'approved' : 'pending',
      source: 'feedback',
      created_at: f.created_at
    }));
    allReviews = [...(Array.isArray(reviews) ? reviews : []), ...fbReviews];
    allReviews.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  } catch { allReviews = []; }
  renderReviewsTable();
}
function renderReviewsTable() {
  const tbody = document.getElementById('reviews-table-body');
  const empty = document.getElementById('reviews-empty');
  if (allReviews.length === 0) { tbody.innerHTML = ''; empty.style.display = 'block'; return; }
  empty.style.display = 'none';

  let filtered = [...allReviews];

  // Status filter
  const statusFilter = document.getElementById('reviews-status-filter')?.value || 'all';
  if (statusFilter !== 'all') filtered = filtered.filter(r => r.status === statusFilter);

  // Search
  const search = (document.getElementById('reviews-search')?.value || '').toLowerCase();
  if (search) filtered = filtered.filter(r =>
    (r.business_id || '').toLowerCase().includes(search) ||
    (r.user_name || '').toLowerCase().includes(search) ||
    (r.comment || r.text || '').toLowerCase().includes(search)
  );

  tbody.innerHTML = filtered.map(r => {
    const isFb = r.source === 'feedback';
    return `<tr>
      <td style="font-size:11px;">${esc(r.business_id)}</td>
      <td>${esc(r.user_name)}</td>
      <td>${'★'.repeat(Math.round(r.rating))} ${r.rating}</td>
      <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(r.comment || r.text || '')}</td>
      <td><span class="status-badge status-${r.status}">${r.status}${isFb ? ' (fb)' : ''}</span></td>
      <td class="actions-cell">
        ${!isFb && r.status !== 'approved' ? `<button class="btn btn-sm btn-success" onclick="approveReview('${r.id}')">Approve</button>` : ''}
        ${!isFb && r.status !== 'rejected' ? `<button class="btn btn-sm btn-danger" onclick="rejectReview('${r.id}')">Reject</button>` : ''}
        ${!isFb ? `<button class="btn btn-sm" onclick="editReview('${r.id}')">Edit</button>` : ''}
        <button class="btn btn-sm btn-danger" onclick="deleteReview('${r.id}')">Del</button>
      </td>
    </tr>`;
  }).join('');
}

async function approveReview(id) {
  await secureFetch(API + 'reviews.php', { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify({id, status:'approved'}) });
  loadReviews();
}
async function rejectReview(id) {
  await secureFetch(API + 'reviews.php', { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify({id, status:'rejected'}) });
  loadReviews();
}
async function deleteReview(id) {
  if (!confirm('Delete this review?')) return;
  const rev = allReviews.find(r => r.id === id);
  const endpoint = rev && rev.source === 'feedback' ? API + 'business-feedback.php' : API + 'reviews.php';
  await secureFetch(endpoint, { method: 'DELETE', headers: {'Content-Type':'application/json'}, body: JSON.stringify({id}) });
  loadReviews();
}
function editReview(id) {
  const rev = allReviews.find(r => r.id === id);
  if (!rev) return;
  const overlay = document.getElementById('modal-overlay');
  const content = document.getElementById('modal-content');
  content.innerHTML = `
    <h2>Edit Review</h2>
    <label>User Name</label>
    <input id="er-name" value="${esc(rev.user_name)}" />
    <label>Rating (1-5)</label>
    <input id="er-rating" type="number" min="1" max="5" step="1" value="${rev.rating}" />
    <label>Comment</label>
    <textarea id="er-comment">${esc(rev.comment || rev.text || '')}</textarea>
    <label>Status</label>
    <select id="er-status">
      <option value="approved" ${rev.status === 'approved' ? 'selected' : ''}>Approved</option>
      <option value="pending" ${rev.status === 'pending' ? 'selected' : ''}>Pending</option>
      <option value="rejected" ${rev.status === 'rejected' ? 'selected' : ''}>Rejected</option>
    </select>
    <div class="modal-actions">
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveReviewEdit('${id}')">Save</button>
    </div>
  `;
  overlay.classList.add('open');
}
async function saveReviewEdit(id) {
  const data = {
    id,
    user_name: document.getElementById('er-name').value.trim(),
    rating: parseInt(document.getElementById('er-rating').value),
    comment: document.getElementById('er-comment').value.trim(),
    status: document.getElementById('er-status').value
  };
  await secureFetch(API + 'reviews.php', { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(data) });
  closeModal();
  loadReviews();
}
