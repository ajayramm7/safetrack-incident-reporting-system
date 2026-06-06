document.addEventListener('DOMContentLoaded', async () => {
  const user = await SafeTrack.requireAuth();
  if (!user) return;

  const form = document.getElementById('reportForm');
  const dateInput = document.getElementById('dateOfIncident');
  const departmentInput = document.getElementById('department');
  const evidenceInput = document.getElementById('evidence');
  const filePreview = document.getElementById('filePreview');

  dateInput.value = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  departmentInput.value = user.department || 'General';

  evidenceInput.addEventListener('change', () => {
    filePreview.innerHTML = '';
    [...evidenceInput.files].forEach((file) => {
      const item = document.createElement('span');
      item.className = 'file-pill';
      item.textContent = `${file.name} (${Math.ceil(file.size / 1024)} KB)`;
      filePreview.appendChild(item);
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;

    try {
      const formData = new FormData(form);
      const data = await SafeTrack.request('/incidents', {
        method: 'POST',
        body: formData
      });

      SafeTrack.showToast(data.message, 'success');
      window.location.href = `/incidents.html?case=${data.incident._id}`;
    } catch (error) {
      SafeTrack.showToast(error.message, 'error');
    } finally {
      button.disabled = false;
    }
  });
});
