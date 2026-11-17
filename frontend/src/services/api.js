import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const PROTECTED_PATHS = [
  '/dashboard/leads',
  '/dashboard/outreach',
  '/dashboard/appointments',
  '/dashboard/followups',
  '/dashboard/reviews',
  '/dashboard/referrals',
  '/dashboard/settings',
  '/dashboard/founders-vault',
  '/dashboard/intake',
  '/subscription',
];

const isProtected = () =>
  PROTECTED_PATHS.some((p) => window.location.pathname.startsWith(p));

api.interceptors.response.use(
  (res) => res,
  (err) => {
    // Only redirect to login if the user HAD a token that expired/was rejected.
    // Public visitors (no token) should never be forced to log in.
    const hadToken = !!localStorage.getItem('access_token');
    if (
      err.response?.status === 401 &&
      hadToken &&
      !window.location.pathname.includes('/auth/')
    ) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      window.location.href = '/auth/login';
    }
    return Promise.reject(err);
  }
);

export const authAPI = {
  signup: (data) => api.post('/auth/signup', data),
  login: (data) => api.post('/auth/login', data),
  refresh: (token) => api.post('/auth/refresh', { refresh_token: token }),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (email, newPassword) => api.post('/auth/reset-password', { email, new_password: newPassword }),
};

export const leadsAPI = {
  list: (params) => api.get('/leads', { params }),
  get: (id) => api.get(`/leads/${id}`),
  updateStatus: (id, status) => api.patch(`/leads/${id}`, { status }),
  contact: (id, data) => api.post(`/leads/${id}/contact`, data),
};

export const outreachAPI = {
  list: (params) => api.get('/outreach', { params }),
  create: (data) => api.post('/outreach', data),
  send: (id) => api.post(`/outreach/${id}/send`),
};

export const appointmentsAPI = {
  list: () => api.get('/appointments'),
  create: (data) => api.post('/appointments', data),
  cancel: (id) => api.delete(`/appointments/${id}`),
};

export const followupsAPI = {
  list: () => api.get('/followups'),
  trigger: (id) => api.post(`/followups/${id}/trigger`),
};

export const reviewsAPI = {
  list: () => api.get('/reviews'),
  request: (leadId) => api.post('/reviews/request', { lead_id: leadId }),
};

export const referralsAPI = {
  list: () => api.get('/referrals'),
  create: (data) => api.post('/referrals', data),
};

export const subscriptionsAPI = {
  listPlans: () => api.get('/subscriptions/plans'),
  createCheckout: (data) => api.post('/subscriptions/create-checkout', data),
  current: () => api.get('/subscriptions/current'),
};

export const usersAPI = {
  getMe: () => api.get('/users/me'),
  updateMe: (data) => api.patch('/users/me', data),
  updateZipCodes: (zipCodes) => api.put('/users/zip-codes', zipCodes),
  updateTrades: (trades) => api.put('/users/trades', trades),
  updateConnectedAccounts: (accounts) => api.put('/users/connected-accounts', accounts),
  upgrade: (tier) => api.post('/users/upgrade', { tier }),
};

export const trialAPI = {
  status: () => api.get('/leads/trial-status'),
};

export const videoAPI = {
  pricing: () => api.get('/video-trailers/pricing'),
  createOrder: (formData) => api.post('/video-trailers/orders', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  listOrders: () => api.get('/video-trailers/orders'),
  getOrder: (id) => api.get(`/video-trailers/orders/${id}`),
  balance: () => api.get('/video-trailers/balance'),
};

export const groupsAPI = {
  list: (params) => api.get('/groups', { params }),
  get: (id) => api.get(`/groups/${id}`),
  signup: (groupId, data) => api.post(`/groups/${groupId}/signup`, data),
};

export const newsAPI = {
  list: (params) => api.get('/news', { params }),
  get: (slug) => api.get(`/news/${slug}`),
  featured: () => api.get('/news/featured'),
  create: (data) => api.post('/news', data),
};

export const intakeAPI = {
  startSession: (source = 'chat') => api.post('/intake/chat/start', { source }),
  sendMessage: (sessionId, message) => api.post('/intake/chat/message', { session_id: sessionId, message }),
  listLeads: (params) => api.get('/intake/leads', { params }),
  getLead: (id) => api.get(`/intake/leads/${id}`),
  updateStatus: (id, status) => api.patch(`/intake/leads/${id}/status`, { status }),
  simulateCall: () => api.post('/intake/test/simulate-call'),
};

export default api;
