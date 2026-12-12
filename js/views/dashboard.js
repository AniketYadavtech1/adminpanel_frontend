(function (global) {
  'use strict';

  const App = (global.NodeBookApp = global.NodeBookApp || {});
  App.Views = App.Views || {};

  function pickNumber(obj, keys, fallback = 0) {
    if (!obj || typeof obj !== 'object') return fallback;
    for (const k of keys) {
      if (obj[k] !== undefined && obj[k] !== null && !Number.isNaN(Number(obj[k]))) {
        return Number(obj[k]);
      }
    }
    return fallback;
  }

  function normalizeDashboard(raw) {
    const root = raw && raw.data && typeof raw.data === 'object' ? raw.data : raw || {};
    const stats = root.stats || root.summary || root.counts || root;
    const nestedUsers = root.usersStats || root.userStats || stats.users || {};
    const nestedNotes = root.notesStats || root.noteStats || stats.notes || {};

    const totalUsers = pickNumber(
      { ...stats, ...nestedUsers },
      ['totalUsers', 'total_users', 'usersCount', 'total'],
      0
    );
    const activeUsers = pickNumber(
      { ...stats, ...nestedUsers },
      ['activeUsers', 'active_users', 'active', 'activeUsersCount'],
      0
    );
    const totalNotes = pickNumber(
      { ...stats, ...nestedNotes },
      ['totalNotes', 'total_notes', 'notesCount'],
      0
    );
    const pinnedOrArchived = pickNumber(
      { ...stats, ...nestedNotes },
      ['pinnedNotes', 'pinned_notes', 'archivedNotes', 'archived_notes', 'recentNotesCount'],
      null
    );
    const inactiveUsers =
      pickNumber({ ...stats, ...nestedUsers }, ['inactiveUsers', 'inactive_users'], null) ??
      Math.max(0, totalUsers - activeUsers);

    const monthlyRaw =
      root.monthlyUsers ||
      root.monthly_users ||
      root.usersByMonth ||
      root.monthlyStats ||
      root.charts?.monthlyUsers ||
      [];

    const monthlyUsers = Array.isArray(monthlyRaw)
      ? monthlyRaw.map((item) => ({
          label: item.month || item.label || item.name || item._id || '—',
          count: Number(item.count ?? item.users ?? item.total ?? item.value ?? 0),
        }))
      : [];

    const recentUsers = Array.isArray(root.recentUsers || root.recent_users)
      ? root.recentUsers || root.recent_users
      : [];

    const recentNotes = Array.isArray(root.recentNotes || root.recent_notes)
      ? root.recentNotes || root.recent_notes
      : [];

    return {
      totalUsers,
      activeUsers,
      inactiveUsers,
      totalNotes,
      pinnedOrArchived,
      monthlyUsers,
      recentUsers,
      recentNotes,
      raw: root,
    };
  }

  function renderMonthlyChart(monthlyUsers) {
    if (!monthlyUsers.length) {
      return App.UI.emptyStateHtml('No monthly trend data', 'Monthly user registration metrics will appear here once returned by the API.', 'activity');
    }

    const maxVal = Math.max(1, ...monthlyUsers.map((m) => m.count));

    const barsHtml = monthlyUsers
      .map((m) => {
        const pct = Math.max(4, Math.round((m.count / maxVal) * 100));
        return `
          <div class="bar-col" title="${App.Format.escapeHtml(m.label)}: ${m.count}">
            <span class="bar-value">${App.Format.formatNumber(m.count)}</span>
            <div class="bar-fill" style="height: ${pct}%;"></div>
          </div>
        `;
      })
      .join('');

    const labelsHtml = monthlyUsers
      .map((m) => `<div class="bar-label" title="${App.Format.escapeHtml(m.label)}">${App.Format.escapeHtml(m.label)}</div>`)
      .join('');

    return `
      <div class="chart-container">
        <div class="bar-chart">${barsHtml}</div>
        <div class="bar-labels">${labelsHtml}</div>
      </div>
    `;
  }

  async function render(container) {
    container.innerHTML = App.UI.loadingHtml('Loading dashboard analytics...');

    try {
      const res = await App.Api.dashboard.getStats();
      const data = normalizeDashboard(res.data);

      container.innerHTML = `
        <div class="fade-in">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px; gap: 12px; flex-wrap: wrap;">
            <div>
              <h2 style="font-size: 20px;">Platform Overview</h2>
              <p class="text-muted" style="font-size: 13px;">Real-time metrics from <span class="mono">/api/admin/dashboard</span></p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="dash-refresh-btn">
              ${App.Icons.get('refresh')} Refresh
            </button>
          </div>

          <div class="stats-grid">
            <div class="stat-card">
              <div>
                <div class="stat-label">Total Users</div>
                <div class="stat-value">${App.Format.formatNumber(data.totalUsers)}</div>
                <div class="stat-hint">${App.Format.formatNumber(data.inactiveUsers)} inactive accounts</div>
              </div>
              <div class="stat-icon" style="background: var(--primary-soft); color: var(--primary-text);">
                ${App.Icons.get('users')}
              </div>
            </div>

            <div class="stat-card">
              <div>
                <div class="stat-label">Active Users</div>
                <div class="stat-value">${App.Format.formatNumber(data.activeUsers)}</div>
                <div class="stat-hint">${data.totalUsers ? Math.round((data.activeUsers / data.totalUsers) * 100) : 0}% of total users</div>
              </div>
              <div class="stat-icon" style="background: var(--success-soft); color: var(--success-text);">
                ${App.Icons.get('check')}
              </div>
            </div>

            <div class="stat-card">
              <div>
                <div class="stat-label">Total Notes</div>
                <div class="stat-value">${App.Format.formatNumber(data.totalNotes)}</div>
                <div class="stat-hint">${data.pinnedOrArchived !== null ? `${App.Format.formatNumber(data.pinnedOrArchived)} highlighted` : 'Across all user accounts'}</div>
              </div>
              <div class="stat-icon" style="background: var(--info-soft); color: var(--info-text);">
                ${App.Icons.get('notes')}
              </div>
            </div>

            <div class="stat-card">
              <div>
                <div class="stat-label">Monthly Cohort Points</div>
                <div class="stat-value">${App.Format.formatNumber(data.monthlyUsers.length)}</div>
                <div class="stat-hint">Response in ${res.latencyMs}ms</div>
              </div>
              <div class="stat-icon" style="background: var(--warning-soft); color: var(--warning-text);">
                ${App.Icons.get('activity')}
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Monthly User Registrations</div>
                <div class="card-subtitle">Growth breakdown reported by the backend</div>
              </div>
            </div>
            <div class="card-body">
              ${renderMonthlyChart(data.monthlyUsers)}
            </div>
          </div>

          <div class="dashboard-grid-2">
            <div class="card">
              <div class="card-header">
                <div>
                  <div class="card-title">Recent Users</div>
                  <div class="card-subtitle">Latest registered accounts</div>
                </div>
                <button type="button" class="btn btn-ghost btn-sm" id="dash-goto-users">View All</button>
              </div>
              <div class="table-wrapper">
                ${
                  data.recentUsers.length
                    ? `<table class="data-table">
                        <thead>
                          <tr>
                            <th>User</th>
                            <th>Status</th>
                            <th>Joined</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${data.recentUsers
                            .map((u) => {
                              const active = App.Format.isActiveFlag(u);
                              const name = u.name || u.username || 'Unnamed';
                              return `
                                <tr>
                                  <td>
                                    <div class="user-cell">
                                      <span class="avatar">${App.Format.escapeHtml(App.Format.getInitials(name, u.email))}</span>
                                      <div style="min-width: 0;">
                                        <div class="truncate" style="font-weight: 500;">${App.Format.escapeHtml(name)}</div>
                                        <div class="truncate text-muted" style="font-size: 12px;">${App.Format.escapeHtml(u.email || '')}</div>
                                      </div>
                                    </div>
                                  </td>
                                  <td>
                                    <span class="badge ${active ? 'badge-success' : 'badge-danger'}">
                                      <span class="badge-dot"></span> ${active ? 'Active' : 'Inactive'}
                                    </span>
                                  </td>
                                  <td class="text-muted" style="font-size: 12.5px;">${App.Format.escapeHtml(App.Format.formatDate(u.created_at || u.createdAt, false))}</td>
                                </tr>
                              `;
                            })
                            .join('')}
                        </tbody>
                      </table>`
                    : App.UI.emptyStateHtml('No recent users', 'No recent user records were returned.', 'users')
                }
              </div>
            </div>

            <div class="card">
              <div class="card-header">
                <div>
                  <div class="card-title">Recent Notes</div>
                  <div class="card-subtitle">Latest notes created across users</div>
                </div>
                <button type="button" class="btn btn-ghost btn-sm" id="dash-goto-notes">View All</button>
              </div>
              <div class="table-wrapper">
                ${
                  data.recentNotes.length
                    ? `<table class="data-table">
                        <thead>
                          <tr>
                            <th>Title</th>
                            <th>Category</th>
                            <th>Updated</th>
                          </tr>
                        </thead>
                        <tbody>
                          ${data.recentNotes
                            .map((n) => `
                              <tr>
                                <td>
                                  <div style="font-weight: 500;">${App.Format.escapeHtml(App.Format.truncate(n.title || 'Untitled', 40))}</div>
                                  <div class="text-muted" style="font-size: 12px;">${App.Format.escapeHtml(n.user?.name || n.owner?.name || n.user?.email || n.owner?.email || '')}</div>
                                </td>
                                <td>
                                  <span class="badge badge-primary">${App.Format.escapeHtml(n.category || 'General')}</span>
                                </td>
                                <td class="text-muted" style="font-size: 12.5px;">${App.Format.escapeHtml(App.Format.formatDate(n.updated_at || n.updatedAt || n.created_at || n.createdAt, false))}</td>
                              </tr>
                            `)
                            .join('')}
                        </tbody>
                      </table>`
                    : App.UI.emptyStateHtml('No recent notes', 'No recent note records were returned.', 'notes')
                }
              </div>
            </div>
          </div>
        </div>
      `;

      document.getElementById('dash-refresh-btn').addEventListener('click', () => render(container));
      document.getElementById('dash-goto-users').addEventListener('click', () => App.Router.navigate('users'));
      document.getElementById('dash-goto-notes').addEventListener('click', () => App.Router.navigate('notes'));
    } catch (err) {
      container.innerHTML = `
        <div class="card fade-in">
          <div class="card-body">
            <div class="alert alert-danger" style="margin-bottom: 14px;">
              Failed to load dashboard statistics: ${App.Format.escapeHtml(err.message)}
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="dash-retry-btn">Retry</button>
          </div>
        </div>
      `;
      document.getElementById('dash-retry-btn').addEventListener('click', () => render(container));
    }
  }

  App.Views.Dashboard = { render };
})(window);
