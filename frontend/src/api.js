import axios from 'axios';

const rawEnvBase = import.meta.env?.VITE_API_BASE_URL?.trim();
export const BACKEND_ORIGIN = (
  rawEnvBase || 'https://bulk-mail-sender-bi9v.onrender.com'
).replace(/\/+$/, '');

export const resolveBackendUrl = (urlOrPath) => {
  if (!urlOrPath) return '';
  const str = String(urlOrPath).trim();
  if (/^(https?:|data:|blob:)/i.test(str)) return str;
  return `${BACKEND_ORIGIN}${str.startsWith('/') ? str : `/${str}`}`;
};

const api = axios.create({
  baseURL: `${BACKEND_ORIGIN}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 90000,
});

const RETRYABLE_STATUSES = new Set([502, 503, 504]);

// Response interceptor for Render cold-start retries and clear errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    const isGet = (config?.method || '').toLowerCase() === 'get';
    const isTransient = !error.response || RETRYABLE_STATUSES.has(error.response.status);

    if (config && isGet && isTransient && (config._retryCount || 0) < 2) {
      config._retryCount = (config._retryCount || 0) + 1;
      await new Promise((resolve) => setTimeout(resolve, 2500));
      return api(config);
    }

    const message = error.response?.data?.detail || error.message || 'An error occurred';
    return Promise.reject(new Error(message));
  }
);

export default api;
