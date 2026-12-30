/**
 * API Service for backend communication.
 * Handles Authentication, Document Management, and RAG Chat queries.
 */

const API_BASE = '/api';

let refreshPromise = null;

function clearAuthStorage() {
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('user');
}

function getAuthHeaders() {
  const token = localStorage.getItem('access_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function parseJsonSafely(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

async function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;

  const refreshToken = localStorage.getItem('refresh_token');
  if (!refreshToken) return null;

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE}/auth/token/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh: refreshToken }),
      });

      if (!response.ok) return null;

      const data = await parseJsonSafely(response);
      if (!data.access) return null;

      localStorage.setItem('access_token', data.access);
      return data.access;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function authFetch(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      ...getAuthHeaders(),
    },
  });

  if (response.status !== 401) {
    return response;
  }

  const newAccessToken = await refreshAccessToken();
  if (!newAccessToken) {
    clearAuthStorage();
    window.dispatchEvent(new Event('auth:expired'));
    throw new Error('Session expired. Please sign in again.');
  }

  return fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${newAccessToken}`,
    },
  });
}

// ── Auth Endpoints ─────────────────────────────────────────────────────────────

export async function registerUser({ username, email, password, password2 }) {
  const response = await fetch(`${API_BASE}/auth/register/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username, email, password, password2 }),
  });

  const data = await response.json();

  if (!response.ok) {
    let errorMessage = 'Registration failed. Please check your input.';

    if (data.username) {
      errorMessage = Array.isArray(data.username) ? data.username[0] : data.username;
    } else if (data.email) {
      errorMessage = Array.isArray(data.email) ? data.email[0] : data.email;
    } else if (data.password) {
      errorMessage = Array.isArray(data.password) ? data.password[0] : data.password;
    } else if (data.password2) {
      errorMessage = Array.isArray(data.password2) ? data.password2[0] : data.password2;
    } else if (data.detail) {
      errorMessage = data.detail;
    } else if (typeof data === 'object') {
      const firstKey = Object.keys(data)[0];
      if (firstKey && data[firstKey]) {
        errorMessage = Array.isArray(data[firstKey]) ? data[firstKey][0] : data[firstKey];
      }
    }

    throw new Error(errorMessage);
  }

  return data;
}

export async function loginUser({ username, password }) {
  const response = await fetch(`${API_BASE}/auth/login/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username, password }),
  });

  const data = await response.json();

  if (!response.ok) {
    let errorMessage = 'Invalid username or password.';

    if (data.detail) {
      errorMessage = data.detail;
    } else if (data.non_field_errors) {
      errorMessage = Array.isArray(data.non_field_errors) ? data.non_field_errors[0] : data.non_field_errors;
    } else if (typeof data === 'object') {
      const firstKey = Object.keys(data)[0];
      if (firstKey && data[firstKey]) {
        errorMessage = Array.isArray(data[firstKey]) ? data[firstKey][0] : data[firstKey];
      }
    }

    throw new Error(errorMessage);
  }

  return data;
}

// ── Document Management Endpoints ──────────────────────────────────────────────

export async function fetchDocuments() {
  const response = await authFetch(`${API_BASE}/documents/`, {
    method: 'GET',
  });

  const data = await parseJsonSafely(response);

  if (!response.ok) {
    throw new Error(data.detail || 'Failed to fetch documents.');
  }

  return data;
}

export async function uploadDocument(file) {
  const formData = new FormData();
  formData.append('file', file);

  const response = await authFetch(`${API_BASE}/documents/upload/`, {
    method: 'POST',
    // Content-Type header is omitted for FormData so the browser sets the multipart boundary.
    body: formData,
  });

  const data = await parseJsonSafely(response);

  if (!response.ok) {
    let errorMessage = 'File upload failed.';

    if (data.detail) {
      errorMessage = data.detail;
    } else if (data.file) {
      errorMessage = Array.isArray(data.file) ? data.file[0] : data.file;
    }

    throw new Error(errorMessage);
  }

  return data;
}

export async function deleteDocument(documentId) {
  const response = await authFetch(`${API_BASE}/documents/${documentId}/`, {
    method: 'DELETE',
  });

  const data = await parseJsonSafely(response);

  if (!response.ok) {
    throw new Error(data.detail || 'Failed to delete document.');
  }

  return data;
}

// ── RAG Chat Endpoint ──────────────────────────────────────────────────────────

export async function queryChat(question) {
  const response = await authFetch(`${API_BASE}/chat/query/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ question }),
  });

  const data = await parseJsonSafely(response);

  if (!response.ok) {
    let errorMessage = 'Failed to query chat assistant.';

    if (data.detail) {
      errorMessage = data.detail;
    } else if (data.question) {
      errorMessage = Array.isArray(data.question) ? data.question[0] : data.question;
    }

    throw new Error(errorMessage);
  }

  return data;
}
