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
  timeout: 60000,
});

// Response interceptor for clear errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.detail || error.message || 'An error occurred';
    return Promise.reject(new Error(message));
  }
);

export default api;
