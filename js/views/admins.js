(function (global) {
  'use strict';

  const App = (global.NodeBookApp = global.NodeBookApp || {});
  App.Views = App.Views || {};

  function openCreateAdminModal(container) {
    App.UI.openModal({
      title: 'Create Admin Account',
      size: 'md',
      bodyHtml: `
        <div id="create-admin-error" class="alert alert-danger hidden" style="margin-bottom: 14px;"></div>
        <form id="create-admin-form">
          <div class="form-group">
            <label class="form-label" for="admin-name">Full Name</label>
            <input id="admin-name" type="text" class="form-control" placeholder="New Admin" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="admin-email">Email Address</label>
            <input id="admin-email" type="email" class="form-control" placeholder="newadmin@example.com" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="admin-password">Password</label>
            <input id="admin-password" type="password" class="form-control" placeholder="StrongPass123" minlength="6" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="admin-role">Role</label>
            <select id="admin-role" class="form-control">
              <option value="admin">admin</option>
              <option value="super_admin">super_admin</option>
            </select>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="create-admin-cancel">Cancel</button>
        <button type="submit" form="create-admin-form" class="btn btn-primary" id="create-admin-submit">Create Admin</button>
      `,
      onMount: () => {
        document.getElementById('create-admin-cancel').addEventListener('click', App.UI.closeModal);

        document.getElementById('create-admin-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const errBox = document.getElementById('create-admin-error');
          const submitBtn = document.getElementById('create-admin-submit');
          errBox.classList.add('hidden');

          const payload = {
            name: document.getElementById('admin-name').value.trim(),
            email: document.getElementById('admin-email').value.trim(),
            password: document.getElementById('admin-password').value,
            role: document.getElementById('admin-role').value,
          };

          if (!payload.name || !payload.email || !payload.password) {
            errBox.textContent = 'Name, email, and password are required.';
            errBox.classList.remove('hidden');
            return;
          }

          submitBtn.disabled = true;
          submitBtn.innerHTML = '<span class="spinner"></span> Creating...';

          try {
            await App.Api.admins.create(payload);
            App.UI.closeModal();
            App.UI.toast(`Admin account "${payload.name}" created.`, 'success');
            loadAdmins(container);
          } catch (err) {
            errBox.textContent = err.message;
            errBox.classList.remove('hidden');
            submitBtn.disabled = false;
            submitBtn.textContent = 'Create Admin';
          }
        });
      },
    });
  }

  async function handleToggleAdminStatus(admin, container) {
    const adminId = App.Format.getId(admin);
    const currentlyActive = App.Format.isActiveFlag(admin);
    const nextStatus = !currentlyActive;
    const actionLabel = nextStatus ? 'Activate' : 'Deactivate';

    const ok = await App.UI.confirmDialog({
      title: `${actionLabel} Admin`,
      message: `Are you sure you want to ${actionLabel.toLowerCase()} admin "${admin.name || admin.email}"?`,
      confirmText: actionLabel,
      confirmVariant: nextStatus ? 'btn-primary' : 'btn-danger',
    });

    if (!ok) return;

    try {
      await App.Api.admins.updateStatus(adminId, nextStatus);
      App.UI.toast(`Admin ${nextStatus ? 'activated' : 'deactivated'} successfully.`, 'success');
      loadAdmins(container);
    } catch (err) {
      App.UI.toast(err.message, 'error');
    }
  }

  async function loadAdmins(container) {
    const bodyEl = container.querySelector('#admins-table-region');
    if (!bodyEl) return;
    bodyEl.innerHTML = App.UI.loadingHtml('Loading admin accounts...');

    try {
      const res = await App.Api.admins.list();
      const { items: admins } = App.Format.extractList(res.data, ['admins', 'items', 'data']);
      const currentAdmin = App.Store.getAdmin();
      const currentAdminId = App.Format.getId(currentAdmin);

      if (!admins.length) {
        bodyEl.innerHTML = App.UI.emptyStateHtml('No admin accounts found', 'Create a new admin using the button above.', 'shield');
        return;
      }

      bodyEl.innerHTML = `
        <div class="table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>Admin</th>
                <th>Role</th>
                <th>Status</th>
                <th>Created</th>
                <th style="text-align: right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${admins
                .map((a, idx) => {
                  const id = App.Format.getId(a);
                  const active = App.Format.isActiveFlag(a);
                  const role = String(a.role || 'admin');
                  const isSuper = role.toLowerCase() === 'super_admin';
                  const isSelf =
                    (currentAdminId && id && String(currentAdminId) === String(id)) ||
                    (currentAdmin?.email && a.email && currentAdmin.email === a.email);

                  return `
                    <tr>
                      <td>
                        <div class="user-cell">
                          <span class="avatar">${App.Format.escapeHtml(App.Format.getInitials(a.name, a.email))}</span>
                          <div style="min-width: 0;">
                            <div class="truncate" style="font-weight: 500;">
                              ${App.Format.escapeHtml(a.name || 'Admin')}
                              ${isSelf ? '<span class="badge badge-info" style="margin-left: 6px;">You</span>' : ''}
                            </div>
                            <div class="truncate text-muted" style="font-size: 12px;">${App.Format.escapeHtml(a.email || '')}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span class="badge ${isSuper ? 'badge-primary' : 'badge-neutral'}">
                          ${App.Format.escapeHtml(role)}
                        </span>
                      </td>
                      <td>
                        <span class="badge ${active ? 'badge-success' : 'badge-danger'}">
                          <span class="badge-dot"></span> ${active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td class="text-muted" style="font-size: 12.5px;">${App.Format.escapeHtml(App.Format.formatDate(a.created_at || a.createdAt, false))}</td>
                      <td>
                        <div class="table-actions">
                          <button
                            type="button"
                            class="btn ${active ? 'btn-danger-soft' : 'btn-success-soft'} btn-sm"
                            data-action="toggle"
                            data-idx="${idx}"
                            ${isSelf ? 'disabled title="You cannot deactivate your own account"' : ''}
                          >
                            ${App.Icons.get('power')} ${active ? 'Deactivate' : 'Activate'}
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

      bodyEl.querySelectorAll('[data-action="toggle"]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const admin = admins[Number(btn.dataset.idx)];
          handleToggleAdminStatus(admin, container);
        });
      });
    } catch (err) {
      const isForbidden = err.status === 403;
      bodyEl.innerHTML = `
        <div class="card-body">
          <div class="alert ${isForbidden ? 'alert-warning' : 'alert-danger'}">
            ${
              isForbidden
                ? 'Access denied: Admin Management endpoints require the super_admin role.'
                : App.Format.escapeHtml(err.message)
            }
          </div>
        </div>
      `;
    }
  }

  function render(container) {
    const isSuperAdmin = App.Store.isSuperAdmin();

    container.innerHTML = `
      <div class="fade-in">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px; gap: 12px; flex-wrap: wrap;">
          <div>
            <h2 style="font-size: 20px;">Admin Management</h2>
            <p class="text-muted" style="font-size: 13px;">Manage administrator accounts and active statuses (requires <span class="mono">super_admin</span>)</p>
          </div>
          <div style="display: flex; gap: 8px;">
            <button type="button" class="btn btn-secondary btn-sm" id="admins-refresh-btn">
              ${App.Icons.get('refresh')} Refresh
            </button>
            <button type="button" class="btn btn-primary btn-sm" id="admins-create-btn" ${!isSuperAdmin ? 'title="Requires super_admin role"' : ''}>
              ${App.Icons.get('plus')} Create Admin
            </button>
          </div>
        </div>

        ${
          !isSuperAdmin
            ? `<div class="alert alert-warning" style="margin-bottom: 16px;">
                Your current role is <strong>${App.Format.escapeHtml(App.Store.getAdmin()?.role || 'admin')}</strong>. Only <span class="mono">super_admin</span> accounts are authorized to list, create, or modify other admins.
              </div>`
            : ''
        }

        <div class="card">
          <div id="admins-table-region"></div>
        </div>
      </div>
    `;

    document.getElementById('admins-refresh-btn').addEventListener('click', () => loadAdmins(container));
    document.getElementById('admins-create-btn').addEventListener('click', () => openCreateAdminModal(container));

    loadAdmins(container);
  }

  App.Views.Admins = { render };
})(window);
