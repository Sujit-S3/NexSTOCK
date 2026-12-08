import { el, icon } from '../utils/dom.js';

export function renderPagination(pagination, onPageChange) {
  const { page = 1, limit = 10, total = 0, totalPages = 1 } = pagination || {};
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);

  const info = el('div', {
    className: 'small text-secondary',
    text: `Showing ${start}–${end} of ${total} record${total === 1 ? '' : 's'}`,
  });

  const btnGroup = el('div', { className: 'nx-page-buttons' });

  const prevBtn = el(
    'button',
    {
      className: 'nx-page-btn',
      attrs: { type: 'button', disabled: page <= 1, 'aria-label': 'Previous page' },
      on: { click: () => onPageChange(page - 1) },
    },
    [icon('bi-chevron-left')]
  );
  btnGroup.appendChild(prevBtn);

  const windowStart = Math.max(1, page - 2);
  const windowEnd = Math.min(totalPages, windowStart + 4);

  for (let p = windowStart; p <= windowEnd; p += 1) {
    btnGroup.appendChild(
      el('button', {
        className: `nx-page-btn${p === page ? ' active' : ''}`,
        attrs: { type: 'button', 'aria-current': p === page ? 'page' : null },
        text: String(p),
        on: { click: () => onPageChange(p) },
      })
    );
  }

  const nextBtn = el(
    'button',
    {
      className: 'nx-page-btn',
      attrs: { type: 'button', disabled: page >= totalPages, 'aria-label': 'Next page' },
      on: { click: () => onPageChange(page + 1) },
    },
    [icon('bi-chevron-right')]
  );
  btnGroup.appendChild(nextBtn);

  return el('div', { className: 'nx-pagination' }, [info, btnGroup]);
}
