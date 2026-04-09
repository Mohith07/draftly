const normalizeUrl = (value?: string) => {
  if (!value) {
    return '';
  }
  return value.endsWith('/') ? value.slice(0, -1) : value;
};

export const BASE_URL: string =
  normalizeUrl(import.meta.env.VITE_APP_BASE_URL) ||
  (typeof window !== 'undefined' ? window.location.origin : '');

export const BACKEND_URL: string =
  normalizeUrl(import.meta.env.VITE_API_BASE_URL) || '/api/v1';
