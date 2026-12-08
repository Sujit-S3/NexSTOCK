import { systemService } from '../services/systemService.js';
import { getApiBaseUrl } from '../config.js';
import { el, clear, icon, createSkeletonRows, createErrorState } from '../utils/dom.js';

export async function renderApiDocsPage(container) {
  clear(container);
  const root = el('div', { className: 'page-enter' });
  container.appendChild(root);

  const swaggerUrl = `${getApiBaseUrl()}/docs`;
  const specUrl = `${getApiBaseUrl()}/docs.json`;

  const header = el('div', { className: 'nx-card mb-3 d-flex flex-wrap align-items-center justify-content-between gap-2' }, [
    el('div', {}, [
      el('h2', { className: 'h4 mb-1 fw-bold', text: 'RESTful API Documentation' }),
      el('p', {
        className: 'text-secondary small mb-0',
        text: 'Live OpenAPI 3.0 endpoint catalog fetched from /api/v1/docs.json.',
      }),
    ]),
    el('div', { className: 'd-flex flex-wrap gap-2' }, [
      el(
        'a',
        {
          className: 'btn-nx-primary',
          attrs: { href: swaggerUrl, target: '_blank', rel: 'noopener noreferrer' },
        },
        [icon('bi-box-arrow-up-right'), el('span', { text: 'Open Interactive Swagger UI' })]
      ),
      el(
        'a',
        {
          className: 'btn-nx-secondary',
          attrs: { href: specUrl, target: '_blank', rel: 'noopener noreferrer' },
        },
        [icon('bi-filetype-json'), el('span', { text: 'Raw OpenAPI JSON' })]
      ),
    ]),
  ]);

  const listCard = el('div', { className: 'nx-card' });
  root.append(header, listCard);

  async function loadSpec() {
    clear(listCard);
    listCard.appendChild(createSkeletonRows(6, 48));
    try {
      const spec = await systemService.getOpenApiSpec();
      clear(listCard);

      const rows = [];
      for (const [path, methods] of Object.entries(spec.paths || {})) {
        for (const [method, meta] of Object.entries(methods)) {
          rows.push({
            method: method.toUpperCase(),
            path: `/api/v1${path}`,
            tag: meta.tags?.[0] || 'General',
            summary: meta.summary || '',
          });
        }
      }

      const tbody = el('tbody');
      rows.forEach((r) => {
        const badgeCls =
          r.method === 'GET'
            ? 'nx-badge-info'
            : r.method === 'POST'
            ? 'nx-badge-success'
            : r.method === 'DELETE'
            ? 'nx-badge-danger'
            : 'nx-badge-warning';

        tbody.appendChild(
          el('tr', {}, [
            el('td', {}, [el('span', { className: `nx-badge ${badgeCls}`, text: r.method })]),
            el('td', { className: 'font-monospace small fw-semibold', text: r.path }),
            el('td', {}, [el('span', { className: 'nx-badge nx-badge-neutral', text: r.tag })]),
            el('td', { className: 'small text-secondary', text: r.summary }),
          ])
        );
      });

      listCard.append(
        el('div', { className: 'nx-card-header' }, [
          el('div', {}, [
            el('h3', { className: 'nx-card-title', text: `${spec.info?.title || 'NexSTOCK API'} (${rows.length} Endpoints)` }),
            el('p', { className: 'nx-card-subtitle', text: spec.info?.description || '' }),
          ]),
        ]),
        el('div', { className: 'nx-table-wrap' }, [
          el('table', { className: 'nx-table' }, [
            el('thead', {}, [
              el('tr', {}, [
                el('th', { text: 'Method' }),
                el('th', { text: 'Endpoint' }),
                el('th', { text: 'Module' }),
                el('th', { text: 'Description' }),
              ]),
            ]),
            tbody,
          ]),
        ])
      );
    } catch (err) {
      clear(listCard);
      listCard.appendChild(
        createErrorState({
          title: 'Could not load OpenAPI specification',
          message: err.message,
          onRetry: loadSpec,
        })
      );
    }
  }

  await loadSpec();
}
