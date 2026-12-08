/**
 * Safe DOM element builder — avoids HTML injection by assigning text via textContent.
 */
export function el(tag, options = {}, children = []) {
  const node = document.createElement(tag);

  if (options.className) {
    node.className = options.className;
  }
  if (options.id) {
    node.id = options.id;
  }
  if (options.text !== undefined && options.text !== null) {
    node.textContent = String(options.text);
  }
  if (options.attrs) {
    for (const [k, v] of Object.entries(options.attrs)) {
      if (v !== undefined && v !== null && v !== false) {
        node.setAttribute(k, v === true ? '' : String(v));
      }
    }
  }
  if (options.dataset) {
    for (const [k, v] of Object.entries(options.dataset)) {
      if (v !== undefined && v !== null) {
        node.dataset[k] = String(v);
      }
    }
  }
  if (options.on) {
    for (const [evt, handler] of Object.entries(options.on)) {
      node.addEventListener(evt, handler);
    }
  }

  const childList = Array.isArray(children) ? children : [children];
  for (const child of childList) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }

  return node;
}

export function clear(container) {
  while (container.firstChild) {
    container.removeChild(container.firstChild);
  }
}

export function icon(biName, extraClass = '') {
  return el('i', {
    className: `bi ${biName}${extraClass ? ` ${extraClass}` : ''}`,
    attrs: { 'aria-hidden': 'true' },
  });
}

export function createSkeletonRows(count = 5, height = 46) {
  const wrap = el('div', { className: 'd-flex flex-column gap-2' });
  for (let i = 0; i < count; i += 1) {
    wrap.appendChild(
      el('div', {
        className: 'nx-skeleton',
        attrs: { style: `height:${height}px;width:100%;` },
      })
    );
  }
  return wrap;
}

export function createEmptyState({
  iconName = 'bi-inbox',
  title = 'No records found',
  description = 'Try adjusting your filters or adding a new item.',
  actionLabel = null,
  onAction = null,
} = {}) {
  const box = el('div', { className: 'nx-empty-state' }, [
    el('div', { className: 'nx-empty-icon' }, [icon(iconName)]),
    el('h5', { className: 'mb-1', text: title }),
    el('p', { className: 'text-secondary mb-3 mx-auto', attrs: { style: 'max-width:420px;' }, text: description }),
  ]);

  if (actionLabel && typeof onAction === 'function') {
    box.appendChild(
      el(
        'button',
        {
          className: 'btn-nx-primary',
          attrs: { type: 'button' },
          on: { click: onAction },
        },
        [icon('bi-plus-lg'), el('span', { text: actionLabel })]
      )
    );
  }
  return box;
}

export function createErrorState({
  title = 'Unable to load data',
  message = 'A server or network error occurred.',
  onRetry = null,
} = {}) {
  const box = el('div', { className: 'nx-empty-state' }, [
    el('div', {
      className: 'nx-empty-icon',
      attrs: { style: 'background: rgba(239,68,68,0.12); color: #EF4444;' },
    }, [icon('bi-exclamation-triangle')]),
    el('h5', { className: 'mb-1', text: title }),
    el('p', { className: 'text-secondary mb-3 mx-auto', attrs: { style: 'max-width:460px;' }, text: message }),
  ]);

  if (typeof onRetry === 'function') {
    box.appendChild(
      el(
        'button',
        {
          className: 'btn-nx-secondary',
          attrs: { type: 'button' },
          on: { click: onRetry },
        },
        [icon('bi-arrow-clockwise'), el('span', { text: 'Retry Request' })]
      )
    );
  }
  return box;
}

export function animateCounter(element, targetValue, formatter = (v) => String(Math.round(v))) {
  const target = Number(targetValue) || 0;
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduced || target === 0) {
    element.textContent = formatter(target);
    return;
  }

  const duration = 450;
  const start = performance.now();

  function frame(now) {
    const progress = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    element.textContent = formatter(target * eased);
    if (progress < 1) {
      requestAnimationFrame(frame);
    } else {
      element.textContent = formatter(target);
    }
  }

  requestAnimationFrame(frame);
}
