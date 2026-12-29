const TOKEN_KEY = 'nub_stack_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function isLoggedIn() {
  return Boolean(getToken());
}

export async function apiRequest(path, options = {}) {
  const headers = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (options.auth !== false && token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(path, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the API server. Is the backend running?');
  }

  let data = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    throw new Error((data && (data.error || data.message)) || `Request failed (${response.status})`);
  }

  return data;
}

export function getPaymentConfig() {
  return apiRequest('/api/payments/config', { auth: false });
}

export function getMe() {
  return apiRequest('/api/auth/me');
}

export function loginRequest(email, password) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email, password },
    auth: false,
  });
}

export function registerRequest(name, email, password) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: { name, email, password },
    auth: false,
  });
}

export function logoutRequest() {
  return apiRequest('/api/auth/logout', { method: 'POST' });
}

export function checkoutRequest() {
  return apiRequest('/api/payments/checkout', {
    method: 'POST',
    body: { plan: 'pro' },
  });
}

export function verifyPayment(reference) {
  return apiRequest('/api/payments/verify', {
    method: 'POST',
    body: { reference },
  });
}

export function formatMoney(amount, currency) {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`;
  }
}
