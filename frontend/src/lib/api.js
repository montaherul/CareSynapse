export async function apiFetch(path, options = {}) {
  const token = localStorage.getItem('caresynapse_token');
  const baseUrl = (import.meta.env.VITE_API_URL || 'https://caresynapse.onrender.com').replace(/\/$/, '');
  const response = await fetch(`${baseUrl}/api${path}`, {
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
