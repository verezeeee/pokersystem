import axios from 'axios';

const API_BASE = '/api';

const api = axios.create({ baseURL: API_BASE });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('poker_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('poker_token');
      localStorage.removeItem('poker_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);

export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
};

export const clubsApi = {
  list: () => api.get('/clubs').then((r) => r.data),
  getById: (id: string) => api.get(`/clubs/${id}`).then((r) => r.data),
  getTables: (clubId: string) => api.get(`/clubs/${clubId}/tables`).then((r) => r.data),
  getPlayers: (clubId: string) => api.get(`/clubs/${clubId}/players`).then((r) => r.data),
  createTable: (clubId: string, data: any) =>
    api.post(`/clubs/${clubId}/tables`, data).then((r) => r.data),
  createPlayer: (clubId: string, data: any) =>
    api.post(`/clubs/${clubId}/players`, data).then((r) => r.data),
};

export const tablesApi = {
  start: (tableId: string) => api.put(`/tables/${tableId}/start`).then((r) => r.data),
  stop: (tableId: string) => api.put(`/tables/${tableId}/stop`).then((r) => r.data),
};

export const sessionsApi = {
  addTransaction: (sessionId: string, data: any) =>
    api.post(`/sessions/${sessionId}/transactions`, data).then((r) => r.data),
  getTransactions: (sessionId: string) =>
    api.get(`/sessions/${sessionId}/transactions`).then((r) => r.data),
  getSummary: (sessionId: string) =>
    api.get(`/sessions/${sessionId}/summary`).then((r) => r.data),
};

export const reportsApi = {
  rake: (period?: string, tableId?: string) => {
    const params = new URLSearchParams();
    if (period) params.set('period', period);
    if (tableId) params.set('tableId', tableId);
    return api.get(`/reports/rake?${params}`).then((r) => r.data);
  },
  sessions: (status?: string) => {
    const params = status ? `?status=${status}` : '';
    return api.get(`/reports/sessions${params}`).then((r) => r.data);
  },
};

export const playersApi = {
  get: (playerId: string) => api.get(`/players/${playerId}`).then((r) => r.data),
};

export default api;
