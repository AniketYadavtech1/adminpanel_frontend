(function (global) {
  'use strict';

  const App = (global.NodeBookApp = global.NodeBookApp || {});
  App.Views = App.Views || {};

  const viewState = {
    page: 1,
    limit: 10,
    search: '',
    status: '',
  };

  let searchDebounce = null;

  async function openUserDetailModal(userId) {
    App.UI.openModal({
      title: 'User Details & Notes',
      size: 'lg',
      bodyHtml: App.UI.loadingHtml('Fetching user profile and notes...'),
      footerHtml: `<button type="button" class="btn btn-secondary" id="user-modal-close">Close</button>`,
      onMount: () => {
        document.getElementById('user-modal-close').addEventListener('click', App.UI.closeModal);
      },
    });

    try {
      const [userRes, notesRes] = await Promise.all([
        App.Api.users.getById(userId),
        App.Api.users.getNotes(userId),
      ]);

      const rawUser = App.Format.unwrapPayload(userRes.data);
      const user = rawUser.user || rawUser.data || rawUser;
      const { items: userNotes } = App.Format.extractList(notesRes.data, ['notes', 'items', 'data']);

      const active = App.Format.isActiveFlag(user);
      const name = user.name || user.username || 'Unnamed User';
      const resolvedId = App.Format.getId(user) || userId;

      const modalBody = document.querySelector('#modal-root .modal-body');
      if (!modalBody) return;

      modalBody.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 18px; flex-wrap: wrap;">
          <div class="user-cell">
            <span class="avatar avatar-lg">${App.Format.escapeHtml(App.Format.getInitials(name, user.email))}</span>
            <div>
              <h4 style="font-size: 17px;">${App.Format.escapeHtml(name)}</h4>
              <div class="text-muted" style="font-size: 13px;">${App.Format.escapeHtml(user.email || 'No email')}</div>
            </div>
          </div>
          <span class="badge ${active ? 'badge-success' : 'badge-danger'}">
            <span class="badge-dot"></span> ${active ? 'Active' : 'Inactive'}
          </span>
        </div>

        <div class="detail-grid" style="margin-bottom: 22px;">
          <div class="detail-item">
            <div class="detail-label">User ID</div>
            <div class="detail-value mono" style="font-size: 12px;">${App.Format.escapeHtml(resolvedId)}</div>
          </div>
          <div class="detail-item">
            <div class="detail-label">Created At</div>
            <div class="detail-value">${App.Format.escapeHtml(App.Format.formatDate(user.created_at || user.createdAt))}</div>
          </div>
          <div class="detail-item">
            <div class="detail-label">Total Notes</div>
            <div class="detail-value">${App.Format.formatNumber(userNotes.length)}</div>
          </div>
        </div>

        <h4 style="font-size: 14.5px; margin-bottom: 10px;">User Notes (${userNotes.length})</h4>
        ${
          userNotes.length
            ? `<div class="card" style="overflow: hidden;">
                <div class="table-wrapper">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Title</th>
                        <th>Category</th>
                        <th>Flags</th>
                        <th>Updated</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${userNotes
                        .map((n) => `
                          <tr>
                            <td>
                              <div style="font-weight: 500;">${App.Format.escapeHtml(n.title || 'Untitled')}</div>
                              <div class="text-muted" style="font-size: 12px;">${App.Format.escapeHtml(App.Format.truncate(n.content || '', 65))}</div>
                            </td>
                            <td><span class="badge badge-primary">${App.Format.escapeHtml(n.category || 'General')}</span></td>
                            <td>
                              ${n.is_pinned || n.isPinned ? '<span class="badge badge-warning">Pinned</span> ' : ''}
                              ${n.is_archived || n.isArchived ? '<span class="badge badge-neutral">Archived</span>' : '<span class="badge badge-success">Active</span>'}
                            </td>
                            <td class="text-muted" style="font-size: 12px;">${App.Format.escapeHtml(App.Format.formatDate(n.updated_at || n.updatedAt || n.created_at || n.createdAt, false))}</td>
                          </tr>
                        `)
                        .join('')}
                    </tbody>
                  </table>
                </div>
              </div>`
            : App.UI.emptyStateHtml('No notes found', 'This user has not created any notes yet.', 'notes')
        }
      `;
    } catch (err) {
      const modalBody = document.querySelector('#modal-root .modal-body');
      if (modalBody) {
        modalBody.innerHTML = `<div class="alert alert-danger">${App.Format.escapeHtml(err.message)}</div>`;
      }
    }
  }

  async function handleToggleStatus(user, container) {
    const userId = App.Format.getId(user);
    const currentlyActive = App.Format.isActiveFlag(user);
    const nextStatus = !currentlyActive;
    const actionLabel = nextStatus ? 'Activate' : 'Deactivate';

    const ok = await App.UI.confirmDialog({
      title: `${actionLabel} User`,
      message: `Are you sure you want to ${actionLabel.toLowerCase()} "${user.name || user.email}"?`,
      confirmText: actionLabel,
      confirmVariant: nextStatus ? 'btn-primary' : 'btn-danger',
    });

    if (!ok) return;

    try {
      await App.Api.users.updateStatus(userId, nextStatus);
      App.UI.toast(`User ${nextStatus ? 'activated' : 'deactivated'} successfully.`, 'success');
      loadUsers(container);
    } catch (err) {
      App.UI.toast(err.message, 'error');
    }
  }

  async function handleDeleteUser(user, container) {
    const userId = App.Format.getId(user);
    const ok = await App.UI.confirmDialog({
      title: 'Delete User',
      message: `Permanently delete "${user.name || user.email}" and all associated notes? This action cannot be undone.`,
      confirmText: 'Delete User',
      confirmVariant: 'btn-danger',
    });

    if (!ok) return;

    try {
      await App.Api.users.remove(userId);
      App.UI.toast('User and associated notes deleted.', 'success');
      loadUsers(container);
    } catch (err) {
      App.UI.toast(err.message, 'error');
    }
  }

  async function loadUsers(container) {
    const bodyEl = container.querySelector('#users-table-region');
    if (!bodyEl) return;
    bodyEl.innerHTML = App.UI.loadingHtml('Loading users...');

    try {
      const res = await App.Api.users.list(viewState);
      const { items: users, pagination } = App.Format.extractList(res.data, ['users', 'items', 'data']);

      if (!users.length) {
        bodyEl.innerHTML = App.UI.emptyStateHtml('No users found', 'Try adjusting your search query or status filter.', 'users');
        return;
      }

      bodyEl.innerHTML = `
        <div class="table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>User ID</th>
                <th>Status</th>
                <th>Created</th>
                <th style="text-align: right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${users
                .map((u, idx) => {
                  const active = App.Format.isActiveFlag(u);
                  const id = App.Format.getId(u);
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
                      <td class="mono text-muted" style="font-size: 12px;">${App.Format.escapeHtml(id)}</td>
                      <td>
                        <span class="badge ${active ? 'badge-success' : 'badge-danger'}">
                          <span class="badge-dot"></span> ${active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td class="text-muted" style="font-size: 12.5px;">${App.Format.escapeHtml(App.Format.formatDate(u.created_at || u.createdAt, false))}</td>
                      <td>
                        <div class="table-actions">
                          <button type="button" class="btn btn-secondary btn-sm" data-action="view" data-idx="${idx}" title="View user & notes">
                            ${App.Icons.get('eye')} Details
                          </button>
                          <button
                            type="button"
                            class="btn ${active ? 'btn-danger-soft' : 'btn-success-soft'} btn-sm"
                            data-action="toggle"
                            data-idx="${idx}"
                            title="${active ? 'Deactivate user' : 'Activate user'}"
                          >
                            ${App.Icons.get('power')} ${active ? 'Deactivate' : 'Activate'}
                          </button>
                          <button type="button" class="btn btn-ghost btn-icon text-danger" data-action="delete" data-idx="${idx}" title="Delete user">
                            ${App.Icons.get('trash')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `;

      bodyEl.querySelectorAll('[data-action="view"]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const u = users[Number(btn.dataset.idx)];
          openUserDetailModal(App.Format.getId(u));
        });
      });

      bodyEl.querySelectorAll('[data-action="toggle"]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const u = users[Number(btn.dataset.idx)];
          handleToggleStatus(u, container);
        });
      });

      bodyEl.querySelectorAll('[data-action="delete"]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const u = users[Number(btn.dataset.idx)];
          handleDeleteUser(u, container);
        });
      });

      const pagEl = App.UI.renderPagination(
        pagination || {
          page: viewState.page,
          limit: viewState.limit,
          total: users.length,
          totalPages: 1,
        },
        (nextPage) => {
          viewState.page = nextPage;
          loadUsers(container);
        }
      );
      if (pagEl) bodyEl.appendChild(pagEl);
    } catch (err) {
      bodyEl.innerHTML = `
        <div class="card-body">
          <div class="alert alert-danger">${App.Format.escapeHtml(err.message)}</div>
        </div>
      `;
    }
  }

  function render(container) {
    container.innerHTML = `
      <div class="fade-in">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px; gap: 12px; flex-wrap: wrap;">
          <div>
            <h2 style="font-size: 20px;">Users Management</h2>
            <p class="text-muted" style="font-size: 13px;">Search, inspect user notes, toggle active status, or remove accounts</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="users-refresh-btn">
            ${App.Icons.get('refresh')} Refresh
          </button>
        </div>

        <div class="card">
          <div class="toolbar">
            <div class="toolbar-filters">
              <div class="input-with-icon toolbar-search">
                <span class="input-icon-left">${App.Icons.get('search')}</span>
                <input
                  id="users-search-input"
                  type="search"
                  class="form-control has-left-icon"
                  placeholder="Search name or email..."
                  value="${App.Format.escapeHtml(viewState.search)}"
                />
              </div>

              <select id="users-status-filter" class="form-control toolbar-select">
                <option value="" ${viewState.status === '' ? 'selected' : ''}>All Statuses</option>
                <option value="active" ${viewState.status === 'active' ? 'selected' : ''}>Active</option>
                <option value="inactive" ${viewState.status === 'inactive' ? 'selected' : ''}>Inactive</option>
              </select>

              <select id="users-limit-select" class="form-control toolbar-select" style="min-width: 110px;">
                <option value="10" ${viewState.limit === 10 ? 'selected' : ''}>10 / page</option>
                <option value="20" ${viewState.limit === 20 ? 'selected' : ''}>20 / page</option>
                <option value="50" ${viewState.limit === 50 ? 'selected' : ''}>50 / page</option>
              </select>
            </div>
          </div>

          <div id="users-table-region"></div>
        </div>
      </div>
    `;

    const searchInput = document.getElementById('users-search-input');
    const statusFilter = document.getElementById('users-status-filter');
    const limitSelect = document.getElementById('users-limit-select');

    searchInput.addEventListener('input', () => {
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        viewState.search = searchInput.value.trim();
        viewState.page = 1;
        loadUsers(container);
      }, 320);
    });

    statusFilter.addEventListener('change', () => {
      viewState.status = statusFilter.value;
      viewState.page = 1;
      loadUsers(container);
    });

    limitSelect.addEventListener('change', () => {
      viewState.limit = Number(limitSelect.value) || 10;
      viewState.page = 1;
      loadUsers(container);
    });

    document.getElementById('users-refresh-btn').addEventListener('click', () => loadUsers(container));

    loadUsers(container);
  }

  App.Views.Users = { render };
})(window);
