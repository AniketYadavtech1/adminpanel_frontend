(function (global) {
  'use strict';

  const App = (global.NodeBookApp = global.NodeBookApp || {});

  App.Config = {
    APP_NAME: 'NodeBook Admin',
    ENVIRONMENTS: {
      production: {
        id: 'production',
        label: 'Production (Render)',
        baseUrl: 'https://nodebook-admin-panel-api.onrender.com',
      },
      local: {
        id: 'local',
        label: 'Localhost (:6000)',
        baseUrl: 'http://localhost:6000',
      },
    },

    // cmd
    DEFAULT_BASE_URL: 'https://nodebook-admin-panel-api.onrender.com',
    REQUEST_TIMEOUT_MS: 25000,
    STORAGE_KEYS: {
      TOKEN: 'nb_admin_token',
      ADMIN: 'nb_admin_profile',
      BASE_URL: 'nb_admin_api_base_url',
      THEME: 'nb_admin_theme',
    },
  };
})(window);
