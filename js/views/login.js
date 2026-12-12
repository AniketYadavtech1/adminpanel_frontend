(function (global) {
  'use strict';

  const App = (global.NodeBookApp = global.NodeBookApp || {});
  App.Views = App.Views || {};

  function extractAuthSession(payload) {
    const root = payload || {};
    const inner = root.data && typeof root.data === 'object' ? root.data : root;
    const token =
      inner.token ||
      inner.accessToken ||
      inner.jwt ||
      root.token ||
      root.accessToken ||
      '';
    const admin =
      inner.admin ||
      inner.user ||
      root.admin ||
      root.user ||
      (inner.email ? inner : null);
    return { token, admin };
  }

  function render(container, onLoginSuccess) {
    const currentBase = App.Store.getBaseUrl();
    const envs = App.Config.ENVIRONMENTS;

    container.innerHTML = `
      <div class="auth-screen fade-in">
        <div class="auth-hero">
          <div class="auth-brand">
            <span class="brand-mark">NB</span>
            <span>NodeBook Admin</span>
          </div>

          <div class="auth-hero-content">
            <h1>Centralized control for users, notes, and admins.</h1>
            <p>
              Monitor system health, inspect platform analytics, moderate user notes, and manage
              admin permissions from a single fast interface.
            </p>
            <div class="auth-feature-list">
              <div class="auth-feature-item">
                <span class="auth-feature-icon">${App.Icons.get('check')}</span>
                <span>Live server &amp; database health diagnostics</span>
              </div>
              <div class="auth-feature-item">
                <span class="auth-feature-icon">${App.Icons.get('check')}</span>
                <span>Full user lifecycle &amp; per-user note inspection</span>
              </div>
              <div class="auth-feature-item">
                <span class="auth-feature-icon">${App.Icons.get('check')}</span>
                <span>Super Admin role-gated account management</span>
              </div>
            </div>
          </div>

          <div class="auth-hero-footer">
            NodeBook Admin Panel API Integration &bull; All 19 Endpoints Connected
          </div>
        </div>

        <div class="auth-panel">
          <div class="auth-card">
            <div class="auth-card-header">
              <h2>Sign in to Admin Panel</h2>
              <p>Enter your administrator credentials to continue.</p>
            </div>

            <div id="login-error-box" class="alert alert-danger hidden" style="margin-bottom: 16px;"></div>

            <form id="login-form" novalidate>
              <div class="form-group">
                <label class="form-label" for="login-email">Email Address</label>
                <input
                  id="login-email"
                  type="email"
                  class="form-control"
                  placeholder="admin@example.com"
                  autocomplete="email"
                  required
                />
              </div>

              <div class="form-group">
                <label class="form-label" for="login-password">Password</label>
                <div class="input-with-icon">
                  <input
                    id="login-password"
                    type="password"
                    class="form-control"
                    placeholder="Enter your password"
                    autocomplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    class="input-action-right"
                    id="toggle-login-pw"
                    aria-label="Toggle password visibility"
                  >
                    ${App.Icons.get('eye')}
                  </button>
                </div>
              </div>

              <button type="submit" class="btn btn-primary" id="login-submit-btn" style="width: 100%; margin-top: 6px; padding: 11px 16px;">
                Sign In
              </button>
            </form>

            <div class="auth-env-box">
              <div class="auth-status-row">
                <span class="form-label" style="margin: 0;">API Environment</span>
                <span id="login-health-badge" class="badge badge-neutral">Checking API...</span>
              </div>
              <div class="form-group" style="margin-bottom: 8px;">
                <select id="login-env-select" class="form-control">
                  <option value="${envs.production.baseUrl}" ${currentBase === envs.production.baseUrl ? 'selected' : ''}>
                    Production — nodebook-admin-panel-api.onrender.com
                  </option>
                  <option value="${envs.local.baseUrl}" ${currentBase === envs.local.baseUrl ? 'selected' : ''}>
                    Local — http://localhost:6000
                  </option>
                  ${
                    currentBase !== envs.production.baseUrl && currentBase !== envs.local.baseUrl
                      ? `<option value="${App.Format.escapeHtml(currentBase)}" selected>Custom — ${App.Format.escapeHtml(currentBase)}</option>`
                      : ''
                  }
                </select>
              </div>
              <div style="display: flex; align-items: center; justify-content: space-between; font-size: 11.5px; color: var(--text-muted);">
                <span class="mono truncate" id="login-base-url-display">${App.Format.escapeHtml(currentBase)}</span>
                <button type="button" class="btn btn-ghost btn-sm" id="login-recheck-health">Recheck</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const pwInput = document.getElementById('login-password');
    const togglePwBtn = document.getElementById('toggle-login-pw');
    const envSelect = document.getElementById('login-env-select');
    const healthBadge = document.getElementById('login-health-badge');
    const urlDisplay = document.getElementById('login-base-url-display');
    const errorBox = document.getElementById('login-error-box');
    const submitBtn = document.getElementById('login-submit-btn');

    togglePwBtn.addEventListener('click', () => {
      const isHidden = pwInput.type === 'password';
      pwInput.type = isHidden ? 'text' : 'password';
      togglePwBtn.innerHTML = App.Icons.get(isHidden ? 'eyeOff' : 'eye');
    });

    async function checkApiHealth() {
      healthBadge.className = 'badge badge-neutral';
      healthBadge.textContent = 'Checking API...';
      try {
        const res = await App.Api.health.database();
        healthBadge.className = 'badge badge-success';
        healthBadge.innerHTML = `<span class="badge-dot"></span> Online (${res.latencyMs}ms)`;
      } catch {
        try {
          const rootRes = await App.Api.health.root();
          healthBadge.className = 'badge badge-warning';
          healthBadge.innerHTML = `<span class="badge-dot"></span> API Up / DB Check Failed (${rootRes.latencyMs}ms)`;
        } catch {
          healthBadge.className = 'badge badge-danger';
          healthBadge.innerHTML = `<span class="badge-dot"></span> Unreachable`;
        }
      }
    }

    envSelect.addEventListener('change', () => {
      App.Store.setBaseUrl(envSelect.value);
      urlDisplay.textContent = App.Store.getBaseUrl();
      checkApiHealth();
    });

    document.getElementById('login-recheck-health').addEventListener('click', checkApiHealth);
    checkApiHealth();

    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      errorBox.classList.add('hidden');
      errorBox.textContent = '';

      const email = document.getElementById('login-email').value.trim();
      const password = pwInput.value;

      if (!email || !password) {
        errorBox.textContent = 'Please enter both email and password.';
        errorBox.classList.remove('hidden');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span class="spinner"></span> Signing in...';

      try {
        const res = await App.Api.auth.login({ email, password });
        const { token, admin } = extractAuthSession(res.data);

        if (!token) {
          throw new Error('Login succeeded but no JWT token was returned by the server.');
        }

        App.Store.setSession(token, admin);

        // Fetch authoritative profile if login didn't include full admin object
        if (!admin || !admin.role) {
          try {
            const profileRes = await App.Api.auth.profile();
            const profileData = App.Format.unwrapPayload(profileRes.data);
            const resolvedAdmin = profileData.admin || profileData.user || profileData.data || profileData;
            if (resolvedAdmin && typeof resolvedAdmin === 'object') {
              App.Store.setAdmin(resolvedAdmin);
            }
          } catch {
            // Keep session even if profile fetch is delayed
          }
        }

        App.UI.toast('Welcome back to NodeBook Admin.', 'success', 'Signed In');
        onLoginSuccess();
      } catch (err) {
        errorBox.textContent = err.message || 'Invalid credentials.';
        errorBox.classList.remove('hidden');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign In';
      }
    });
  }

  App.Views.Login = { render };
})(window);
