import axios from 'axios';

export const API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  (window.location.hostname === 'localhost'
    ? 'http://localhost:8010'
    : `http://${window.location.hostname}:8010`);

const ACCESS_KEY = 'xentra_access_token';
const REFRESH_KEY = 'xentra_refresh_token';

export function getAccessToken() {
  return localStorage.getItem(ACCESS_KEY) || '';
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY) || '';
}

export function setTokens(accessToken, refreshToken) {
  if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

export const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

const PUBLIC_SUFFIXES = [
  '/authentication/login',
  '/authentication/signup',
  '/authentication/employee-login',
  '/authentication/oauth/google',
  '/authentication/otp/send',
  '/authentication/otp/verify',
  '/authentication/refresh-token',
  '/authentication/mfa-methods',
  '/authentication/passkey/',
  '/authentication/mobile/',
  '/auth/reset-request',
  '/auth/reset-complete',
  '/recovery/',
];

let isRefreshing = false;
let waitQueue = [];

function resolveQueue(err, token) {
  waitQueue.forEach((p) => (err ? p.reject(err) : p.resolve(token)));
  waitQueue = [];
}

api.interceptors.request.use((config) => {
  const url = config.url || '';
  const isPublic = PUBLIC_SUFFIXES.some((s) => url.includes(s));
  const token = getAccessToken();
  if (token && !isPublic && !config.headers?.Authorization) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const status = error?.response?.status;
    const url = original?.url || '';
    const isPublic = PUBLIC_SUFFIXES.some((s) => url.includes(s));

    if (status !== 401 || isPublic || original?._retry || !getRefreshToken()) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        waitQueue.push({
          resolve: (newToken) => {
            original.headers.Authorization = `Bearer ${newToken}`;
            resolve(api(original));
          },
          reject,
        });
      });
    }

    original._retry = true;
    isRefreshing = true;

    try {
      const res = await axios.post(`${API_BASE}/api/v1/auth/authentication/refresh-token`, {
        refreshToken: getRefreshToken(),
      });
      if (res.data?.success && res.data?.accessToken) {
        setTokens(res.data.accessToken, res.data.refreshToken);
        resolveQueue(null, res.data.accessToken);
        original.headers.Authorization = `Bearer ${res.data.accessToken}`;
        return api(original);
      }
      throw new Error('Refresh failed');
    } catch (refreshErr) {
      clearTokens();
      resolveQueue(refreshErr, null);
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
      return Promise.reject(refreshErr);
    } finally {
      isRefreshing = false;
    }
  }
);

export async function uploadFile(file, scope = 'company-logo') {
  const form = new FormData();
  form.append('file', file);
  form.append('scope', scope);
  const res = await api.post('/api/v1/hrms/files/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
}
