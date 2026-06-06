document.addEventListener('DOMContentLoaded', async () => {
  const user = await SafeTrack.requireAuth();
  if (!user) return;

  try {
    const data = await SafeTrack.request('/dashboard/overview');
    renderMetrics(data.metrics);
    renderTrend(data.trend);
    renderBreakdown('statusChart', data.breakdowns.status, ['#2563eb', '#f59e0b', '#0f766e', '#15803d', '#64748b']);
    renderBreakdown('severityChart', data.breakdowns.severity, ['#15803d', '#b45309', '#2563eb', '#b91c1c']);
    renderRecent(data.recentIncidents);
    renderDepartments(data.breakdowns.department);
  } catch (error) {
    SafeTrack.showToast(error.message, 'error');
  }
});

function renderMetrics(metrics) {
  document.getElementById('totalReports').textContent = metrics.total;
  document.getElementById('openCases').textContent = metrics.open;
  document.getElementById('criticalCases').textContent = metrics.critical;
  document.getElementById('nearMissCases').textContent = metrics.nearMiss;
  document.getElementById('avgResolution').textContent = `${metrics.averageResolutionHours}h`;
}

function renderTrend(trend) {
  const labels = trend.map((item) => item._id);
  const values = trend.map((item) => item.count);
  const context = document.getElementById('trendChart');

  if (!window.Chart) return;

  new Chart(context, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Reports',
          data: values,
          borderColor: '#0f766e',
          backgroundColor: 'rgba(15, 118, 110, 0.14)',
          fill: true,
          tension: 0.35
        }
      ]
    },
    options: baseChartOptions()
  });
}

function renderBreakdown(canvasId, items, colors) {
  const context = document.getElementById(canvasId);

  if (!window.Chart) return;

  new Chart(context, {
    type: 'doughnut',
    data: {
      labels: items.map((item) => SafeTrack.label(item._id)),
      datasets: [
        {
          data: items.map((item) => item.count),
          backgroundColor: colors
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            boxWidth: 12,
            padding: 16
          }
        }
      }
    }
  });
}

function baseChartOptions() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      }
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          precision: 0
        }
      }
    }
  };
}

function renderRecent(incidents) {
  const list = document.getElementById('recentList');

  if (!incidents.length) {
    list.innerHTML = '<div class="empty-state">No reports yet.</div>';
    return;
  }

  list.innerHTML = incidents
    .map(
      (incident) => `
        <a class="recent-item" href="/incidents.html?case=${incident._id}">
          <div>
            <h3>${SafeTrack.escapeHTML(incident.caseNumber)} - ${SafeTrack.escapeHTML(incident.title)}</h3>
            <p>${SafeTrack.escapeHTML(incident.location)} · ${SafeTrack.formatDate(incident.createdAt)}</p>
          </div>
          <span class="badge ${incident.status}">${SafeTrack.label(incident.status)}</span>
        </a>
      `
    )
    .join('');
}

function renderDepartments(items) {
  const list = document.getElementById('departmentList');

  if (!items.length) {
    list.innerHTML = '<div class="empty-state">No department data.</div>';
    return;
  }

  const max = Math.max(...items.map((item) => item.count), 1);
  list.innerHTML = '';

  items.forEach((item) => {
    const row = document.createElement('div');
    const header = document.createElement('div');
    const name = document.createElement('span');
    const count = document.createElement('span');
    const track = document.createElement('div');
    const fill = document.createElement('div');

    row.className = 'bar-row';
    header.className = 'bar-row-header';
    track.className = 'bar-track';
    fill.className = 'bar-fill';

    name.textContent = item._id || 'Unassigned';
    count.textContent = item.count;
    fill.style.width = `${Math.max((item.count / max) * 100, 6)}%`;

    header.append(name, count);
    track.appendChild(fill);
    row.append(header, track);
    list.appendChild(row);
  });
}
