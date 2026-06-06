document.addEventListener('DOMContentLoaded', () => {
  if (SafeTrack.getToken()) {
    window.location.href = '/dashboard.html';
    return;
  }

  const tabs = document.querySelectorAll('[data-auth-tab]');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const roleSelect = document.getElementById('registerRole');
  const adminCodeField = document.getElementById('adminCodeField');

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      tabs.forEach((item) => item.classList.remove('active'));
      tab.classList.add('active');

      const mode = tab.dataset.authTab;
      loginForm.classList.toggle('active', mode === 'login');
      registerForm.classList.toggle('active', mode === 'register');
    });
  });

  roleSelect.addEventListener('change', () => {
    adminCodeField.classList.toggle('hidden', roleSelect.value !== 'admin');
  });

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = loginForm.querySelector('button[type="submit"]');
    button.disabled = true;

    try {
      const formData = new FormData(loginForm);
      const data = await SafeTrack.request('/auth/login', {
        method: 'POST',
        body: JSON.stringify(Object.fromEntries(formData.entries()))
      });
      SafeTrack.setSession(data.token, data.user);
      window.location.href = '/dashboard.html';
    } catch (error) {
      SafeTrack.showToast(error.message, 'error');
    } finally {
      button.disabled = false;
    }
  });

  registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = registerForm.querySelector('button[type="submit"]');
    button.disabled = true;

    try {
      const formData = new FormData(registerForm);
      const payload = Object.fromEntries(formData.entries());
      const data = await SafeTrack.request('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      if (data.token) {
        SafeTrack.setSession(data.token, data.user);
        window.location.href = '/dashboard.html';
        return;
      }

      SafeTrack.showToast(data.message, 'success');
      document.querySelector('[data-auth-tab="login"]').click();
      registerForm.reset();
      adminCodeField.classList.add('hidden');
    } catch (error) {
      SafeTrack.showToast(error.message, 'error');
    } finally {
      button.disabled = false;
    }
  });
});
