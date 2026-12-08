import { el, clear, icon } from '../utils/dom.js';

export function renderNotFoundPage(container, ctx) {
  clear(container);

  const card = el('div', { className: 'nx-card page-enter text-center py-5' }, [
    el('div', { className: 'nx-empty-icon mb-3' }, [icon('bi-signpost-split')]),
    el('div', { className: 'nx-badge nx-badge-warning mb-2', text: '404 — Route Not Found' }),
    el('h2', { className: 'h3 fw-bold mb-2', text: 'Page Not Found' }),
    el('p', {
      className: 'text-secondary mx-auto mb-4',
      attrs: { style: 'max-width:440px;' },
      text: 'The requested NexSTOCK workspace view does not exist or may have moved.',
    }),
    el('div', { className: 'd-flex justify-content-center gap-2 flex-wrap' }, [
      el(
        'button',
        {
          className: 'btn-nx-primary',
          attrs: { type: 'button' },
          on: { click: () => ctx.navigate('/dashboard') },
        },
        [icon('bi-speedometer2'), el('span', { text: 'Return to Dashboard' })]
      ),
      el(
        'button',
        {
          className: 'btn-nx-secondary',
          attrs: { type: 'button' },
          on: { click: () => ctx.navigate('/products') },
        },
        [icon('bi-box-seam'), el('span', { text: 'Browse Products' })]
      ),
    ]),
  ]);

  container.appendChild(card);
}
