let currentUser;
let assignees = [];
let activeFilters = {};

document.addEventListener('DOMContentLoaded', async () => {
  currentUser = await SafeTrack.requireAuth();
  if (!currentUser) return;

  if (canManage()) {
    await loadAssignees();
  }

  const form = document.getElementById('filterForm');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    activeFilters = Object.fromEntries(new FormData(form).entries());
    await loadIncidents();
  });

  await loadIncidents();

  const caseId = new URLSearchParams(window.location.search).get('case');
  if (caseId) {
    openDetail(caseId);
  }
});

function canManage() {
  return ['supervisor', 'admin'].includes(currentUser?.role);
}

async function loadAssignees() {
  try {
    const data = await SafeTrack.request('/users/assignees');
    assignees = data.users;
  } catch (error) {
    SafeTrack.showToast(error.message, 'error');
  }
}

async function loadIncidents() {
  const query = SafeTrack.toQuery(activeFilters);
  const endpoint = query ? `/incidents?${query}` : '/incidents';
  const rows = document.getElementById('incidentRows');

  rows.innerHTML = '<tr><td colspan="7">Loading...</td></tr>';

  try {
    const data = await SafeTrack.request(endpoint);
    document.getElementById('resultCount').textContent = `${data.pagination.total} records`;
    renderRows(data.incidents);
  } catch (error) {
    rows.innerHTML = `<tr><td colspan="7">${SafeTrack.escapeHTML(error.message)}</td></tr>`;
  }
}

function renderRows(incidents) {
  const rows = document.getElementById('incidentRows');

  if (!incidents.length) {
    rows.innerHTML = '<tr><td colspan="7"><div class="empty-state">No matching records.</div></td></tr>';
    return;
  }

  rows.innerHTML = incidents
    .map(
      (incident) => `
        <tr>
          <td>
            <strong>${SafeTrack.escapeHTML(incident.caseNumber)}</strong>
            <p class="muted">${SafeTrack.escapeHTML(incident.title)}</p>
          </td>
          <td>${SafeTrack.label(incident.reportType)}</td>
          <td><span class="badge ${incident.severity}">${incident.severity}</span></td>
          <td><span class="badge ${incident.status}">${SafeTrack.label(incident.status)}</span></td>
          <td>${SafeTrack.escapeHTML(incident.department)}</td>
          <td>${SafeTrack.formatDate(incident.createdAt)}</td>
          <td><button class="icon-btn" type="button" data-open-case="${incident._id}">Open</button></td>
        </tr>
      `
    )
    .join('');

  rows.querySelectorAll('[data-open-case]').forEach((button) => {
    button.addEventListener('click', () => openDetail(button.dataset.openCase));
  });
}

async function openDetail(id) {
  const panel = document.getElementById('detailPanel');
  panel.classList.add('open');
  panel.innerHTML = '<div class="empty-state">Loading case...</div>';

  try {
    const { incident } = await SafeTrack.request(`/incidents/${id}`);
    renderDetail(incident);
  } catch (error) {
    panel.innerHTML = `
      <div class="detail-header">
        <h2>Case unavailable</h2>
        <button class="ghost-btn" type="button" data-close-detail>Close</button>
      </div>
      <p>${SafeTrack.escapeHTML(error.message)}</p>
    `;
    panel.querySelector('[data-close-detail]').addEventListener('click', closeDetail);
  }
}

function renderDetail(incident) {
  const panel = document.getElementById('detailPanel');
  const manageMarkup = canManage() ? renderManageForms(incident) : '';

  panel.innerHTML = `
    <div class="detail-header">
      <div>
        <p class="eyebrow">${SafeTrack.escapeHTML(incident.caseNumber)}</p>
        <h2>${SafeTrack.escapeHTML(incident.title)}</h2>
      </div>
      <button class="ghost-btn" type="button" data-close-detail>Close</button>
    </div>

    <div class="button-row">
      <span class="badge ${incident.severity}">${incident.severity}</span>
      <span class="badge ${incident.status}">${SafeTrack.label(incident.status)}</span>
      <span class="badge high">${SafeTrack.label(incident.reportType)}</span>
    </div>

    <p>${SafeTrack.escapeHTML(incident.description)}</p>

    <div class="detail-meta">
      ${metaBox('Location', incident.location)}
      ${metaBox('Department', incident.department)}
      ${metaBox('Incident date', SafeTrack.formatDate(incident.dateOfIncident, true))}
      ${metaBox('Reported by', incident.reportedBy?.name || 'Unknown')}
      ${metaBox('Assigned to', incident.assignedTo?.name || 'Unassigned')}
      ${metaBox('Created', SafeTrack.formatDate(incident.createdAt, true))}
    </div>

    ${textSection('Potential impact', incident.potentialImpact)}
    ${textSection('Immediate action', incident.immediateAction)}
    ${renderEvidence(incident.evidence)}
    ${manageMarkup}
    ${renderActions(incident.correctiveActions)}
    ${renderComments(incident.comments)}
    ${renderTimeline(incident.timeline)}
    ${renderCommentForm(incident)}
  `;

  bindDetailEvents(incident);
}

function metaBox(label, value) {
  return `
    <div class="meta-box">
      <span>${label}</span>
      <strong>${SafeTrack.escapeHTML(value || '-')}</strong>
    </div>
  `;
}

function textSection(title, value) {
  if (!value) return '';
  return `
    <section>
      <h3>${title}</h3>
      <p>${SafeTrack.escapeHTML(value)}</p>
    </section>
  `;
}

function renderManageForms(incident) {
  const statusOptions = ['submitted', 'under_review', 'assigned', 'resolved', 'closed'];
  const severityOptions = ['low', 'medium', 'high', 'critical'];
  const assigneeOptions = assignees
    .map((user) => `<option value="${user._id}" ${incident.assignedTo?._id === user._id ? 'selected' : ''}>${SafeTrack.escapeHTML(user.name)} (${user.role})</option>`)
    .join('');

  return `
    <form id="statusForm" class="inline-form">
      <h3>Review status</h3>
      <div class="two-col">
        <div class="form-field">
          <label for="detailStatus">Status</label>
          <select id="detailStatus" name="status">
            ${statusOptions.map((status) => `<option value="${status}" ${incident.status === status ? 'selected' : ''}>${SafeTrack.label(status)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label for="detailSeverity">Severity</label>
          <select id="detailSeverity" name="severity">
            ${severityOptions.map((severity) => `<option value="${severity}" ${incident.severity === severity ? 'selected' : ''}>${severity}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-field">
        <label for="detailNote">Review note</label>
        <textarea id="detailNote" name="note" rows="3"></textarea>
      </div>
      <button class="primary-btn" type="submit">Save review</button>
    </form>

    <form id="assignForm" class="inline-form">
      <h3>Assignment</h3>
      <div class="form-field">
        <label for="assignedTo">Assignee</label>
        <select id="assignedTo" name="assignedTo" required>
          <option value="">Select assignee</option>
          ${assigneeOptions}
        </select>
      </div>
      <button class="ghost-btn" type="submit">Assign case</button>
    </form>

    <form id="actionForm" class="inline-form">
      <h3>Corrective action</h3>
      <div class="form-field">
        <label for="actionTitle">Action</label>
        <input id="actionTitle" name="title" type="text" required>
      </div>
      <div class="two-col">
        <div class="form-field">
          <label for="actionOwner">Owner</label>
          <input id="actionOwner" name="owner" type="text">
        </div>
        <div class="form-field">
          <label for="actionDueDate">Due date</label>
          <input id="actionDueDate" name="dueDate" type="date">
        </div>
      </div>
      <div class="form-field">
        <label for="actionNotes">Notes</label>
        <textarea id="actionNotes" name="notes" rows="3"></textarea>
      </div>
      <button class="ghost-btn" type="submit">Add action</button>
    </form>
  `;
}

function renderEvidence(evidence = []) {
  if (!evidence.length) return '';

  return `
    <section>
      <h3>Evidence</h3>
      <div class="evidence-list">
        ${evidence
          .map(
            (file) => `
              <a class="evidence-card" href="${file.url}" target="_blank" rel="noreferrer">
                ${SafeTrack.escapeHTML(file.originalName)}
              </a>
            `
          )
          .join('')}
      </div>
    </section>
  `;
}

function renderActions(actions = []) {
  if (!actions.length) return '';

  return `
    <section>
      <h3>Corrective actions</h3>
      <div class="action-list">
        ${actions
          .map(
            (action) => `
              <form class="action-card action-update-form" data-action-id="${action._id}">
                <strong>${SafeTrack.escapeHTML(action.title)}</strong>
                <p class="muted">${SafeTrack.escapeHTML(action.owner || 'No owner')} · ${action.dueDate ? SafeTrack.formatDate(action.dueDate) : 'No due date'}</p>
                <p>${SafeTrack.escapeHTML(action.notes || '')}</p>
                ${
                  canManage()
                    ? `
                      <div class="button-row">
                        <select name="status" aria-label="Action status">
                          ${['open', 'in_progress', 'done', 'overdue'].map((status) => `<option value="${status}" ${action.status === status ? 'selected' : ''}>${SafeTrack.label(status)}</option>`).join('')}
                        </select>
                        <button class="ghost-btn" type="submit">Update</button>
                      </div>
                    `
                    : `<span class="badge ${action.status}">${SafeTrack.label(action.status)}</span>`
                }
              </form>
            `
          )
          .join('')}
      </div>
    </section>
  `;
}

function renderComments(comments = []) {
  if (!comments.length) return '';

  return `
    <section>
      <h3>Comments</h3>
      <div class="comment-list">
        ${comments
          .map(
            (comment) => `
              <div class="comment-card">
                <strong>${SafeTrack.escapeHTML(comment.author?.name || 'User')}</strong>
                <span class="badge ${comment.visibility === 'internal' ? 'medium' : 'active'}">${comment.visibility}</span>
                <p>${SafeTrack.escapeHTML(comment.message)}</p>
              </div>
            `
          )
          .join('')}
      </div>
    </section>
  `;
}

function renderTimeline(timeline = []) {
  if (!timeline.length) return '';

  return `
    <section>
      <h3>Timeline</h3>
      <div class="timeline-list">
        ${[...timeline]
          .reverse()
          .map(
            (item) => `
              <div class="timeline-card">
                <strong>${SafeTrack.escapeHTML(item.event)}</strong>
                <p class="muted">${SafeTrack.label(item.status)} · ${SafeTrack.formatDate(item.createdAt, true)}</p>
                <p>${SafeTrack.escapeHTML(item.note || '')}</p>
              </div>
            `
          )
          .join('')}
      </div>
    </section>
  `;
}

function renderCommentForm(incident) {
  return `
    <form id="commentForm" class="inline-form">
      <h3>Add comment</h3>
      <div class="form-field">
        <label for="commentMessage">Comment</label>
        <textarea id="commentMessage" name="message" rows="3" required></textarea>
      </div>
      ${
        canManage()
          ? `
            <div class="form-field">
              <label for="commentVisibility">Visibility</label>
              <select id="commentVisibility" name="visibility">
                <option value="public">Public</option>
                <option value="internal">Internal</option>
              </select>
            </div>
          `
          : ''
      }
      <button class="primary-btn" type="submit">Post comment</button>
    </form>
  `;
}

function bindDetailEvents(incident) {
  document.querySelector('[data-close-detail]').addEventListener('click', closeDetail);

  const statusForm = document.getElementById('statusForm');
  if (statusForm) {
    statusForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      await submitDetailUpdate(`/incidents/${incident._id}/status`, statusForm, 'PATCH', 'Review saved.');
    });
  }

  const assignForm = document.getElementById('assignForm');
  if (assignForm) {
    assignForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      await submitDetailUpdate(`/incidents/${incident._id}/assign`, assignForm, 'PATCH', 'Case assigned.');
    });
  }

  const actionForm = document.getElementById('actionForm');
  if (actionForm) {
    actionForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      await submitDetailUpdate(`/incidents/${incident._id}/actions`, actionForm, 'POST', 'Action added.');
    });
  }

  document.querySelectorAll('.action-update-form').forEach((form) => {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      await submitDetailUpdate(`/incidents/${incident._id}/actions/${form.dataset.actionId}`, form, 'PATCH', 'Action updated.');
    });
  });

  const commentForm = document.getElementById('commentForm');
  if (commentForm) {
    commentForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      await submitDetailUpdate(`/incidents/${incident._id}/comments`, commentForm, 'POST', 'Comment posted.');
    });
  }
}

async function submitDetailUpdate(path, form, method, successMessage) {
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;

  try {
    const payload = Object.fromEntries(new FormData(form).entries());
    await SafeTrack.request(path, {
      method,
      body: JSON.stringify(payload)
    });
    SafeTrack.showToast(successMessage, 'success');
    await loadIncidents();
    await openDetail(path.split('/')[2]);
  } catch (error) {
    SafeTrack.showToast(error.message, 'error');
  } finally {
    button.disabled = false;
  }
}

function closeDetail() {
  const panel = document.getElementById('detailPanel');
  panel.classList.remove('open');
  panel.innerHTML = '';
}
