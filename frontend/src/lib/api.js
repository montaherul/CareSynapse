export async function apiFetch(path, options = {}) {
  const token = sessionStorage.getItem('caresynapse-token');
  const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
  let baseUrl = '';

  if (configuredBaseUrl) {
    baseUrl = configuredBaseUrl.replace(/\/+$/, '');
    if (!baseUrl.endsWith('/api')) baseUrl = `${baseUrl}/api`;
  } else {
    baseUrl = '/api';
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers
    }
  });
  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await response.json() : null;
  if (!response.ok) {
    throw new Error(payload?.error || `Request failed with status ${response.status}.`);
  }
  return payload;
}
