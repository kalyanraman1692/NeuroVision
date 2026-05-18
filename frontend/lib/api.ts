import axios, { isAxiosError } from 'axios';

/**
 * Resolves the API base URL for the current environment.
 * If you open the app via http://192.168.x.x:3000 but .env points at http://localhost:8000,
 * requests from other devices would hit the wrong host — so we mirror the page hostname.
 */
export function getApiBaseUrl(): string {
  const fromEnv = process.env.NEXT_PUBLIC_API_URL?.trim();

  if (typeof window !== 'undefined') {
    const pageHost = window.location.hostname;
    if (fromEnv) {
      try {
        const u = new URL(fromEnv);
        const envHost = u.hostname;
        const envIsLoopback = envHost === 'localhost' || envHost === '127.0.0.1';
        const pageIsLoopback = pageHost === 'localhost' || pageHost === '127.0.0.1';
        if (envIsLoopback && !pageIsLoopback) {
          u.hostname = pageHost;
          return u.href.replace(/\/+$/, '');
        }
      } catch {
        /* ignore invalid NEXT_PUBLIC_API_URL */
      }
      return fromEnv.replace(/\/+$/, '');
    }
    return `${window.location.protocol}//${pageHost}:8000/api/v1`;
  }

  return fromEnv?.replace(/\/+$/, '') || 'http://127.0.0.1:8000/api/v1';
}

/** API origin without /api/v1 suffix — for static assets like TTS audio files. */
export function getApiOrigin(): string {
  return getApiBaseUrl().replace(/\/api\/v1\/?$/, '');
}

export const api = axios.create({
  baseURL: '',
});

api.interceptors.request.use(
  (config) => {
    config.baseURL = getApiBaseUrl();
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('access_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('access_token');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export function getApiErrorDetail(err: unknown, fallback: string): string {
  if (isAxiosError(err)) {
    if (err.response == null && (err.code === 'ERR_NETWORK' || err.message === 'Network Error')) {
      return (
        'Cannot reach the API server. Start the FastAPI backend (port 8000) and ensure the URL matches how you open the app ' +
        '(localhost vs your LAN IP).'
      );
    }
    const detail = err.response?.data as { detail?: unknown } | undefined;
    const d = detail?.detail;
    if (typeof d === 'string') return d;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

/** Human-readable relative time (e.g. "10 mins ago"). */
export function formatRelativeTime(isoDate: string): string {
  const then = new Date(isoDate).getTime();
  const diffSec = Math.floor((Date.now() - then) / 1000);
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} mins ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} hours ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)} days ago`;
  return new Date(isoDate).toLocaleDateString();
}
