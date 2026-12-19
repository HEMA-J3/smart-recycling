const RAW_ORIGIN = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'https://smart-recycling-a8ze.onrender.com' : '')
).replace(/\/+$/, '');

const API_BASE = RAW_ORIGIN ? `${RAW_ORIGIN}/api` : '/api';

export function getToken(): string | null {
  return localStorage.getItem('sr_token');
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem('sr_token', token);
  else localStorage.removeItem('sr_token');
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {})
  };

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const res = await fetch(`${API_BASE}${normalizedPath}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function uploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.append('image', file);
  const res = await apiFetch<{ url: string }>('/upload', {
    method: 'POST',
    body: form
  });
  return res.url;
}