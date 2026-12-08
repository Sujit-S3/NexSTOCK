import { el, clear, icon } from '../utils/dom.js';

let activeCleanup = null;

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.classList.remove('open');
  root.setAttribute('aria-hidden', 'true');
  clear(root);
  if (typeof activeCleanup === 'function') {
    activeCleanup();
    activeCleanup = null;
  }
}

export function openModal({ title, bodyNode, footerNodes = [], size = 'md' } = {}) {
  const root = document.getElementById('modal-root');
  if (!root) return;

  closeModal();

  const previousFocus = document.activeElement;
  const dialog = el(
    'div',
    {
      className: `nx-modal-dialog${size === 'lg' ? ' modal-lg' : ''}`,
      attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'nx-modal-title' },
    },
    [
      el('div', { className: 'd-flex align-items-center justify-content-between mb-3 pb-2 border-bottom', attrs: { style: 'border-color: var(--nx-border) !important;' } }, [
        el('h5', { id: 'nx-modal-title', className: 'm-0 fw-bold', text: title || 'Dialog' }),
        el(
          'button',
          {
            className: 'btn-icon',
            attrs: { type: 'button', 'aria-label': 'Close dialog' },
            on: { click: closeModal },
          },
          [icon('bi-x-lg')]
        ),
      ]),
      el('div', { className: 'mb-3' }, [bodyNode]),
    ]
  );

  if (footerNodes.length > 0) {
    dialog.appendChild(
      el('div', { className: 'd-flex flex-wrap justify-content-end gap-2 pt-2 border-top', attrs: { style: 'border-color: var(--nx-border) !important;' } }, footerNodes)
    );
  }

  root.appendChild(dialog);
  root.classList.add('open');
  root.setAttribute('aria-hidden', 'false');

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      closeModal();
    }
  };
  const onBackdropClick = (e) => {
    if (e.target === root) {
      closeModal();
    }
  };

  document.addEventListener('keydown', onKeyDown);
  root.addEventListener('click', onBackdropClick);

  activeCleanup = () => {
    document.removeEventListener('keydown', onKeyDown);
    root.removeEventListener('click', onBackdropClick);
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus();
    }
  };

  const firstFocusable = dialog.querySelector('input, select, textarea, button:not([aria-label="Close dialog"])');
  if (firstFocusable) {
    firstFocusable.focus();
  }
}

export function confirmAction({
  title = 'Confirm Action',
  message = 'Are you sure you want to continue?',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  danger = true,
} = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      closeModal();
      resolve(val);
    };

    const bodyNode = el('p', { className: 'text-secondary mb-0', text: message });
    const cancelBtn = el('button', {
      className: 'btn-nx-secondary',
      attrs: { type: 'button' },
      text: cancelText,
      on: { click: () => finish(false) },
    });
    const confirmBtn = el('button', {
      className: danger ? 'btn-nx-danger' : 'btn-nx-primary',
      attrs: { type: 'button' },
      text: confirmText,
      on: { click: () => finish(true) },
    });

    openModal({
      title,
      bodyNode,
      footerNodes: [cancelBtn, confirmBtn],
    });

    const originalCleanup = activeCleanup;
    activeCleanup = () => {
      if (originalCleanup) originalCleanup();
      if (!settled) {
        settled = true;
        resolve(false);
      }
    };
  });
}
