(function initSafeTrack() {
  const tokenKey = 'safetrack_token';
  const userKey = 'safetrack_user';

  function getToken() {
    return localStorage.getItem(tokenKey);
  }

  function setSession(token, user) {
    localStorage.setItem(tokenKey, token);
    localStorage.setItem(userKey, JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem(tokenKey);
    localStorage.removeItem(userKey);
  }

  function getStoredUser() {
    try {
      return JSON.parse(localStorage.getItem(userKey) || 'null');
    } catch (error) {
      return null;
    }
  }

  async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    const token = getToken();

    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(`/api${path}`, {
      ...options,
      headers
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await response.json() : {};

    if (!response.ok) {
      if (response.status === 401) {
        clearSession();
      }

      const details = data.errors?.map((error) => `${error.field}: ${error.message}`).join(', ');
      throw new Error(details || data.message || 'Request failed.');
    }

    return data;
  }

  async function requireAuth(allowedRoles) {
    if (!getToken()) {
      window.location.href = '/login.html';
      return null;
    }

    try {
      const { user } = await request('/auth/me');
      localStorage.setItem(userKey, JSON.stringify(user));

      if (allowedRoles && !allowedRoles.includes(user.role)) {
        showToast('You do not have access to that page.', 'error');
        window.location.href = '/dashboard.html';
        return null;
      }

      mountLayout(user);
      return user;
    } catch (error) {
      clearSession();
      window.location.href = '/login.html';
      return null;
    }
  }

  function mountLayout(user) {
    const name = document.getElementById('userName');
    const role = document.getElementById('userRole');
    const initials = document.getElementById('userInitials');

    if (name) name.textContent = user.name;
    if (role) role.textContent = user.role;
    if (initials) initials.textContent = getInitials(user.name);

    document.querySelectorAll('[data-admin-only]').forEach((element) => {
      element.classList.toggle('hidden', user.role !== 'admin');
    });

    document.querySelectorAll('[data-logout]').forEach((button) => {
      button.addEventListener('click', () => {
        clearSession();
        window.location.href = '/login.html';
      });
    });

    const current = location.pathname.replace('/', '').replace('.html', '') || 'dashboard';
    document.querySelectorAll('[data-nav]').forEach((link) => {
      link.classList.toggle('active', link.dataset.nav === current);
    });
  }

  function getInitials(name = '') {
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'ST';
  }

  function showToast(message, type = 'info') {
    let container = document.querySelector('.toast-container');

    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => toast.remove(), 4200);
  }

  function formatDate(value, includeTime = false) {
    if (!value) return '-';
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return '-';
    }

    return date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: includeTime ? '2-digit' : undefined,
      minute: includeTime ? '2-digit' : undefined
    });
  }

  function label(value = '') {
    return String(value).replaceAll('_', ' ');
  }

  function escapeHTML(value = '') {
    return String(value).replace(/[&<>"']/g, (char) => {
      const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
      };
      return map[char];
    });
  }

  function toQuery(params) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        query.set(key, value);
      }
    });
    return query.toString();
  }

  window.SafeTrack = {
    request,
    requireAuth,
    setSession,
    clearSession,
    getToken,
    getStoredUser,
    showToast,
    formatDate,
    label,
    escapeHTML,
    toQuery
  };
})();
