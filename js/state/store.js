(function (global) {
  'use strict';

  const App = (global.NodeBookApp = global.NodeBookApp || {});
  const KEYS = App.Config.STORAGE_KEYS;

  const state = {
    token: localStorage.getItem(KEYS.TOKEN) || '',
    admin: safeJsonParse(localStorage.getItem(KEYS.ADMIN), null),
    baseUrl: localStorage.getItem(KEYS.BASE_URL) || App.Config.DEFAULT_BASE_URL,
    theme: localStorage.getItem(KEYS.THEME) || 'light',
    currentRoute: 'dashboard',
  };

  const listeners = new Set();

  function safeJsonParse(raw, fallback) {
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function notify() {
    listeners.forEach((fn) => {
      try {
        fn(state);
      } catch (err) {
        console.error('Store listener error:', err);
      }
    });
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
  }

  applyTheme(state.theme);

  App.Store = {
    getState: () => ({ ...state }),
    getToken: () => state.token,
    getAdmin: () => state.admin,
    getBaseUrl: () => state.baseUrl,
    getTheme: () => state.theme,
    getCurrentRoute: () => state.currentRoute,

    isAuthenticated: () => Boolean(state.token),
    isSuperAdmin: () => String(state.admin?.role || '').toLowerCase() === 'super_admin',

    setSession(token, admin) {
      state.token = token || '';
      state.admin = admin || null;
      if (state.token) {
        localStorage.setItem(KEYS.TOKEN, state.token);
      } else {
        localStorage.removeItem(KEYS.TOKEN);
      }
      if (state.admin) {
        localStorage.setItem(KEYS.ADMIN, JSON.stringify(state.admin));
      } else {
        localStorage.removeItem(KEYS.ADMIN);
      }
      notify();
    },

    setAdmin(admin) {
      state.admin = admin || null;
      if (state.admin) {
        localStorage.setItem(KEYS.ADMIN, JSON.stringify(state.admin));
      } else {
        localStorage.removeItem(KEYS.ADMIN);
      }
      notify();
    },

    clearSession() {
      state.token = '';
      state.admin = null;
      localStorage.removeItem(KEYS.TOKEN);
      localStorage.removeItem(KEYS.ADMIN);
      notify();
    },

    setBaseUrl(url) {
      const cleaned = String(url || '').trim().replace(/\/+$/, '');
      if (!cleaned) return;
      state.baseUrl = cleaned;
      localStorage.setItem(KEYS.BASE_URL, cleaned);
      notify();
    },

    setTheme(theme) {
      state.theme = theme === 'dark' ? 'dark' : 'light';
      localStorage.setItem(KEYS.THEME, state.theme);
      applyTheme(state.theme);
      notify();
    },

    toggleTheme() {
      this.setTheme(state.theme === 'dark' ? 'light' : 'dark');
    },

    setRoute(route) {
      state.currentRoute = route;
      notify();
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
})(window);
