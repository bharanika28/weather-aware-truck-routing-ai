
import axios from 'axios';

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000',
  timeout: 90000,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    let message;

    if (error.code === 'ECONNABORTED') {
      message = 'Route analysis timed out. Please try again.';
    } else if (!error.response) {
      message = 'Cannot connect to Django backend. Check that the backend is running.';
    } else {
      const d = error.response.data;
      message = d?.detail || d?.error || d?.message || `Request failed with status ${error.response.status}.`;
    }

    return Promise.reject(new Error(message));
  },
);

export default axiosInstance;
