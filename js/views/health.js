(function (global) {
  'use strict';

  const App = (global.NodeBookApp = global.NodeBookApp || {});
  App.Views = App.Views || {};

  function renderProbeCard(title, endpoint, result) {
    const ok = result.ok;
    const badgeClass = ok ? 'badge-success' : 'badge-danger';
    const statusLabel = ok ? `HTTP ${result.status} • ${result.latencyMs}ms` : result.status ? `HTTP ${result.status}` : 'Unreachable';

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">${App.Format.escapeHtml(title)}</div>
            <div class="card-subtitle mono">${App.Format.escapeHtml(endpoint)}</div>
          </div>
          <span class="badge ${badgeClass}">
            <span class="badge-dot"></span> ${App.Format.escapeHtml(statusLabel)}
          </span>
        </div>
        <div class="card-body">
          <pre class="json-viewer">${App.Format.escapeHtml(
            JSON.stringify(result.payload ?? { error: result.error }, null, 2)
          )}</pre>
        </div>
      </div>
    `;
  }

  async function runChecks(container) {
    const resultsEl = container.querySelector('#health-results-grid');
    if (!resultsEl) return;
    resultsEl.innerHTML = App.UI.loadingHtml('Running server & database health checks...');

    const probe = async (fn) => {
      try {
        const res = await fn();
        return { ok: true, status: res.status, latencyMs: res.latencyMs, payload: res.data };
      } catch (err) {
        return { ok: false, status: err.status || 0, error: err.message, payload: err.payload };
      }
    };

    const [rootResult, dbResult] = await Promise.all([
      probe(() => App.Api.health.root()),
      probe(() => App.Api.health.database()),
    ]);

    resultsEl.innerHTML = `
      ${renderProbeCard('Root API Health', 'GET /', rootResult)}
      ${renderProbeCard('Database Health', 'GET /health', dbResult)}
    `;
  }

  function render(container) {
    const currentBase = App.Store.getBaseUrl();
    const envs = App.Config.ENVIRONMENTS;

    container.innerHTML = `
      <div class="fade-in">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px; gap: 12px; flex-wrap: wrap;">
          <div>
            <h2 style="font-size: 20px;">System &amp; Database Health</h2>
            <p class="text-muted" style="font-size: 13px;">Live diagnostics for <span class="mono">GET /</span> and <span class="mono">GET /health</span>, plus API target configuration</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="health-run-btn">
            ${App.Icons.get('refresh')} Run Health Checks
          </button>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">API Target Environment</div>
              <div class="card-subtitle">Switch between Production (Render), Localhost (:6000), or a custom base URL</div>
            </div>
          </div>
          <div class="card-body">
            <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center;">
              <button type="button" class="btn ${currentBase === envs.production.baseUrl ? 'btn-primary' : 'btn-secondary'} btn-sm" id="env-btn-prod">
                Production (Render)
              </button>
              <button type="button" class="btn ${currentBase === envs.local.baseUrl ? 'btn-primary' : 'btn-secondary'} btn-sm" id="env-btn-local">
                Localhost (http://localhost:6000)
              </button>
              <form id="custom-env-form" style="display: flex; gap: 8px; flex: 1; min-width: 260px;">
                <input
                  id="custom-env-input"
                  type="url"
                  class="form-control"
                  value="${App.Format.escapeHtml(currentBase)}"
                  placeholder="https://..."
                  required
                />
                <button type="submit" class="btn btn-secondary btn-sm">Apply URL</button>
              </form>
            </div>
          </div>
        </div>

        <div id="health-results-grid" class="health-grid"></div>
      </div>
    `;

    document.getElementById('health-run-btn').addEventListener('click', () => runChecks(container));

    document.getElementById('env-btn-prod').addEventListener('click', () => {
      App.Store.setBaseUrl(envs.production.baseUrl);
      App.UI.toast('Switched API base URL to Production (Render).', 'info');
      render(container);
    });

    document.getElementById('env-btn-local').addEventListener('click', () => {
      App.Store.setBaseUrl(envs.local.baseUrl);
      App.UI.toast('Switched API base URL to http://localhost:6000.', 'info');
      render(container);
    });

    document.getElementById('custom-env-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = document.getElementById('custom-env-input').value.trim();
      if (!val) return;
      App.Store.setBaseUrl(val);
      App.UI.toast(`API base URL updated to ${App.Store.getBaseUrl()}`, 'info');
      render(container);
    });

    runChecks(container);
  }

  App.Views.Health = { render };
})(window);
