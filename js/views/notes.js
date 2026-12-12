(function (global) {
  'use strict';

  const App = (global.NodeBookApp = global.NodeBookApp || {});
  App.Views = App.Views || {};

  const viewState = {
    page: 1,
    limit: 10,
    search: '',
    category: '',
  };

  let searchDebounce = null;
  let categoryDebounce = null;

  function getOwnerInfo(note) {
    const owner = note.owner || note.user || note.author || note.createdBy || {};
    if (typeof owner === 'object' && owner !== null) {
      return {
        name: owner.name || owner.username || note.userName || note.ownerName || 'Unknown Owner',
        email: owner.email || note.userEmail || note.ownerEmail || '',
        id: App.Format.getId(owner) || note.userId || note.user_id || '',
      };
    }
    return {
      name: note.userName || note.ownerName || 'Unknown Owner',
      email: note.userEmail || '',
      id: typeof owner === 'string' ? owner : note.userId || note.user_id || '',
    };
  }

  async function openViewNoteModal(noteId, container) {
    App.UI.openModal({
      title: 'Note Details',
      size: 'lg',
      bodyHtml: App.UI.loadingHtml('Fetching note details...'),
      footerHtml: `<button type="button" class="btn btn-secondary" id="note-view-close">Close</button>`,
      onMount: () => {
        document.getElementById('note-view-close').addEventListener('click', App.UI.closeModal);
      },
    });

    try {
      const res = await App.Api.notes.getById(noteId);
      const raw = App.Format.unwrapPayload(res.data);
      const note = raw.note || raw.data || raw;
      const owner = getOwnerInfo(note);
      const isPinned = Boolean(note.is_pinned ?? note.isPinned);
      const isArchived = Boolean(note.is_archived ?? note.isArchived);

      const modalBody = document.querySelector('#modal-root .modal-body');
      const modalFooter = document.querySelector('#modal-root .modal-footer');
      if (!modalBody) return;

      modalBody.innerHTML = `
        <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 16px; flex-wrap: wrap;">
          <div>
            <h4 style="font-size: 18px; margin-bottom: 4px;">${App.Format.escapeHtml(note.title || 'Untitled Note')}</h4>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
              <span class="badge badge-primary">${App.Format.escapeHtml(note.category || 'General')}</span>
              ${isPinned ? `<span class="badge badge-warning">${App.Icons.get('pin')} Pinned</span>` : ''}
              ${isArchived ? `<span class="badge badge-neutral">Archived</span>` : `<span class="badge badge-success">Active</span>`}
            </div>
          </div>
          <span class="mono text-muted" style="font-size: 11.5px;">ID: ${App.Format.escapeHtml(App.Format.getId(note) || noteId)}</span>
        </div>

        <div class="detail-grid" style="margin-bottom: 18px;">
          <div class="detail-item">
            <div class="detail-label">Owner</div>
            <div class="detail-value">${App.Format.escapeHtml(owner.name)}</div>
            ${owner.email ? `<div class="text-muted" style="font-size: 12px;">${App.Format.escapeHtml(owner.email)}</div>` : ''}
          </div>
          <div class="detail-item">
            <div class="detail-label">Created</div>
            <div class="detail-value">${App.Format.escapeHtml(App.Format.formatDate(note.created_at || note.createdAt))}</div>
          </div>
          <div class="detail-item">
            <div class="detail-label">Last Updated</div>
            <div class="detail-value">${App.Format.escapeHtml(App.Format.formatDate(note.updated_at || note.updatedAt))}</div>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Content</label>
          <div
            style="
              background: var(--bg-surface-subtle);
              border: 1px solid var(--border-color);
              border-radius: var(--radius-md);
              padding: 14px 16px;
              white-space: pre-wrap;
              line-height: 1.6;
              min-height: 100px;
            "
          >${App.Format.escapeHtml(note.content || '—')}</div>
        </div>
      `;

      if (modalFooter) {
        modalFooter.innerHTML = `
          <button type="button" class="btn btn-secondary" id="note-view-close-2">Close</button>
          <button type="button" class="btn btn-primary" id="note-view-edit-btn">${App.Icons.get('edit')} Edit Note</button>
        `;
        document.getElementById('note-view-close-2').addEventListener('click', App.UI.closeModal);
        document.getElementById('note-view-edit-btn').addEventListener('click', () => {
          openEditNoteModal(note, container);
        });
      }
    } catch (err) {
      const modalBody = document.querySelector('#modal-root .modal-body');
      if (modalBody) {
        modalBody.innerHTML = `<div class="alert alert-danger">${App.Format.escapeHtml(err.message)}</div>`;
      }
    }
  }

  function openEditNoteModal(note, container) {
    const noteId = App.Format.getId(note);
    const isPinned = Boolean(note.is_pinned ?? note.isPinned);
    const isArchived = Boolean(note.is_archived ?? note.isArchived);

    App.UI.openModal({
      title: 'Edit Note',
      size: 'md',
      bodyHtml: `
        <div id="edit-note-error" class="alert alert-danger hidden" style="margin-bottom: 14px;"></div>
        <form id="edit-note-form">
          <div class="form-group">
            <label class="form-label" for="edit-note-title">Title</label>
            <input id="edit-note-title" type="text" class="form-control" value="${App.Format.escapeHtml(note.title || '')}" required />
          </div>
          <div class="form-group">
            <label class="form-label" for="edit-note-category">Category</label>
            <input id="edit-note-category" type="text" class="form-control" list="note-category-suggestions" value="${App.Format.escapeHtml(note.category || '')}" placeholder="e.g. Personal, Work, Study" />
          </div>
          <div class="form-group">
            <label class="form-label" for="edit-note-content">Content</label>
            <textarea id="edit-note-content" class="form-control" required>${App.Format.escapeHtml(note.content || '')}</textarea>
          </div>
          <div class="checkbox-row">
            <label class="checkbox-label">
              <input id="edit-note-pinned" type="checkbox" ${isPinned ? 'checked' : ''} />
              Pinned
            </label>
            <label class="checkbox-label">
              <input id="edit-note-archived" type="checkbox" ${isArchived ? 'checked' : ''} />
              Archived
            </label>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="edit-note-cancel">Cancel</button>
        <button type="submit" form="edit-note-form" class="btn btn-primary" id="edit-note-save">Save Changes</button>
      `,
      onMount: () => {
        document.getElementById('edit-note-cancel').addEventListener('click', App.UI.closeModal);

        document.getElementById('edit-note-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const errBox = document.getElementById('edit-note-error');
          const saveBtn = document.getElementById('edit-note-save');
          errBox.classList.add('hidden');

          const payload = {
            title: document.getElementById('edit-note-title').value.trim(),
            category: document.getElementById('edit-note-category').value.trim() || 'General',
            content: document.getElementById('edit-note-content').value,
            is_pinned: document.getElementById('edit-note-pinned').checked,
            is_archived: document.getElementById('edit-note-archived').checked,
          };

          if (!payload.title) {
            errBox.textContent = 'Title is required.';
            errBox.classList.remove('hidden');
            return;
          }

          saveBtn.disabled = true;
          saveBtn.innerHTML = '<span class="spinner"></span> Saving...';

          try {
            await App.Api.notes.update(noteId, payload);
            App.UI.closeModal();
            App.UI.toast('Note updated successfully.', 'success');
            loadNotes(container);
          } catch (err) {
            errBox.textContent = err.message;
            errBox.classList.remove('hidden');
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save Changes';
          }
        });
      },
    });
  }

  async function handleDeleteNote(note, container) {
    const noteId = App.Format.getId(note);
    const ok = await App.UI.confirmDialog({
      title: 'Delete Note',
      message: `Are you sure you want to delete "${note.title || 'this note'}"?`,
      confirmText: 'Delete Note',
      confirmVariant: 'btn-danger',
    });

    if (!ok) return;

    try {
      await App.Api.notes.remove(noteId);
      App.UI.toast('Note deleted successfully.', 'success');
      loadNotes(container);
    } catch (err) {
      App.UI.toast(err.message, 'error');
    }
  }

  async function loadNotes(container) {
    const bodyEl = container.querySelector('#notes-table-region');
    if (!bodyEl) return;
    bodyEl.innerHTML = App.UI.loadingHtml('Loading notes...');

    try {
      const res = await App.Api.notes.list(viewState);
      const { items: notes, pagination } = App.Format.extractList(res.data, ['notes', 'items', 'data']);

      if (!notes.length) {
        bodyEl.innerHTML = App.UI.emptyStateHtml('No notes found', 'Try adjusting your search or category filter.', 'notes');
        return;
      }

      bodyEl.innerHTML = `
        <div class="table-wrapper">
          <table class="data-table">
            <thead>
              <tr>
                <th>Title &amp; Preview</th>
                <th>Owner</th>
                <th>Category</th>
                <th>State</th>
                <th>Updated</th>
                <th style="text-align: right;">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${notes
                .map((n, idx) => {
                  const owner = getOwnerInfo(n);
                  const isPinned = Boolean(n.is_pinned ?? n.isPinned);
                  const isArchived = Boolean(n.is_archived ?? n.isArchived);

                  return `
                    <tr>
                      <td style="max-width: 300px;">
                        <div class="truncate" style="font-weight: 500;">${App.Format.escapeHtml(n.title || 'Untitled')}</div>
                        <div class="truncate text-muted" style="font-size: 12px;">${App.Format.escapeHtml(App.Format.truncate(n.content || '', 60))}</div>
                      </td>
                      <td>
                        <div style="font-size: 13px; font-weight: 500;">${App.Format.escapeHtml(owner.name)}</div>
                        ${owner.email ? `<div class="text-muted" style="font-size: 11.5px;">${App.Format.escapeHtml(owner.email)}</div>` : ''}
                      </td>
                      <td>
                        <span class="badge badge-primary">${App.Format.escapeHtml(n.category || 'General')}</span>
                      </td>
                      <td>
                        <div style="display: flex; gap: 4px; flex-wrap: wrap;">
                          ${isPinned ? `<span class="badge badge-warning">${App.Icons.get('pin')} Pinned</span>` : ''}
                          ${isArchived ? `<span class="badge badge-neutral">Archived</span>` : `<span class="badge badge-success">Active</span>`}
                        </div>
                      </td>
                      <td class="text-muted" style="font-size: 12.5px;">${App.Format.escapeHtml(App.Format.formatDate(n.updated_at || n.updatedAt || n.created_at || n.createdAt, false))}</td>
                      <td>
                        <div class="table-actions">
                          <button type="button" class="btn btn-secondary btn-sm" data-action="view" data-idx="${idx}" title="Inspect note">
                            ${App.Icons.get('eye')} View
                          </button>
                          <button type="button" class="btn btn-ghost btn-icon" data-action="edit" data-idx="${idx}" title="Edit note">
                            ${App.Icons.get('edit')}
                          </button>
                          <button type="button" class="btn btn-ghost btn-icon text-danger" data-action="delete" data-idx="${idx}" title="Delete note">
                            ${App.Icons.get('trash')}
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

      bodyEl.querySelectorAll('[data-action="view"]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const n = notes[Number(btn.dataset.idx)];
          openViewNoteModal(App.Format.getId(n), container);
        });
      });

      bodyEl.querySelectorAll('[data-action="edit"]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const n = notes[Number(btn.dataset.idx)];
          openEditNoteModal(n, container);
        });
      });

      bodyEl.querySelectorAll('[data-action="delete"]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const n = notes[Number(btn.dataset.idx)];
          handleDeleteNote(n, container);
        });
      });

      const pagEl = App.UI.renderPagination(
        pagination || {
          page: viewState.page,
          limit: viewState.limit,
          total: notes.length,
          totalPages: 1,
        },
        (nextPage) => {
          viewState.page = nextPage;
          loadNotes(container);
        }
      );
      if (pagEl) bodyEl.appendChild(pagEl);
    } catch (err) {
      bodyEl.innerHTML = `
        <div class="card-body">
          <div class="alert alert-danger">${App.Format.escapeHtml(err.message)}</div>
        </div>
      `;
    }
  }

  function render(container) {
    container.innerHTML = `
      <div class="fade-in">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px; gap: 12px; flex-wrap: wrap;">
          <div>
            <h2 style="font-size: 20px;">Notes Management</h2>
            <p class="text-muted" style="font-size: 13px;">Browse, inspect, edit, and moderate notes across all users</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="notes-refresh-btn">
            ${App.Icons.get('refresh')} Refresh
          </button>
        </div>

        <datalist id="note-category-suggestions">
          <option value="Personal"></option>
          <option value="Work"></option>
          <option value="Study"></option>
          <option value="Ideas"></option>
          <option value="General"></option>
        </datalist>

        <div class="card">
          <div class="toolbar">
            <div class="toolbar-filters">
              <div class="input-with-icon toolbar-search">
                <span class="input-icon-left">${App.Icons.get('search')}</span>
                <input
                  id="notes-search-input"
                  type="search"
                  class="form-control has-left-icon"
                  placeholder="Search title or content..."
                  value="${App.Format.escapeHtml(viewState.search)}"
                />
              </div>

              <input
                id="notes-category-filter"
                type="text"
                class="form-control toolbar-select"
                list="note-category-suggestions"
                placeholder="Filter by category..."
                value="${App.Format.escapeHtml(viewState.category)}"
              />

              <select id="notes-limit-select" class="form-control toolbar-select" style="min-width: 110px;">
                <option value="10" ${viewState.limit === 10 ? 'selected' : ''}>10 / page</option>
                <option value="20" ${viewState.limit === 20 ? 'selected' : ''}>20 / page</option>
                <option value="50" ${viewState.limit === 50 ? 'selected' : ''}>50 / page</option>
              </select>
            </div>
          </div>

          <div id="notes-table-region"></div>
        </div>
      </div>
    `;

    const searchInput = document.getElementById('notes-search-input');
    const categoryInput = document.getElementById('notes-category-filter');
    const limitSelect = document.getElementById('notes-limit-select');

    searchInput.addEventListener('input', () => {
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        viewState.search = searchInput.value.trim();
        viewState.page = 1;
        loadNotes(container);
      }, 320);
    });

    categoryInput.addEventListener('input', () => {
      clearTimeout(categoryDebounce);
      categoryDebounce = setTimeout(() => {
        viewState.category = categoryInput.value.trim();
        viewState.page = 1;
        loadNotes(container);
      }, 320);
    });

    limitSelect.addEventListener('change', () => {
      viewState.limit = Number(limitSelect.value) || 10;
      viewState.page = 1;
      loadNotes(container);
    });

    document.getElementById('notes-refresh-btn').addEventListener('click', () => loadNotes(container));

    loadNotes(container);
  }

  App.Views.Notes = { render };
})(window);
