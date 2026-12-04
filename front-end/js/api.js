const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
const TOKEN_KEY = 'school_auth_token';

function getToken() {
  return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(TOKEN_KEY) : null;
}

function setToken(token) {
  if (typeof sessionStorage === 'undefined') return;
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  let response;
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers,
      credentials: 'include',
      ...options,
    });
  } catch {
    throw new Error('Could not connect to the school-management API.');
  }

  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error('The API returned an invalid response.');
  }

  if (!response.ok) {
    const error = new Error(
      body?.error?.message || `The API request failed with status ${response.status}.`,
    );
    error.status = response.status;
    error.code = body?.error?.code;
    throw error;
  }

  return body;
}

export function getSchoolData() {
  return request('/school-data');
}

export function getAccounts() {
  return request('/accounts');
}

export function getCurrentUser() {
  return request('/auth/session');
}

export async function logIn(credentials) {
  const result = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
  if (result.token) setToken(result.token);
  return result;
}

export async function logOut() {
  try {
    return await request('/auth/logout', { method: 'POST' });
  } finally {
    setToken(null);
  }
}

export function sendAction(action) {
  return request('/actions', {
    method: 'POST',
    body: JSON.stringify(action),
  });
}
