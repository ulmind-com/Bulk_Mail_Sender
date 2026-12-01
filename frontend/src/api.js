import axios from 'axios';

const envBase = import.meta.env?.VITE_API_BASE_URL?.trim();
const api = axios.create({
  baseURL: envBase ? `${envBase.replace(/\/+$/, '')}/api` : '/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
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
