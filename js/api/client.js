(function (global) {
  'use strict';

  const App = (global.NodeBookApp = global.NodeBookApp || {});

  class ApiError extends Error {
    constructor(message, status, payload) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.payload = payload;
    }
  }

  let onUnauthorizedCallback = null;

  function setUnauthorizedHandler(fn) {
    onUnauthorizedCallback = fn;
  }

  function buildUrl(path, query) {
    const base = (App.Store.getBaseUrl() || App.Config.DEFAULT_BASE_URL).replace(/\/+$/, '');
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${base}${normalizedPath}`);

    if (query && typeof query === 'object') {
      Object.entries(query).forEach(([key, val]) => {
        if (val !== undefined && val !== null && val !== '') {
          url.searchParams.set(key, String(val));
        }
      });
    }
    return url.toString();
  }

  async function request(path, options = {}) {
    const {
      method = 'GET',
      body,
      query,
      auth = true,
      headers = {},
      timeoutMs = App.Config.REQUEST_TIMEOUT_MS,
      skipUnauthorizedHook = false,
    } = options;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const reqHeaders = {
      Accept: 'application/json',
      ...headers,
    };

    if (body !== undefined && !(body instanceof FormData)) {
      reqHeaders['Content-Type'] = 'application/json';
    }

    if (auth) {
      const token = App.Store.getToken();
      if (token) {
        reqHeaders.Authorization = `Bearer ${token}`;
      }
    }

    const startedAt = performance.now();

    try {
      const response = await fetch(buildUrl(path, query), {
        method,
        headers: reqHeaders,
        body: body !== undefined ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
        signal: controller.signal,
      });

      const latencyMs = Math.round(performance.now() - startedAt);
      const contentType = response.headers.get('content-type') || '';
      let payload = null;

      if (contentType.includes('application/json')) {
        payload = await response.json().catch(() => null);
      } else {
        const text = await response.text().catch(() => '');
        try {
          payload = text ? JSON.parse(text) : null;
        } catch {
          payload = text ? { message: text } : null;
        }
      }

      if (!response.ok) {
        const message =
          (payload && (payload.message || payload.error || payload.msg)) ||
          `Request failed with status ${response.status}`;

        if (response.status === 401 && auth && !skipUnauthorizedHook && typeof onUnauthorizedCallback === 'function') {
          onUnauthorizedCallback(message);
        }

        throw new ApiError(message, response.status, payload);
      }

      return {
        data: payload,
        status: response.status,
        latencyMs,
      };
    } catch (err) {
      if (err instanceof ApiError) {
        throw err;
      }
      if (err && err.name === 'AbortError') {
        throw new ApiError(
          'Request timed out. If using Render free tier, the server may be waking up—please retry.',
          408,
          null
        );
      }
      throw new ApiError(
        err && err.message ? `Network error: ${err.message}` : 'Unable to reach the API server.',
        0,
        null
      );
    } finally {
      clearTimeout(timer);
    }
  }

  App.ApiClient = {
    ApiError,
    request,
    setUnauthorizedHandler,
    buildUrl,
  };
})(window);
