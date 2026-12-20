/**
 * Centralized Fetch API client for Django REST Framework backend.
 * Auth token is held strictly in JS memory (never localStorage/sessionStorage),
 * paired with Django's HttpOnly cookie for refresh persistence.
 */

let inMemoryToken = null;

export function setAuthToken(token) {
  inMemoryToken = token || null;
}

export function getAuthToken() {
  return inMemoryToken;
}

export function parseApiError(data, fallback = 'Something went wrong. Please try again.') {
  if (!data) return fallback;
  if (typeof data === 'string') return data;
  if (typeof data.detail === 'string') return data.detail;
  if (Array.isArray(data.non_field_errors) && data.non_field_errors.length) {
    return data.non_field_errors[0];
  }
  const firstKey = Object.keys(data)[0];
  if (firstKey) {
    const val = data[firstKey];
    if (Array.isArray(val) && val.length) return String(val[0]);
    if (typeof val === 'string') return val;
  }
  return fallback;
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, signal } = options;
  const headers = {
    Accept: 'application/json',
    'X-Requested-With': 'LiveQueue',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (inMemoryToken) {
    headers['Authorization'] = `Token ${inMemoryToken}`;
  }

  const response = await fetch(path, {
    method,
    headers,
    credentials: 'include',
    signal,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  } else {
    const text = await response.text();
    data = text ? { detail: text } : null;
  }

  if (!response.ok) {
    const error = new Error(parseApiError(data, `Request failed (${response.status})`));
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

export const api = {
  // Auth
  getSetupStatus: (signal) => apiRequest('/api/auth/setup-status/', { signal }),
  setupAdmin: (payload) => apiRequest('/api/auth/setup-admin/', { method: 'POST', body: payload }),
  register: (payload) => apiRequest('/api/auth/register/', { method: 'POST', body: payload }),
  login: (payload) => apiRequest('/api/auth/login/', { method: 'POST', body: payload }),
  logout: () => apiRequest('/api/auth/logout/', { method: 'POST' }),
  getProfile: (signal) => apiRequest('/api/auth/profile/', { signal }),
  updateProfile: (payload) => apiRequest('/api/auth/profile/', { method: 'PATCH', body: payload }),

  // Admin Users
  listUsers: (params = {}, signal) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/api/auth/users/${qs ? `?${qs}` : ''}`, { signal });
  },
  createUser: (payload) => apiRequest('/api/auth/users/', { method: 'POST', body: payload }),
  updateUser: (id, payload) => apiRequest(`/api/auth/users/${id}/`, { method: 'PATCH', body: payload }),
  deactivateUser: (id) => apiRequest(`/api/auth/users/${id}/`, { method: 'DELETE' }),

  // Services
  listServices: (params = {}, signal) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/api/services/${qs ? `?${qs}` : ''}`, { signal });
  },
  getService: (id, signal) => apiRequest(`/api/services/${id}/`, { signal }),
  createService: (payload) => apiRequest('/api/services/', { method: 'POST', body: payload }),
  updateService: (id, payload) => apiRequest(`/api/services/${id}/`, { method: 'PUT', body: payload }),
  deactivateService: (id) => apiRequest(`/api/services/${id}/`, { method: 'DELETE' }),
  getServiceSlots: (id, date, signal) =>
    apiRequest(`/api/services/${id}/slots/?date=${encodeURIComponent(date)}`, { signal }),

  // Appointments
  listAppointments: (params = {}, signal) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/api/appointments/${qs ? `?${qs}` : ''}`, { signal });
  },
  getAppointment: (id, signal) => apiRequest(`/api/appointments/${id}/`, { signal }),
  createAppointment: (payload) => apiRequest('/api/appointments/', { method: 'POST', body: payload }),
  cancelAppointment: (id) => apiRequest(`/api/appointments/${id}/cancel/`, { method: 'POST' }),
  checkInAppointment: (id) => apiRequest(`/api/appointments/${id}/check-in/`, { method: 'POST' }),

  // Queues & Tokens
  listQueues: (signal) => apiRequest('/api/queues/', { signal }),
  getQueueStatus: (id, params = {}, signal) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/api/queues/${id}/status/${qs ? `?${qs}` : ''}`, { signal });
  },
  generateToken: (queueId, payload = {}) =>
    apiRequest(`/api/queues/${queueId}/generate-token/`, { method: 'POST', body: payload }),
  callNextToken: (queueId) => apiRequest(`/api/queues/${queueId}/call-next/`, { method: 'POST' }),
  pauseQueue: (queueId, reason) =>
    apiRequest(`/api/queues/${queueId}/pause/`, { method: 'POST', body: { reason } }),
  resumeQueue: (queueId) => apiRequest(`/api/queues/${queueId}/resume/`, { method: 'POST' }),
  getQueueHistory: (params = {}, signal) => {
    const qs = new URLSearchParams(params).toString();
    return apiRequest(`/api/queues/history/${qs ? `?${qs}` : ''}`, { signal });
  },
  listMyTokens: (scope = 'all', signal) =>
    apiRequest(`/api/tokens/mine/?scope=${encodeURIComponent(scope)}`, { signal }),
  getToken: (id, signal) => apiRequest(`/api/tokens/${id}/`, { signal }),
  callToken: (id) => apiRequest(`/api/tokens/${id}/call/`, { method: 'POST' }),
  startToken: (id) => apiRequest(`/api/tokens/${id}/start/`, { method: 'POST' }),
  skipToken: (id) => apiRequest(`/api/tokens/${id}/skip/`, { method: 'POST' }),
  completeToken: (id) => apiRequest(`/api/tokens/${id}/complete/`, { method: 'POST' }),
  requeueToken: (id) => apiRequest(`/api/tokens/${id}/requeue/`, { method: 'POST' }),
  cancelToken: (id) => apiRequest(`/api/tokens/${id}/cancel/`, { method: 'POST' }),

  // Notifications
  listNotifications: (unreadOnly = false, signal) =>
    apiRequest(`/api/notifications/${unreadOnly ? '?unread=true' : ''}`, { signal }),
  markNotificationRead: (id) => apiRequest(`/api/notifications/${id}/read/`, { method: 'POST' }),
  markAllNotificationsRead: () => apiRequest('/api/notifications/read-all/', { method: 'POST' }),

  // Analytics
  getAnalytics: (signal) => apiRequest('/api/analytics/', { signal }),
};
