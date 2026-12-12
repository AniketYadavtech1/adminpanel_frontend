(function (global) {
  'use strict';

  const App = (global.NodeBookApp = global.NodeBookApp || {});

  const ROUTES = {
    dashboard: {
      title: 'Dashboard',
      subtitle: 'Analytics & platform overview',
      view: () => App.Views.Dashboard,
    },
    users: {
      title: 'Users',
      subtitle: 'Manage user accounts & inspect notes',
      view: () => App.Views.Users,
    },
    notes: {
      title: 'Notes',
      subtitle: 'Search, edit & moderate notes',
      view: () => App.Views.Notes,
    },
    admins: {
      title: 'Admins',
      subtitle: 'Super Admin access & accounts',
      view: () => App.Views.Admins,
    },
    profile: {
      title: 'Profile & Security',
      subtitle: 'Account details & password',
      view: () => App.Views.Profile,
    },
    health: {
      title: 'System Health',
      subtitle: 'API & database connectivity',
      view: () => App.Views.Health,
    },
  };

  function getRouteFromHash() {
    const raw = (window.location.hash || '').replace(/^#\/?/, '').trim().toLowerCase();
    return ROUTES[raw] ? raw : 'dashboard';
  }

  function navigate(route) {
    const target = ROUTES[route] ? route : 'dashboard';
    App.Store.setRoute(target);
    if (window.location.hash !== `#${target}`) {
      window.location.hash = `#${target}`;
    } else {
      renderCurrentRoute();
    }
    closeMobileSidebar();
  }

  function closeMobileSidebar() {
    const sidebar = document.getElementById('app-sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    if (sidebar) sidebar.classList.remove('open');
    if (overlay) overlay.classList.remove('open');
  }

  function openMobileSidebar() {
    const sidebar = document.getElementById('app-sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    if (sidebar) sidebar.classList.add('open');
    if (overlay) overlay.classList.add('open');
  }

  async function handleLogout() {
    try {
      if (App.Store.isAuthenticated()) {
        await App.Api.auth.logout();
      }
    } catch {
      // Clear local session regardless of backend logout error
    } finally {
      App.Store.clearSession();
      App.UI.toast('You have been logged out.', 'info', 'Signed Out');
      renderApp();
    }
  }

  async function updateTopbarHealth() {
    const pill = document.getElementById('topbar-health-pill');
    if (!pill) return;

    try {
      const res = await App.Api.health.database();
      pill.className = 'badge badge-success';
      pill.innerHTML = `<span class="badge-dot"></span> DB Healthy (${res.latencyMs}ms)`;
    } catch {
      pill.className = 'badge badge-danger';
      pill.innerHTML = `<span class="badge-dot"></span> API Offline`;
    }
  }

  function updateShellActiveNav(route) {
    document.querySelectorAll('.nav-item[data-route]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.route === route);
    });

    const meta = ROUTES[route] || ROUTES.dashboard;
    const titleEl = document.getElementById('topbar-page-title');
    const subEl = document.getElementById('topbar-page-subtitle');
    if (titleEl) titleEl.textContent = meta.title;
    if (subEl) subEl.textContent = meta.subtitle;
  }

  function renderCurrentRoute() {
    const contentEl = document.getElementById('app-content');
    if (!contentEl) return;

    const route = getRouteFromHash();
    App.Store.setRoute(route);
    updateShellActiveNav(route);

    const routeCfg = ROUTES[route] || ROUTES.dashboard;
    routeCfg.view().render(contentEl);
  }

  function renderAuthenticatedShell() {
    const root = document.getElementById('app');
    const admin = App.Store.getAdmin() || {};
    const name = admin.name || 'Admin';
    const role = admin.role || 'admin';
    const isSuper = App.Store.isSuperAdmin();
    const theme = App.Store.getTheme();
    const baseUrl = App.Store.getBaseUrl();
    const isLocal = baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1');

    root.innerHTML = `
      <div class="app-shell">
        <div class="sidebar-overlay" id="sidebar-overlay"></div>

        <aside class="sidebar" id="app-sidebar">
          <div class="sidebar-header">
            <div class="sidebar-brand">
              <span class="brand-mark" style="width: 32px; height: 32px; font-size: 13px;">NB</span>
              <span>NodeBook</span>
            </div>
            <button type="button" class="btn btn-ghost btn-icon mobile-menu-btn" id="sidebar-close-btn" style="color: #cbd5e1;" aria-label="Close menu">
              ${App.Icons.get('close')}
            </button>
          </div>

          <nav class="sidebar-nav">
            <div>
              <div class="nav-section-title">Overview</div>
              <div class="nav-list">
                <button type="button" class="nav-item" data-route="dashboard">
                  ${App.Icons.get('dashboard')}
                  <span>Dashboard</span>
                </button>
                <button type="button" class="nav-item" data-route="health">
                  ${App.Icons.get('activity')}
                  <span>System Health</span>
                </button>
              </div>
            </div>

            <div>
              <div class="nav-section-title">Management</div>
              <div class="nav-list">
                <button type="button" class="nav-item" data-route="users">
                  ${App.Icons.get('users')}
                  <span>Users</span>
                </button>
                <button type="button" class="nav-item" data-route="notes">
                  ${App.Icons.get('notes')}
                  <span>Notes</span>
                </button>
                <button type="button" class="nav-item" data-route="admins">
                  ${App.Icons.get('shield')}
                  <span>Admins</span>
                  <span class="nav-item-badge">${isSuper ? 'Super' : 'Restricted'}</span>
                </button>
              </div>
            </div>

            <div>
              <div class="nav-section-title">Account</div>
              <div class="nav-list">
                <button type="button" class="nav-item" data-route="profile">
                  ${App.Icons.get('user')}
                  <span>Profile &amp; Password</span>
                </button>
                <button type="button" class="nav-item" id="sidebar-logout-btn">
                  ${App.Icons.get('logout')}
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </nav>

          <div class="sidebar-footer">
            <div class="sidebar-env-pill" title="${App.Format.escapeHtml(baseUrl)}">
              <span>API Target</span>
              <span class="badge ${isLocal ? 'badge-warning' : 'badge-primary'}">${isLocal ? 'Local :6000' : 'Render'}</span>
            </div>
          </div>
        </aside>

        <div class="main-wrapper">
          <header class="topbar">
            <div class="topbar-left">
              <button type="button" class="btn btn-ghost btn-icon mobile-menu-btn" id="mobile-menu-open-btn" aria-label="Open menu">
                ${App.Icons.get('menu')}
              </button>
              <div class="page-title-wrap">
                <h1 id="topbar-page-title">Dashboard</h1>
                <p id="topbar-page-subtitle">Analytics &amp; platform overview</p>
              </div>
            </div>

            <div class="topbar-right">
              <button type="button" id="topbar-health-pill" class="badge badge-neutral" style="border: none; cursor: pointer;" title="Open System Health">
                Checking DB...
              </button>

              <button type="button" class="btn btn-secondary btn-icon" id="theme-toggle-btn" title="Toggle light/dark theme" aria-label="Toggle theme">
                ${App.Icons.get(theme === 'dark' ? 'sun' : 'moon')}
              </button>

              <button type="button" class="topbar-profile-btn" id="topbar-profile-btn" title="Open profile">
                <span class="avatar" style="width: 30px; height: 30px; font-size: 11px;">
                  ${App.Format.escapeHtml(App.Format.getInitials(name, admin.email))}
                </span>
                <div class="topbar-profile-meta">
                  <div class="topbar-profile-name" id="topbar-admin-name">${App.Format.escapeHtml(name)}</div>
                  <div class="topbar-profile-role" id="topbar-admin-role">${App.Format.escapeHtml(role)}</div>
                </div>
              </button>
            </div>
          </header>

          <main class="content-area" id="app-content"></main>
        </div>
      </div>
    `;

    document.querySelectorAll('.nav-item[data-route]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.route));
    });

    document.getElementById('mobile-menu-open-btn').addEventListener('click', openMobileSidebar);
    document.getElementById('sidebar-close-btn').addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebar-overlay').addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebar-logout-btn').addEventListener('click', handleLogout);
    document.getElementById('topbar-profile-btn').addEventListener('click', () => navigate('profile'));
    document.getElementById('topbar-health-pill').addEventListener('click', () => navigate('health'));

    document.getElementById('theme-toggle-btn').addEventListener('click', () => {
      App.Store.toggleTheme();
      const nextTheme = App.Store.getTheme();
      const btn = document.getElementById('theme-toggle-btn');
      if (btn) btn.innerHTML = App.Icons.get(nextTheme === 'dark' ? 'sun' : 'moon');
    });

    updateTopbarHealth();
    renderCurrentRoute();
  }

  function renderApp() {
    const root = document.getElementById('app');
    if (!root) return;

    if (!App.Store.isAuthenticated()) {
      App.Views.Login.render(root, () => {
        renderApp();
      });
      return;
    }

    renderAuthenticatedShell();
  }

  async function bootstrap() {
    App.ApiClient.setUnauthorizedHandler((msg) => {
      App.Store.clearSession();
      App.UI.toast(msg || 'Your session expired. Please sign in again.', 'warning', 'Session Expired');
      renderApp();
    });

    // Keep topbar admin details synced when store updates
    App.Store.subscribe((state) => {
      const nameEl = document.getElementById('topbar-admin-name');
      const roleEl = document.getElementById('topbar-admin-role');
      if (nameEl && state.admin) nameEl.textContent = state.admin.name || 'Admin';
      if (roleEl && state.admin) roleEl.textContent = state.admin.role || 'admin';
    });

    window.addEventListener('hashchange', () => {
      if (App.Store.isAuthenticated()) {
        renderCurrentRoute();
      }
    });

    // Refresh admin profile silently if already authenticated
    if (App.Store.isAuthenticated()) {
      App.Api.auth
        .profile()
        .then((res) => {
          const raw = App.Format.unwrapPayload(res.data);
          const resolved = raw.admin || raw.user || raw.data || raw;
          if (resolved && typeof resolved === 'object') {
            App.Store.setAdmin(resolved);
          }
        })
        .catch(() => {
          // 401 is handled by ApiClient unauthorized hook
        });
    }

    renderApp();
  }

  App.Router = { navigate };

  document.addEventListener('DOMContentLoaded', bootstrap);
})(window);
