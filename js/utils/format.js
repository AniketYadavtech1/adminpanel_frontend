(function (global) {
  'use strict';

  const App = (global.NodeBookApp = global.NodeBookApp || {});

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(value, includeTime = true) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);

    const opts = includeTime
      ? { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
      : { year: 'numeric', month: 'short', day: 'numeric' };
    return new Intl.DateTimeFormat('en-US', opts).format(date);
  }

  function truncate(text, maxLen = 70) {
    const str = String(text || '');
    if (str.length <= maxLen) return str;
    return `${str.slice(0, maxLen).trimEnd()}…`;
  }

  function getInitials(name, email) {
    const source = String(name || email || 'A').trim();
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  }

  function getId(record) {
    if (!record || typeof record !== 'object') return '';
    return record.id ?? record._id ?? record.userId ?? record.noteId ?? record.adminId ?? '';
  }

  function isActiveFlag(record) {
    if (!record || typeof record !== 'object') return false;
    if (record.is_active !== undefined) return Boolean(record.is_active);
    if (record.isActive !== undefined) return Boolean(record.isActive);
    if (record.status !== undefined) return String(record.status).toLowerCase() === 'active';
    return true;
  }

  function unwrapPayload(res) {
    if (!res) return {};
    if (res.data && typeof res.data === 'object' && !Array.isArray(res.data)) {
      if (res.data.data && typeof res.data.data === 'object') {
        return res.data;
      }
      return res.data;
    }
    return res;
  }

  function extractList(payload, keys = ['items', 'users', 'notes', 'admins', 'records']) {
    if (!payload) return { items: [], pagination: null };
    if (Array.isArray(payload)) return { items: payload, pagination: null };

    const container = payload.data && typeof payload.data === 'object' ? payload.data : payload;
    let items = [];

    if (Array.isArray(container)) {
      items = container;
    } else {
      for (const k of keys) {
        if (Array.isArray(container[k])) {
          items = container[k];
          break;
        }
      }
      if (!items.length && Array.isArray(payload.data)) {
        items = payload.data;
      }
    }

    const rawPag =
      container.pagination ||
      payload.pagination ||
      container.meta ||
      payload.meta ||
      (container.total !== undefined || container.totalPages !== undefined
        ? {
            page: container.page ?? container.currentPage ?? 1,
            limit: container.limit ?? 10,
            total: container.total ?? container.totalCount ?? items.length,
            totalPages: container.totalPages ?? container.pages ?? 1,
          }
        : null);

    let pagination = null;
    if (rawPag && typeof rawPag === 'object') {
      const limit = Number(rawPag.limit || rawPag.perPage || 10);
      const total = Number(rawPag.total ?? rawPag.totalItems ?? rawPag.totalCount ?? items.length);
      const totalPages = Number(rawPag.totalPages ?? rawPag.pages ?? Math.max(1, Math.ceil(total / limit)));
      pagination = {
        page: Number(rawPag.page ?? rawPag.currentPage ?? 1),
        limit,
        total,
        totalPages,
      };
    }

    return { items, pagination };
  }

  function formatNumber(num) {
    const n = Number(num);
    if (Number.isNaN(n)) return '0';
    return new Intl.NumberFormat('en-US').format(n);
  }

  App.Format = {
    escapeHtml,
    formatDate,
    truncate,
    getInitials,
    getId,
    isActiveFlag,
    unwrapPayload,
    extractList,
    formatNumber,
  };
})(window);
