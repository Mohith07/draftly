import decodeJwt from 'jwt-decode';

type SessionClaims = {
  exp?: number;
  permissions?: string;
  type?: string;
};

const TOKEN_STORAGE_KEY = 'token';
const PERMISSIONS_STORAGE_KEY = 'permissions';
const VALID_PERMISSIONS = new Set(['user', 'admin']);
const REFRESH_ENDPOINT = '/api/refresh';
const LOGOUT_ENDPOINT = '/api/logout';

let refreshPromise: Promise<string | null> | null = null;

const hasStorage = () => typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

const getErrorMessage = (data: any, fallback: string) => {
  if (!data) {
    return fallback;
  }
  if (typeof data === 'string') {
    return data;
  }
  if (data.message) {
    return data.message;
  }
  if (data.detail) {
    return data.detail;
  }
  if (data.error) {
    return data.error;
  }
  return fallback;
};

const clearSession = () => {
  if (!hasStorage()) {
    return;
  }
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  window.localStorage.removeItem(PERMISSIONS_STORAGE_KEY);
};

const decodeSessionToken = (token: string): SessionClaims | null => {
  try {
    return decodeJwt<SessionClaims>(token);
  } catch {
    return null;
  }
};

const isAccessToken = (claims: SessionClaims | null): boolean => {
  if (!claims) {
    return false;
  }
  return !claims.type || claims.type === 'access';
};

const isTokenExpired = (claims: SessionClaims | null): boolean => {
  if (!claims || typeof claims.exp !== 'number') {
    return true;
  }
  return claims.exp <= Math.floor(Date.now() / 1000);
};

const normalizePermissions = (permissions?: string | null): string | null => {
  if (!permissions || !VALID_PERMISSIONS.has(permissions)) {
    return null;
  }
  return permissions;
};

const parseJsonSafely = async (response: Response) => {
  try {
    return await response.json();
  } catch {
    return null;
  }
};

const getRequestUrl = (input: RequestInfo | URL) => {
  if (typeof input === 'string') {
    return input;
  }
  if (input instanceof URL) {
    return input.toString();
  }
  return input.url;
};

const isAuthControlRequest = (input: RequestInfo | URL) => {
  const url = getRequestUrl(input);
  return url.includes(REFRESH_ENDPOINT) || url.includes(LOGOUT_ENDPOINT);
};

const createRequestInput = (input: RequestInfo | URL) => {
  if (input instanceof Request) {
    return input.clone();
  }
  return input;
};

const buildRequestHeaders = (init: RequestInit, token: string | null) => {
  const headers = new Headers(init.headers ?? undefined);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  } else {
    headers.delete('Authorization');
  }
  return headers;
};

const performAuthenticatedFetch = (
  input: RequestInfo | URL,
  init: RequestInit,
  token: string | null
) => {
  return fetch(createRequestInput(input), {
    ...init,
    credentials: 'include',
    headers: buildRequestHeaders(init, token),
  });
};

export const storeSession = (accessToken: string) => {
  const claims = decodeSessionToken(accessToken);
  if (!isAccessToken(claims) || isTokenExpired(claims)) {
    clearSession();
    throw new Error('Received an invalid or expired session token');
  }

  if (!hasStorage()) {
    return;
  }

  window.localStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
  window.localStorage.setItem(
    PERMISSIONS_STORAGE_KEY,
    normalizePermissions(claims?.permissions) || 'user'
  );
};

export const logout = () => {
  clearSession();
};

export const logoutAndRevoke = async () => {
  try {
    await fetch(LOGOUT_ENDPOINT, {
      method: 'POST',
      credentials: 'include',
    });
  } finally {
    clearSession();
  }
};

export const getToken = (): string | null => {
  if (!hasStorage()) {
    return null;
  }

  const token = window.localStorage.getItem(TOKEN_STORAGE_KEY);
  if (!token) {
    return null;
  }

  const claims = decodeSessionToken(token);
  if (!isAccessToken(claims) || isTokenExpired(claims)) {
    clearSession();
    return null;
  }

  return token;
};

export const getPermissions = (): string | null => {
  const token = getToken();
  if (!token || !hasStorage()) {
    return null;
  }

  const storedPermissions = normalizePermissions(window.localStorage.getItem(PERMISSIONS_STORAGE_KEY));
  if (storedPermissions) {
    return storedPermissions;
  }

  const claims = decodeSessionToken(token);
  const permissions = normalizePermissions(claims?.permissions) || 'user';
  window.localStorage.setItem(PERMISSIONS_STORAGE_KEY, permissions);
  return permissions;
};

export const isAuthenticated = () => {
  return Boolean(getToken());
};

export const refreshSession = async (): Promise<string | null> => {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(REFRESH_ENDPOINT, {
        method: 'POST',
        credentials: 'include',
      });

      const data = await parseJsonSafely(response);
      if (!response.ok || !data?.access_token) {
        clearSession();
        return null;
      }

      storeSession(data.access_token);
      return data.access_token as string;
    } catch {
      clearSession();
      return null;
    }
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
};

export const bootstrapSession = async (): Promise<boolean> => {
  if (getToken()) {
    return true;
  }

  return Boolean(await refreshSession());
};

export const authFetch = async (
  input: RequestInfo | URL,
  init: RequestInit = {}
) => {
  let response = await performAuthenticatedFetch(input, init, getToken());

  if (response.status === 401 && !isAuthControlRequest(input)) {
    const refreshedToken = await refreshSession();
    if (refreshedToken) {
      response = await performAuthenticatedFetch(input, init, refreshedToken);
    }
  }

  if (response.status === 401 || response.status === 403) {
    clearSession();
  }

  return response;
};

export const login = async (email: string, password: string) => {
  if (!(email.length > 0) || !(password.length > 0)) {
    throw new Error('Email or password was not provided');
  }

  const formData = new FormData();
  formData.append('username', email);
  formData.append('password', password);

  const response = await fetch('/api/token', {
    method: 'POST',
    body: formData,
    credentials: 'include',
  });

  const data = await parseJsonSafely(response);
  if (!response.ok) {
    const message = getErrorMessage(data, response.statusText || 'Login failed');
    throw new Error(message);
  }

  if (data?.access_token) {
    storeSession(data.access_token);
  }

  return data;
};

export const signUp = async (
  email: string,
  password: string,
  passwordConfirmation: string
) => {
  if (!(email.length > 0)) {
    throw new Error('Email was not provided');
  }
  if (!(password.length > 0)) {
    throw new Error('Password was not provided');
  }
  if (!(passwordConfirmation.length > 0)) {
    throw new Error('Password confirmation was not provided');
  }

  const formData = new FormData();
  formData.append('username', email);
  formData.append('password', password);

  const response = await fetch('/api/signup', {
    method: 'POST',
    body: formData,
    credentials: 'include',
  });

  const data = await parseJsonSafely(response);
  if (!response.ok) {
    const message = getErrorMessage(data, response.statusText || 'Signup failed');
    throw new Error(message);
  }

  if (data?.access_token) {
    storeSession(data.access_token);
  }

  return data;
};
