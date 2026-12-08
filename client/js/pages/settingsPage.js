import { APP_CONFIG, getApiBaseUrl, setApiBaseUrl } from '../config.js';
import { systemService } from '../services/systemService.js';
import { el, clear, icon, createSkeletonRows } from '../utils/dom.js';
import {
  getTheme,
  applyTheme,
  getDefaultPageSize,
  setDefaultPageSize,
} from '../utils/uiPreferences.js';
import { showToast } from '../components/toast.js';

export async function renderSettingsPage(container, ctx) {
  clear(container);
  const root = el('div', { className: 'page-enter' });
  container.appendChild(root);

  const apiUrlInput = el('input', {
    id: 'set-apiUrl',
    className: 'nx-input font-monospace',
    attrs: { type: 'text', value: getApiBaseUrl() },
  });

  const themeSelect = el('select', { id: 'set-theme', className: 'nx-select' }, [
    el('option', { attrs: { value: 'dark' }, text: 'Enterprise Graphite (Dark)' }),
    el('option', { attrs: { value: 'light' }, text: 'Crisp Ivory (Light)' }),
  ]);
  themeSelect.value = getTheme();

  const pageSizeSelect = el('select', { id: 'set-pageSize', className: 'nx-select' }, [
    el('option', { attrs: { value: '10' }, text: '10 rows per page' }),
    el('option', { attrs: { value: '20' }, text: '20 rows per page' }),
    el('option', { attrs: { value: '50' }, text: '50 rows per page' }),
  ]);
  pageSizeSelect.value = String(getDefaultPageSize());

  const healthCard = el('div', { className: 'nx-card' }, [
    el('h3', { className: 'nx-card-title mb-2', text: 'Live Server & MongoDB Diagnostics' }),
    createSkeletonRows(2, 36),
  ]);

  const formCard = el('div', { className: 'nx-card mb-3' }, [
    el('h2', { className: 'h4 fw-bold mb-1', text: 'Platform Settings' }),
    el('p', {
      className: 'text-secondary small mb-4',
      text: 'Configure UI appearance, pagination preferences, and backend REST API connectivity.',
    }),
    el('div', { className: 'row g-3' }, [
      el('div', { className: 'col-12 col-md-6' }, [
        el('label', { className: 'nx-form-label', attrs: { for: 'set-theme' }, text: 'Interface Theme' }),
        themeSelect,
      ]),
      el('div', { className: 'col-12 col-md-6' }, [
        el('label', { className: 'nx-form-label', attrs: { for: 'set-pageSize' }, text: 'Default Table Page Size' }),
        pageSizeSelect,
      ]),
      el('div', { className: 'col-12' }, [
        el('label', { className: 'nx-form-label', attrs: { for: 'set-apiUrl' }, text: 'Backend API Base URL' }),
        apiUrlInput,
        el('div', { className: 'small text-muted mt-1', text: `Default same-origin path: ${APP_CONFIG.defaultApiBaseUrl}` }),
      ]),
    ]),
    el('div', { className: 'd-flex flex-wrap gap-2 mt-4' }, [
      el(
        'button',
        {
          className: 'btn-nx-primary',
          attrs: { type: 'button' },
          on: {
            click: async () => {
              setApiBaseUrl(apiUrlInput.value);
              applyTheme(themeSelect.value);
              setDefaultPageSize(parseInt(pageSizeSelect.value, 10));
              ctx.syncThemeUi();
              showToast('Settings saved', 'success');
              await loadHealth();
            },
          },
        },
        [icon('bi-check2-circle'), el('span', { text: 'Save Preferences' })]
      ),
      el(
        'button',
        {
          className: 'btn-nx-secondary',
          attrs: { type: 'button' },
          on: {
            click: async () => {
              apiUrlInput.value = APP_CONFIG.defaultApiBaseUrl;
              setApiBaseUrl(APP_CONFIG.defaultApiBaseUrl);
              showToast('API Base URL reset to default', 'info');
              await loadHealth();
            },
          },
        },
        [icon('bi-arrow-counterclockwise'), el('span', { text: 'Reset API URL' })]
      ),
    ]),
  ]);

  root.append(formCard, healthCard);

  async function loadHealth() {
    clear(healthCard);
    healthCard.append(
      el('div', { className: 'nx-card-header' }, [
        el('h3', { className: 'nx-card-title', text: 'Live Server & MongoDB Diagnostics' }),
        el(
          'button',
          {
            className: 'btn-nx-secondary btn-sm',
            attrs: { type: 'button' },
            on: { click: loadHealth },
          },
          [icon('bi-arrow-clockwise'), el('span', { text: 'Refresh' })]
        ),
      ])
    );

    try {
      const res = await systemService.getHealth();
      const d = res.data;
      const db = d.database || {};

      healthCard.appendChild(
        el('div', { className: 'row g-3 small' }, [
          el('div', { className: 'col-12 col-md-4' }, [
            el('div', { className: 'text-muted', text: 'API Service' }),
            el('div', { className: 'fw-semibold text-success', text: `${d.service} v${d.version}` }),
          ]),
          el('div', { className: 'col-12 col-md-4' }, [
            el('div', { className: 'text-muted', text: 'Database State' }),
            el('div', {
              className: 'fw-semibold',
              text: `${db.state} (${db.database || 'nexstock'})`,
            }),
          ]),
          el('div', { className: 'col-12 col-md-4' }, [
            el('div', { className: 'text-muted', text: 'Transaction Engine' }),
            el('div', {
              className: 'fw-semibold',
              text: db.transactionsSupported
                ? 'MongoDB Replica Set (Multi-Doc ACID)'
                : 'Standalone Atomic Fallback',
            }),
          ]),
        ])
      );
    } catch (err) {
      healthCard.appendChild(
        el('div', { className: 'text-danger small', text: `Health check failed: ${err.message}` })
      );
    }
  }

  await loadHealth();
}
