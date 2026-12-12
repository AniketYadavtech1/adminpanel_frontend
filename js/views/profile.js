(function (global) {
  'use strict';

  const App = (global.NodeBookApp = global.NodeBookApp || {});
  App.Views = App.Views || {};

  async function render(container) {
    container.innerHTML = App.UI.loadingHtml('Loading admin profile...');

    let admin = App.Store.getAdmin() || {};
    let loadError = '';

    try {
      const res = await App.Api.auth.profile();
      const raw = App.Format.unwrapPayload(res.data);
      const resolved = raw.admin || raw.user || raw.data || raw;
      if (resolved && typeof resolved === 'object') {
        admin = resolved;
        App.Store.setAdmin(resolved);
      }
    } catch (err) {
      loadError = err.message;
    }

    const active = App.Format.isActiveFlag(admin);
    const name = admin.name || 'Administrator';
    const role = admin.role || 'admin';

    container.innerHTML = `
      <div class="fade-in">
        <div style="margin-bottom: 18px;">
          <h2 style="font-size: 20px;">Profile &amp; Security</h2>
          <p class="text-muted" style="font-size: 13px;">Inspect your account profile and update your administrator password</p>
        </div>

        ${
          loadError
            ? `<div class="alert alert-warning" style="margin-bottom: 18px;">
                Could not refresh profile from server (${App.Format.escapeHtml(loadError)}). Showing cached session data.
              </div>`
            : ''
        }

        <div class="profile-grid">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Admin Profile</div>
                <div class="card-subtitle">Fetched from <span class="mono">/api/admin/auth/profile</span></div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" id="profile-refresh-btn">
                ${App.Icons.get('refresh')} Refresh
              </button>
            </div>
            <div class="card-body">
              <div class="user-cell" style="margin-bottom: 20px;">
                <span class="avatar avatar-lg">${App.Format.escapeHtml(App.Format.getInitials(name, admin.email))}</span>
                <div>
                  <h3 style="font-size: 18px;">${App.Format.escapeHtml(name)}</h3>
                  <div class="text-muted">${App.Format.escapeHtml(admin.email || '—')}</div>
                </div>
              </div>

              <div class="detail-grid">
                <div class="detail-item">
                  <div class="detail-label">Admin ID</div>
                  <div class="detail-value mono" style="font-size: 12px;">${App.Format.escapeHtml(App.Format.getId(admin) || '—')}</div>
                </div>
                <div class="detail-item">
                  <div class="detail-label">Role</div>
                  <div class="detail-value">
                    <span class="badge ${String(role).toLowerCase() === 'super_admin' ? 'badge-primary' : 'badge-neutral'}">
                      ${App.Format.escapeHtml(role)}
                    </span>
                  </div>
                </div>
                <div class="detail-item">
                  <div class="detail-label">Account Status</div>
                  <div class="detail-value">
                    <span class="badge ${active ? 'badge-success' : 'badge-danger'}">
                      <span class="badge-dot"></span> ${active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
                <div class="detail-item">
                  <div class="detail-label">Created At</div>
                  <div class="detail-value">${App.Format.escapeHtml(App.Format.formatDate(admin.created_at || admin.createdAt))}</div>
                </div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Change Password</div>
                <div class="card-subtitle">Updates credentials via <span class="mono">PUT /api/admin/auth/change-password</span></div>
              </div>
            </div>
            <div class="card-body">
              <div id="cp-feedback" class="hidden" style="margin-bottom: 14px;"></div>

              <form id="change-password-form">
                <div class="form-group">
                  <label class="form-label" for="cp-current">Current Password</label>
                  <input id="cp-current" type="password" class="form-control" placeholder="Enter current password" required />
                </div>

                <div class="form-group">
                  <label class="form-label" for="cp-new">New Password</label>
                  <input id="cp-new" type="password" class="form-control" placeholder="Enter new password" minlength="6" required />
                </div>

                <div class="form-group">
                  <label class="form-label" for="cp-confirm">Confirm New Password</label>
                  <input id="cp-confirm" type="password" class="form-control" placeholder="Re-enter new password" minlength="6" required />
                </div>

                <button type="submit" class="btn btn-primary" id="cp-submit-btn">
                  Update Password
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('profile-refresh-btn').addEventListener('click', () => render(container));

    document.getElementById('change-password-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const feedback = document.getElementById('cp-feedback');
      const submitBtn = document.getElementById('cp-submit-btn');
      const currentPassword = document.getElementById('cp-current').value;
      const newPassword = document.getElementById('cp-new').value;
      const confirmPassword = document.getElementById('cp-confirm').value;

      feedback.className = 'hidden';
      feedback.textContent = '';

      if (newPassword !== confirmPassword) {
        feedback.className = 'alert alert-danger';
        feedback.textContent = 'New password and confirmation do not match.';
        return;
      }

      if (newPassword.length < 6) {
        feedback.className = 'alert alert-danger';
        feedback.textContent = 'New password must be at least 6 characters.';
        return;
      }

      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span class="spinner"></span> Updating...';

      try {
        await App.Api.auth.changePassword({ currentPassword, newPassword });
        document.getElementById('change-password-form').reset();
        App.UI.toast('Password changed successfully.', 'success');
        feedback.className = 'alert alert-info';
        feedback.textContent = 'Your password has been updated.';
      } catch (err) {
        feedback.className = 'alert alert-danger';
        feedback.textContent = err.message;
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Update Password';
      }
    });
  }

  App.Views.Profile = { render };
})(window);
