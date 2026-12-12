(function (global) {
  'use strict';

  const App = (global.NodeBookApp = global.NodeBookApp || {});

  function toast(message, type = 'info', title = '') {
    const root = document.getElementById('toast-root');
    if (!root) return;

    const titles = {
      success: title || 'Success',
      error: title || 'Error',
      warning: title || 'Warning',
      info: title || 'Notice',
    };

    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.innerHTML = `
      <div class="toast-content">
        <div class="toast-title">${App.Format.escapeHtml(titles[type] || titles.info)}</div>
        <div class="toast-message">${App.Format.escapeHtml(message)}</div>
      </div>
      <button type="button" class="toast-close" aria-label="Dismiss">${App.Icons.get('close')}</button>
    `;

    const dismiss = () => {
      if (el.parentNode) el.parentNode.removeChild(el);
    };

    el.querySelector('.toast-close').addEventListener('click', dismiss);
    root.appendChild(el);
    setTimeout(dismiss, type === 'error' ? 5500 : 3800);
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
    document.removeEventListener('keydown', handleEscapeClose);
  }

  function handleEscapeClose(e) {
    if (e.key === 'Escape') {
      closeModal();
    }
  }

  function openModal({ title, bodyHtml, footerHtml = '', size = 'md', onMount }) {
    const root = document.getElementById('modal-root');
    if (!root) return;

    const sizeClass = size === 'lg' ? 'modal-lg' : size === 'sm' ? 'modal-sm' : '';

    root.innerHTML = `
      <div class="modal-backdrop" id="active-modal-backdrop">
        <div class="modal-dialog ${sizeClass}" role="dialog" aria-modal="true">
          <div class="modal-header">
            <h3 class="modal-title">${App.Format.escapeHtml(title)}</h3>
            <button type="button" class="btn btn-ghost btn-icon" id="modal-close-btn" aria-label="Close">
              ${App.Icons.get('close')}
            </button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
          ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
        </div>
      </div>
    `;

    const backdrop = document.getElementById('active-modal-backdrop');
    document.getElementById('modal-close-btn').addEventListener('click', closeModal);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    document.addEventListener('keydown', handleEscapeClose);

    if (typeof onMount === 'function') {
      onMount(root);
    }
  }

  function confirmDialog({
    title = 'Confirm Action',
    message,
    confirmText = 'Confirm',
    confirmVariant = 'btn-danger',
  }) {
    return new Promise((resolve) => {
      let resolved = false;
      const done = (val) => {
        if (resolved) return;
        resolved = true;
        closeModal();
        resolve(val);
      };

      openModal({
        title,
        size: 'sm',
        bodyHtml: `<p style="color: var(--text-secondary); line-height: 1.6;">${App.Format.escapeHtml(message)}</p>`,
        footerHtml: `
          <button type="button" class="btn btn-secondary" id="confirm-cancel-btn">Cancel</button>
          <button type="button" class="btn ${confirmVariant}" id="confirm-ok-btn">${App.Format.escapeHtml(confirmText)}</button>
        `,
        onMount: () => {
          document.getElementById('confirm-cancel-btn').addEventListener('click', () => done(false));
          document.getElementById('confirm-ok-btn').addEventListener('click', () => done(true));
        },
      });
    });
  }

  function loadingHtml(label = 'Loading...') {
    return `
      <div class="loading-state">
        <span class="spinner spinner-lg"></span>
        <span>${App.Format.escapeHtml(label)}</span>
      </div>
    `;
  }

  function emptyStateHtml(title, description = '', iconName = 'notes') {
    return `
      <div class="empty-state">
        <div class="empty-state-icon">${App.Icons.get(iconName)}</div>
        <div style="font-weight: 600; color: var(--text-primary);">${App.Format.escapeHtml(title)}</div>
        ${description ? `<div style="font-size: 13px; max-width: 360px;">${App.Format.escapeHtml(description)}</div>` : ''}
      </div>
    `;
  }

  function renderPagination(pagination, onPageChange) {
    if (!pagination) return '';
    const { page, totalPages, total, limit } = pagination;
    const start = total === 0 ? 0 : (page - 1) * limit + 1;
    const end = Math.min(page * limit, total);

    const wrap = document.createElement('div');
    wrap.className = 'pagination-bar';
    wrap.innerHTML = `
      <div class="pagination-info">
        Showing <strong>${start}–${end}</strong> of <strong>${App.Format.formatNumber(total)}</strong> records
      </div>
      <div class="pagination-controls">
        <button type="button" class="btn btn-secondary btn-sm" data-page="prev" ${page <= 1 ? 'disabled' : ''}>Previous</button>
        <span class="badge badge-neutral">Page ${page} / ${Math.max(1, totalPages)}</span>
        <button type="button" class="btn btn-secondary btn-sm" data-page="next" ${page >= totalPages ? 'disabled' : ''}>Next</button>
      </div>
    `;

    wrap.querySelector('[data-page="prev"]').addEventListener('click', () => {
      if (page > 1) onPageChange(page - 1);
    });
    wrap.querySelector('[data-page="next"]').addEventListener('click', () => {
      if (page < totalPages) onPageChange(page + 1);
    });

    return wrap;
  }

  App.UI = {
    toast,
    openModal,
    closeModal,
    confirmDialog,
    loadingHtml,
    emptyStateHtml,
    renderPagination,
  };
})(window);
