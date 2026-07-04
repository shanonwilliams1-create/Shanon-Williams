import axios from 'axios';

const BASE = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({ baseURL: BASE, headers: { 'Content-Type': 'application/json' } });

export const intakeAPI = {
  startSession:   (source = 'chat', lang = 'en') => api.post('/intake/chat/start', { source, lang }),
  sendMessage:    (sessionId, message) => api.post('/intake/chat/message', { session_id: sessionId, message }),
  visitorCheck:   () => api.get('/visitor-check'),
};

export const salesAPI = {
  startSession: (plan = null, lang = 'en') => api.post('/intake/sales/start', { plan, lang }),
  sendMessage:  (sessionId, message) =>
    api.post('/intake/sales/message', { session_id: sessionId, message }),
};

export default api;
