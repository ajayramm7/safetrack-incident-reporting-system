document.addEventListener('DOMContentLoaded', () => {
  window.location.href = SafeTrack.getToken() ? '/dashboard.html' : '/login.html';
});
