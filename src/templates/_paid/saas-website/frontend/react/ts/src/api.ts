export interface User {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
}

export interface Subscription {
  active?: boolean;
  status?: string;
  plan?: string;
  provider?: string;
  currentPeriodEnd?: string | null;
  reference?: string | null;
}

export interface PaymentConfig {
  provider: string;
  providerLabel: string;
  configured: boolean;
  mock: boolean;
  plan: {
    id: string;
    name: string;
    amount: number;
    currency: string;
    interval: string;
  };
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface MeResponse {
  user: User;
  subscription: Subscription;
}

export interface CheckoutResponse {
  url?: string;
  reference: string;
  provider: string;
  mock?: boolean;
}

export interface VerifyResponse {
  subscription: Subscription;
  payment?: {
    reference: string;
    status: string;
    provider: string;
  };
}

const TOKEN_KEY = 'nub_stack_token';

export function getToken(): string {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token: string): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function isLoggedIn(): boolean {
  return Boolean(getToken());
}

export async function apiRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {}
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (options.auth !== false && token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the API server. Is the backend running?');
  }

  let data: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) {
    const payload = (data || {}) as { error?: string; message?: string };
    throw new Error(payload.error || payload.message || `Request failed (${response.status})`);
  }

  return data as T;
}

export function getPaymentConfig(): Promise<PaymentConfig> {
  return apiRequest<PaymentConfig>('/api/payments/config', { auth: false });
}

export function getMe(): Promise<MeResponse> {
  return apiRequest<MeResponse>('/api/auth/me');
}

export function loginRequest(email: string, password: string): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: { email, password },
    auth: false,
  });
}

export function registerRequest(name: string, email: string, password: string): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: { name, email, password },
    auth: false,
  });
}

export function logoutRequest(): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
}

export function checkoutRequest(): Promise<CheckoutResponse> {
  return apiRequest<CheckoutResponse>('/api/payments/checkout', {
    method: 'POST',
    body: { plan: 'pro' },
  });
}

export function verifyPayment(reference: string): Promise<VerifyResponse> {
  return apiRequest<VerifyResponse>('/api/payments/verify', {
    method: 'POST',
    body: { reference },
  });
}

export function formatMoney(amount: number, currency: string): string {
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
