(function (global) {
  'use strict';

  const App = (global.NodeBookApp = global.NodeBookApp || {});

  function enc(id) {
    return encodeURIComponent(String(id));
  }

  App.Api = {
    // 1 & 2. Health
    health: {
      root: () => App.ApiClient.request('/', { method: 'GET', auth: false }),
      database: () => App.ApiClient.request('/health', { method: 'GET', auth: false }),
    },

    // 3 - 6. Authentication
    auth: {
      login: (credentials) =>
        App.ApiClient.request('/api/admin/auth/login', {
          method: 'POST',
          auth: false,
          body: {
            email: credentials.email,
            password: credentials.password,
          },
        }),

      profile: () =>
        App.ApiClient.request('/api/admin/auth/profile', {
          method: 'GET',
          auth: true,
        }),

      logout: () =>
        App.ApiClient.request('/api/admin/auth/logout', {
          method: 'POST',
          auth: true,
          skipUnauthorizedHook: true,
        }),

      changePassword: ({ currentPassword, newPassword }) =>
        App.ApiClient.request('/api/admin/auth/change-password', {
          method: 'PUT',
          auth: true,
          body: { currentPassword, newPassword },
        }),
    },

    // 7. Dashboard
    dashboard: {
      getStats: () =>
        App.ApiClient.request('/api/admin/dashboard', {
          method: 'GET',
          auth: true,
        }),
    },

    // 8 - 12. Users
    users: {
      list: ({ page = 1, limit = 10, search = '', status = '' } = {}) =>
        App.ApiClient.request('/api/admin/users', {
          method: 'GET',
          auth: true,
          query: { page, limit, search, status },
        }),

      getById: (userId) =>
        App.ApiClient.request(`/api/admin/users/${enc(userId)}`, {
          method: 'GET',
          auth: true,
        }),

      getNotes: (userId, query = {}) =>
        App.ApiClient.request(`/api/admin/users/${enc(userId)}/notes`, {
          method: 'GET',
          auth: true,
          query,
        }),

      updateStatus: (userId, isActive) =>
        App.ApiClient.request(`/api/admin/users/${enc(userId)}/status`, {
          method: 'PATCH',
          auth: true,
          body: { is_active: Boolean(isActive) },
        }),

      remove: (userId) =>
        App.ApiClient.request(`/api/admin/users/${enc(userId)}`, {
          method: 'DELETE',
          auth: true,
        }),
    },

    // 13 - 16. Notes
    notes: {
      list: ({ page = 1, limit = 10, search = '', category = '' } = {}) =>
        App.ApiClient.request('/api/admin/notes', {
          method: 'GET',
          auth: true,
          query: { page, limit, search, category },
        }),

      getById: (noteId) =>
        App.ApiClient.request(`/api/admin/notes/${enc(noteId)}`, {
          method: 'GET',
          auth: true,
        }),

      update: (noteId, payload) =>
        App.ApiClient.request(`/api/admin/notes/${enc(noteId)}`, {
          method: 'PUT',
          auth: true,
          body: {
            title: payload.title,
            content: payload.content,
            category: payload.category,
            is_pinned: Boolean(payload.is_pinned),
            is_archived: Boolean(payload.is_archived),
          },
        }),

      remove: (noteId) =>
        App.ApiClient.request(`/api/admin/notes/${enc(noteId)}`, {
          method: 'DELETE',
          auth: true,
        }),
    },

    // 17 - 19. Admin Management (super_admin)
    admins: {
      list: () =>
        App.ApiClient.request('/api/admin/admins', {
          method: 'GET',
          auth: true,
        }),

      create: ({ name, email, password, role }) =>
        App.ApiClient.request('/api/admin/admins', {
          method: 'POST',
          auth: true,
          body: { name, email, password, role },
        }),

      updateStatus: (adminId, isActive) =>
        App.ApiClient.request(`/api/admin/admins/${enc(adminId)}/status`, {
          method: 'PATCH',
          auth: true,
          body: { is_active: Boolean(isActive) },
        }),
    },
  };
})(window);
