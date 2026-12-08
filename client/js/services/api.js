import { APP_CONFIG, getApiBaseUrl } from '../config.js';

export class ApiClientError extends Error {
  constructor({
    message = 'Request failed',
    status = 0,
    errors = [],
    isNetworkError = false,
    isTimeout = false,
    isAborted = false,
  } = {}) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.errors = Array.isArray(errors) ? errors : [];
    this.isNetworkError = isNetworkError;
    this.isTimeout = isTimeout;
    this.isAborted = isAborted;
  }
}

export function createAbortScope() {
  let controller = null;
  return {
    nextSignal() {
      if (controller) {
        controller.abort('superseded');
      }
      controller = new AbortController();
      return controller.signal;
    },
    abort() {
      if (controller) {
        controller.abort('unmounted');
        controller = null;
      }
    },
  };
}

function buildUrl(endpoint, query = {}) {
  const base = getApiBaseUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const fullPath = `${base}${cleanEndpoint}`;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query || {})) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `${fullPath}?${qs}` : fullPath;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function apiRequest(
  endpoint,
  {
    method = 'GET',
    body = undefined,
    query = undefined,
    headers = {},
    signal = undefined,
    timeoutMs = APP_CONFIG.requestTimeoutMs,
    retries = undefined,
    responseType = 'json',
  } = {}
) {
  const upperMethod = method.toUpperCase();
  const isSafeRead = upperMethod === 'GET' || upperMethod === 'HEAD';
  const maxRetries = retries !== undefined ? retries : isSafeRead ? 2 : 0;

  const url = buildUrl(endpoint, query);

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const timeoutController = new AbortController();
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      timeoutController.abort('timeout');
    }, timeoutMs);

    const onExternalAbort = () => {
      timeoutController.abort('caller');
    };

    if (signal) {
      if (signal.aborted) {
        clearTimeout(timer);
        throw new ApiClientError({ message: 'Request cancelled', isAborted: true });
      }
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      const fetchHeaders = { ...headers };
      const fetchOptions = {
        method: upperMethod,
        headers: fetchHeaders,
        signal: timeoutController.signal,
      };

      if (body !== undefined && upperMethod !== 'GET' && upperMethod !== 'HEAD') {
        fetchHeaders['Content-Type'] = fetchHeaders['Content-Type'] || 'application/json';
        fetchOptions.body = typeof body === 'string' ? body : JSON.stringify(body);
      }

      const response = await fetch(url, fetchOptions);
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onExternalAbort);

      if (response.status === 204) {
        return { success: true, data: null };
      }

      if (responseType === 'text') {
        const text = await response.text();
        if (!response.ok) {
          throw new ApiClientError({
            message: `Request failed with status ${response.status}`,
            status: response.status,
          });
        }
        return text;
      }

      let parsed = null;
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        parsed = await response.json();
      } else {
        const text = await response.text();
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = { success: response.ok, message: text || response.statusText };
        }
      }

      if (!response.ok) {
        const shouldRetryStatus = isSafeRead && (response.status === 502 || response.status === 503);
        if (shouldRetryStatus && attempt < maxRetries) {
          await wait(250 * (attempt + 1));
          continue;
        }

        throw new ApiClientError({
          message: parsed?.message || `Server error (${response.status})`,
          status: response.status,
          errors: parsed?.errors || [],
        });
      }

      return parsed;
    } catch (err) {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onExternalAbort);

      if (err instanceof ApiClientError) {
        throw err;
      }

      if (err?.name === 'AbortError' || timeoutController.signal.aborted) {
        if (timedOut) {
          if (isSafeRead && attempt < maxRetries) {
            await wait(250 * (attempt + 1));
            continue;
          }
          throw new ApiClientError({
            message: 'Request timed out. The server took too long to respond.',
            isTimeout: true,
          });
        }
        throw new ApiClientError({ message: 'Request cancelled', isAborted: true });
      }

      if (isSafeRead && attempt < maxRetries) {
        await wait(250 * (attempt + 1));
        continue;
      }

      throw new ApiClientError({
        message: 'Network unavailable or server unreachable. Please check your connection.',
        isNetworkError: true,
      });
    }
  }

  throw new ApiClientError({ message: 'Unexpected API client failure' });
}

export const api = {
  get: (endpoint, options = {}) => apiRequest(endpoint, { ...options, method: 'GET' }),
  post: (endpoint, body, options = {}) => apiRequest(endpoint, { ...options, method: 'POST', body }),
  put: (endpoint, body, options = {}) => apiRequest(endpoint, { ...options, method: 'PUT', body }),
  patch: (endpoint, body, options = {}) => apiRequest(endpoint, { ...options, method: 'PATCH', body }),
  delete: (endpoint, options = {}) => apiRequest(endpoint, { ...options, method: 'DELETE' }),
};
