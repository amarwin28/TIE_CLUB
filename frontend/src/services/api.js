const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api');
const BACKEND_ORIGIN = API_BASE.replace(/\/api\/?$/, '');

export function getToken() {
  return localStorage.getItem('tie_club_token');
}

export function setToken(token) {
  if (token) localStorage.setItem('tie_club_token', token);
  else localStorage.removeItem('tie_club_token');
}

export function resolveAssetUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/posters/')) {
    return url;
  }
  if (url.startsWith('/uploads/')) {
    return `${BACKEND_ORIGIN}${url}`;
  }
  return url;
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    body: isFormData
      ? options.body
      : options.body && typeof options.body !== 'string'
        ? JSON.stringify(options.body)
        : options.body,
  });

  const payload = await res.json().catch(() => ({
    success: false,
    message: 'Invalid server response.',
  }));

  if (!res.ok || payload.success === false) {
    const err = new Error(payload.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = payload.details;
    throw err;
  }

  return payload;
}
