const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const defaultProdBackend = 'https://golden-bus-backend.onrender.com';

export const API_BASE_URL =
  rawBaseUrl || (import.meta.env.PROD ? defaultProdBackend : '');

export const BACKEND_PORTAL_URL = rawBaseUrl || defaultProdBackend;

export const apiUrl = (path = '') => {
  if (!path) return API_BASE_URL || '/';
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
};

export const getAuthToken = () => localStorage.getItem('golden-bus-token');

export const getAuthHeaders = (extraHeaders = {}) => {
  const token = getAuthToken();
  return {
    ...(token ? { Authorization: `Token ${token}` } : {}),
    ...extraHeaders,
  };
};

export const apiFetch = (path, options = {}) => {
  const { headers = {}, credentials = 'include', ...rest } = options;
  return fetch(apiUrl(path), {
    credentials,
    headers: getAuthHeaders(headers),
    ...rest,
  });
};

export const isAdminUser = (user) =>
  Boolean(user && user.is_active !== false && (user.is_superuser || user.user_type === 'admin'));

export const isStaffUser = (user) =>
  Boolean(
    user &&
      user.is_active !== false &&
      (user.is_superuser || user.user_type === 'admin' || user.user_type === 'staff' || user.is_staff)
  );

export const getPostLoginRoute = (user) => {
  if (isAdminUser(user)) return '/admin';
  if (isStaffUser(user)) return '/staff';
  return '/';
};
