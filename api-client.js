// ===== API CLIENT =====
// All frontend <-> backend communication goes through here.

const API_BASE = 'http://localhost:3001/api';
let authToken = null;

// Store/retrieve token from sessionStorage
function getToken() {
  return authToken || sessionStorage.getItem('civicai_token');
}

function setToken(token) {
  authToken = token;
  sessionStorage.setItem('civicai_token', token);
}

function clearToken() {
  authToken = null;
  sessionStorage.removeItem('civicai_token');
  sessionStorage.removeItem('civicai_user');
}

function getStoredUser() {
  try { return JSON.parse(sessionStorage.getItem('civicai_user')); } catch { return null; }
}

function storeUser(user) {
  sessionStorage.setItem('civicai_user', JSON.stringify(user));
}

// Generic fetch wrapper
async function apiFetch(endpoint, options = {}) {
  const token = getToken();
  const res = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// ===== AUTH =====
async function apiLogin(email, password) {
  const data = await apiFetch('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
  setToken(data.token);
  storeUser(data.user);
  return data.user;
}

// ===== REPORTS =====
async function apiFetchReports(filters = {}) {
  const params = new URLSearchParams(filters).toString();
  return apiFetch(`/reports${params ? '?' + params : ''}`);
}

async function apiFetchReport(id) {
  return apiFetch(`/reports/${id}`);
}

async function apiCreateReport(reportData) {
  return apiFetch('/reports', {
    method: 'POST',
    body: JSON.stringify(reportData)
  });
}

async function apiUpdateStatus(reportId, status) {
  return apiFetch(`/reports/${reportId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  });
}

async function apiDeleteReport(reportId) {
  return apiFetch(`/reports/${reportId}`, { method: 'DELETE' });
}

async function apiFetchStats() {
  return apiFetch('/reports/stats');
}
