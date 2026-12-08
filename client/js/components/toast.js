import { el, icon } from '../utils/dom.js';

const ICON_MAP = {
  success: 'bi-check-circle-fill text-success',
  error: 'bi-x-circle-fill text-danger',
  warning: 'bi-exclamation-triangle-fill text-warning',
  info: 'bi-info-circle-fill text-info',
};

export function showToast(message, type = 'info', title = '') {
  const region = document.getElementById('toast-region');
  if (!region) return;

  const heading =
    title ||
    (type === 'success'
      ? 'Success'
      : type === 'error'
      ? 'Error'
      : type === 'warning'
      ? 'Attention'
      : 'Info');

  const toastEl = el('div', { className: `nx-toast toast-${type}`, attrs: { role: 'alert' } }, [
    icon(ICON_MAP[type] || ICON_MAP.info, 'fs-5 flex-shrink-0'),
    el('div', { className: 'flex-grow-1 min-w-0' }, [
      el('div', { className: 'fw-semibold small', text: heading }),
      el('div', { className: 'small text-secondary', text: message }),
    ]),
    el(
      'button',
      {
        className: 'btn btn-sm btn-link text-secondary p-0 ms-2',
        attrs: { type: 'button', 'aria-label': 'Dismiss notification' },
        on: {
          click: () => toastEl.remove(),
        },
      },
      [icon('bi-x-lg')]
    ),
  ]);

  region.appendChild(toastEl);

  setTimeout(() => {
    if (toastEl.isConnected) {
      toastEl.remove();
    }
  }, 4500);
}
