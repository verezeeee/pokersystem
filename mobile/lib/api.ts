import axios from 'axios';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// Change this to your backend IP/URL
// On Android emulator use 10.0.2.2, on iOS simulator use localhost
export const API_BASE = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:3000';

const api = axios.create({ baseURL: API_BASE, timeout: 10000 });

async function getToken(): Promise<string | null> {
  if (Platform.OS === 'web') return localStorage.getItem('poker_token');
  return SecureStore.getItemAsync('poker_token');
}

api.interceptors.request.use(async (config) => {
  try {
    const token = await getToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch {}
  return config;
});

// Auth
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }).then((r) => r.data),
};

// Clubs / Tables
export const clubsApi = {
  getTables: (clubId: string) => api.get(`/clubs/${clubId}/tables`).then((r) => r.data),
  getPlayers: (clubId: string) => api.get(`/clubs/${clubId}/players`).then((r) => r.data),
  createTable: (clubId: string, data: any) =>
    api.post(`/clubs/${clubId}/tables`, data).then((r) => r.data),
  createPlayer: (clubId: string, data: any) =>
    api.post(`/clubs/${clubId}/players`, data).then((r) => r.data),
};

export const tablesApi = {
  get: (tableId: string) => api.get(`/tables/${tableId}`).then((r) => r.data),
  start: (tableId: string) => api.put(`/tables/${tableId}/start`).then((r) => r.data),
  stop: (tableId: string) => api.put(`/tables/${tableId}/stop`).then((r) => r.data),
};

// Sessions / Transactions
export const sessionsApi = {
  addTransaction: (sessionId: string, data: any) =>
    api.post(`/sessions/${sessionId}/transactions`, data).then((r) => r.data),
  getTransactions: (sessionId: string) =>
    api.get(`/sessions/${sessionId}/transactions`).then((r) => r.data),
  getSummary: (sessionId: string) =>
    api.get(`/sessions/${sessionId}/summary`).then((r) => r.data),
};

export const reportsApi = {
  rake: (period?: string) => {
    const qs = period ? `?period=${period}` : '';
    return api.get(`/reports/rake${qs}`).then((r) => r.data);
  },
  sessions: () => api.get('/reports/sessions').then((r) => r.data),
};

export default api;
