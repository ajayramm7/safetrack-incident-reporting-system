let adminUser;
let userFilters = {};

document.addEventListener('DOMContentLoaded', async () => {
  adminUser = await SafeTrack.requireAuth(['admin']);
  if (!adminUser) return;

  const form = document.getElementById('userFilterForm');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    userFilters = Object.fromEntries(new FormData(form).entries());
    await loadUsers();
  });

  await loadUsers();
});

async function loadUsers() {
  const query = SafeTrack.toQuery(userFilters);
  const endpoint = query ? `/users?${query}` : '/users';
  const list = document.getElementById('userList');
  list.innerHTML = '<div class="empty-state">Loading users...</div>';

  try {
    const data = await SafeTrack.request(endpoint);
    document.getElementById('userCount').textContent = `${data.users.length} users`;
    renderUsers(data.users);
  } catch (error) {
    list.innerHTML = `<div class="empty-state">${SafeTrack.escapeHTML(error.message)}</div>`;
  }
}

function renderUsers(users) {
  const list = document.getElementById('userList');

  if (!users.length) {
    list.innerHTML = '<div class="empty-state">No users found.</div>';
    return;
  }

  list.innerHTML = users
    .map(
      (user) => `
        <article class="user-item">
          <div>
            <h3>${SafeTrack.escapeHTML(user.name)}</h3>
            <p>${SafeTrack.escapeHTML(user.email)} · ${SafeTrack.escapeHTML(user.department || 'General')}</p>
            <div class="button-row">
              <span class="badge ${user.role === 'admin' ? 'high' : user.role === 'supervisor' ? 'medium' : 'active'}">${user.role}</span>
              <span class="badge ${user.status}">${user.status}</span>
            </div>
          </div>
          <div class="button-row">
            ${statusButton(user, 'active', 'Approve')}
            ${statusButton(user, 'inactive', 'Deactivate')}
            ${statusButton(user, 'rejected', 'Reject')}
          </div>
        </article>
      `
    )
    .join('');

  list.querySelectorAll('[data-user-status]').forEach((button) => {
    button.addEventListener('click', () => updateUserStatus(button.dataset.userId, button.dataset.userStatus));
  });
}

function statusButton(user, status, label) {
  if (user.status === status) return '';
  if (user._id === adminUser._id && status !== 'active') return '';

  const className = status === 'rejected' ? 'danger-btn' : 'ghost-btn';
  return `<button class="${className}" type="button" data-user-id="${user._id}" data-user-status="${status}">${label}</button>`;
}

async function updateUserStatus(userId, status) {
  try {
    await SafeTrack.request(`/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
    SafeTrack.showToast('User updated.', 'success');
    await loadUsers();
  } catch (error) {
    SafeTrack.showToast(error.message, 'error');
  }
}
