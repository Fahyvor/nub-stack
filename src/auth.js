import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { colors } from './colors.js';

export const DEFAULT_ACCOUNT_API_URL = 'https://elreytechnologies.com';
const AUTH_TIMEOUT_MS = 5 * 60 * 1000;

export class ExpectedError extends Error {
  constructor(message, { hint } = {}) {
    super(message);
    this.name = 'ExpectedError';
    this.expected = true;
    this.hint = hint || '';
  }
}

export class PaidAccessError extends ExpectedError {
  constructor(message) {
    super(message);
    this.name = 'PaidAccessError';
  }
}

export function getConfigDir() {
  if (process.env.NUB_STACK_CONFIG_DIR) {
    return path.resolve(process.env.NUB_STACK_CONFIG_DIR);
  }
  return path.join(os.homedir(), '.nub-stack');
}

function getConfigPath() {
  return path.join(getConfigDir(), 'auth.json');
}

export function readAuthConfig() {
  try {
    const raw = fs.readFileSync(getConfigPath(), 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeAuthConfig(config) {
  const dir = getConfigDir();
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = getConfigPath();
  fs.writeFileSync(file, JSON.stringify({ ...config, updatedAt: new Date().toISOString() }, null, 2) + '\n', {
    encoding: 'utf-8',
    mode: 0o600
  });
  try {
    fs.chmodSync(file, 0o600);
  } catch {
    // Best effort on platforms without POSIX permissions.
  }
}

export function clearAuthConfig() {
  try {
    fs.rmSync(getConfigPath(), { force: true });
  } catch {
    // Ignore missing/unwritable config files.
  }
}

export function normalizeApiUrl(url) {
  return String(url || DEFAULT_ACCOUNT_API_URL).trim().replace(/\/+$/, '');
}

export function getApiBaseUrl(options = {}) {
  const config = readAuthConfig();
  return normalizeApiUrl(
    options.apiUrl ||
    process.env.NUB_STACK_API_URL ||
    config.apiUrl ||
    DEFAULT_ACCOUNT_API_URL
  );
}

function joinUrl(base, route) {
  return `${normalizeApiUrl(base)}/${String(route).replace(/^\/+/, '')}`;
}

export function getSubscribeUrl(session = {}, apiUrl) {
  return (
    session.subscribeUrl ||
    process.env.NUB_STACK_SUBSCRIBE_URL ||
    joinUrl(apiUrl || getApiBaseUrl(), '/subscribe')
  );
}

function websiteHost(apiUrl) {
  try {
    return new URL(normalizeApiUrl(apiUrl)).host.replace(/^www\./, '');
  } catch {
    return 'elreytechnologies.com';
  }
}

function buildWebsiteLoginUrl(base, redirectUri, state) {
  const url = new URL(
    process.env.NUB_STACK_LOGIN_URL || joinUrl(base, '/v1/auth/cli/authorize')
  );
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('state', state);
  url.searchParams.set('client', 'nub-stack');
  return url.toString();
}

function openInBrowser(url) {
  if (process.env.NUB_STACK_NO_BROWSER) return false;

  const candidates = [];
  if (process.env.BROWSER) {
    candidates.push([process.env.BROWSER, [url]]);
  }
  if (process.platform === 'darwin') {
    candidates.push(['open', [url]]);
  } else if (process.platform === 'win32') {
    candidates.push(['cmd', ['/c', 'start', '', url]]);
  } else {
    candidates.push(['xdg-open', [url]]);
  }

  for (const [command, args] of candidates) {
    try {
      const child = spawn(command, args, { stdio: 'ignore', detached: true });
      child.on('error', () => {});
      child.unref();
      return true;
    } catch {
      // Try the next launcher.
    }
  }
  return false;
}

function authResultPage({ title, message, ok }) {
  const accent = ok ? '#22c55e' : '#ef4444';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0f172a; color: #e2e8f0; font-family: ui-sans-serif, system-ui, sans-serif; }
    main { max-width: 28rem; margin: 1rem; padding: 2rem; border-radius: 1rem; background: #1e293b; border: 1px solid #334155; text-align: center; }
    h1 { margin: 0 0 .75rem; font-size: 1.25rem; color: ${accent}; }
    p { margin: 0; line-height: 1.5; color: #94a3b8; }
  </style>
</head>
<body>
  <main>
    <h1>${title}</h1>
    <p>${message}</p>
  </main>
</body>
</html>`;
}

function startAuthCallbackServer({ state, timeoutMs = AUTH_TIMEOUT_MS, host }) {
  return new Promise((resolveServer, rejectServer) => {
    let settled = false;
    let timer = null;
    let resolveAuth;
    let rejectAuth;
    const authResult = new Promise((resolve, reject) => {
      resolveAuth = resolve;
      rejectAuth = reject;
    });

    const finish = (error, params) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      server.close(() => {});
      if (error) rejectAuth(error);
      else resolveAuth(params);
    };

    const server = http.createServer((req, res) => {
      const requestUrl = new URL(req.url || '/', 'http://127.0.0.1');
      if (requestUrl.pathname !== '/callback') {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not found');
        return;
      }

      const params = Object.fromEntries(requestUrl.searchParams.entries());
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');

      if (params.state && params.state !== state) {
        res.writeHead(400);
        res.end(authResultPage({
          title: 'Login failed',
          message: 'The login state did not match. Return to your terminal and try again.',
          ok: false
        }));
        return;
      }

      if (params.error) {
        const reason = params.error_description || params.error;
        res.writeHead(400);
        res.end(authResultPage({
          title: 'Login cancelled',
          message: 'You can close this tab and return to your terminal.',
          ok: false
        }));
        finish(new ExpectedError(`Login at ${host} was cancelled or failed: ${reason}`));
        return;
      }

      if (!params.token && !params.access_token && !params.code) {
        res.writeHead(400);
        res.end(authResultPage({
          title: 'Login failed',
          message: `${host} did not return a login token. Return to your terminal and try again.`,
          ok: false
        }));
        return;
      }

      res.writeHead(200);
      res.end(authResultPage({
        title: 'You are logged in',
        message: `Your session from ${host} was sent to the nub-stack CLI. You can close this tab and return to your terminal.`,
        ok: true
      }));
      finish(null, params);
    });

    server.on('error', rejectServer);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = address && typeof address === 'object' ? address.port : 0;
      const callbackUrl = `http://127.0.0.1:${port}/callback`;
      timer = setTimeout(() => {
        finish(new ExpectedError(`Timed out waiting for login at ${host}.`, {
          hint: 'Run `nub-stack login` again and finish logging in on the website.'
        }));
      }, timeoutMs);
      if (typeof timer.unref === 'function') timer.unref();
      resolveServer({
        callbackUrl,
        result: authResult,
        close: () => {
          clearTimeout(timer);
          server.close(() => {});
        }
      });
    });
  });
}

function timeoutSignal(ms = 15000) {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
    return AbortSignal.timeout(ms);
  }
  return undefined;
}

async function requestJson(url, { method = 'GET', token, body } = {}) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: timeoutSignal()
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    const host = (() => {
      try {
        return new URL(url).host;
      } catch {
        return url;
      }
    })();
    throw new ExpectedError(
      `Could not reach the account service at ${host}.`,
      { hint: `Check your internet connection or NUB_STACK_API_URL. (${reason})` }
    );
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text.trim() };
    }
  }

  if (!response.ok) {
    const message = data?.error || data?.message || data?.detail || `Request failed with HTTP ${response.status}`;
    const err = new Error(message);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data || {};
}

export function normalizeSession(data, { token, apiUrl } = {}) {
  const user = data.user || data.account || null;
  const subscription =
    data.subscription ||
    (user && typeof user === 'object' ? user.subscription : null) ||
    (data.status || data.currentPeriodEnd ? data : {});
  const subscribeUrl =
    data.subscribeUrl ||
    data.subscription?.subscribeUrl ||
    (user && typeof user === 'object' ? user.subscribeUrl : null) ||
    null;

  return { token, apiUrl, user, subscription: subscription || {}, subscribeUrl };
}

export function isSubscriptionActive(subscription) {
  if (!subscription || typeof subscription !== 'object') return false;

  let active;
  if (typeof subscription.active === 'boolean') {
    active = subscription.active;
  } else {
    const status = String(subscription.status || '').toLowerCase();
    active = ['active', 'trialing', 'paid'].includes(status);
  }

  if (!active) return false;

  const endValue = subscription.currentPeriodEnd || subscription.current_period_end || subscription.renewsAt;
  if (endValue) {
    const end = new Date(endValue);
    if (!Number.isNaN(end.getTime()) && end.getTime() <= Date.now()) {
      return false;
    }
  }

  return true;
}

export function describeSubscription(subscription = {}) {
  const plan = subscription.plan || subscription.planName || 'Pro';
  const status = subscription.status || (isSubscriptionActive(subscription) ? 'active' : 'inactive');
  const endValue = subscription.currentPeriodEnd || subscription.current_period_end || subscription.renewsAt;
  let renewal = '';
  if (endValue) {
    const date = new Date(endValue);
    if (!Number.isNaN(date.getTime())) {
      renewal = date.toISOString().slice(0, 10);
    }
  }
  return { plan, status, renewal, active: isSubscriptionActive(subscription) };
}

export async function fetchSession({ apiUrl, token }) {
  const base = getApiBaseUrl({ apiUrl });
  const data = await requestJson(joinUrl(base, '/v1/auth/me'), { token });
  return normalizeSession(data, { token, apiUrl: base });
}

export async function login({ token, apiUrl, timeoutMs } = {}) {
  const base = getApiBaseUrl({ apiUrl });
  const host = websiteHost(base);
  let sessionToken = token || process.env.NUB_STACK_TOKEN || '';
  let session = null;

  // If the CLI already holds a token for elreytechnologies.com, verify it first.
  if (!sessionToken) {
    const existingToken = readAuthConfig().token;
    if (existingToken) {
      try {
        session = await fetchSession({ apiUrl: base, token: existingToken });
        sessionToken = existingToken;
      } catch (err) {
        if (err.status !== 401) throw err;
      }
    }
  }

  // Otherwise authenticate through the website. The website checks its own
  // logged-in state and redirects back to the CLI callback automatically.
  if (!sessionToken) {
    const state = crypto.randomBytes(24).toString('hex');
    const { callbackUrl, result, close } = await startAuthCallbackServer({
      state,
      timeoutMs,
      host
    });
    const loginUrl = buildWebsiteLoginUrl(base, callbackUrl, state);

    console.log(colors.gray(`\nAuthenticate with ${host}. If you are already logged in there, you will be signed in automatically.`));
    console.log(colors.cyan(`\n${loginUrl}\n`));
    if (openInBrowser(loginUrl)) {
      console.log(colors.gray(`Waiting for ${host} to confirm your login...`));
    } else {
      console.log(colors.yellow(`Open the URL above in your browser and log in at ${host}.`));
      console.log(colors.gray(`Waiting for ${host} to confirm your login...`));
    }

    let params;
    try {
      params = await result;
    } catch (err) {
      close();
      throw err;
    }
    close();

    sessionToken = params.token || params.access_token || '';
    if (!sessionToken && params.code) {
      const data = await requestJson(joinUrl(base, '/v1/auth/cli/token'), {
        method: 'POST',
        body: { code: params.code, redirect_uri: callbackUrl, state }
      });
      sessionToken = data.token || data.accessToken || data.access_token || '';
    }

    if (!sessionToken) {
      throw new ExpectedError(`${host} did not return an authentication token.`);
    }
  }

  if (!session) {
    try {
      session = await fetchSession({ apiUrl: base, token: sessionToken });
    } catch (err) {
      if (err.status === 401) {
        throw new ExpectedError(`${host} did not recognize that login session. Run \`nub-stack login\` again.`);
      }
      throw err;
    }
  }

  const config = {
    apiUrl: base,
    token: sessionToken,
    email: session.user?.email || '',
    user: session.user,
    subscription: session.subscription,
    subscribeUrl: session.subscribeUrl
  };
  writeAuthConfig(config);

  return { ...session, token: sessionToken, apiUrl: base, email: config.email };
}

export function getStoredToken() {
  return process.env.NUB_STACK_TOKEN || readAuthConfig().token || '';
}

export async function getCurrentSession({ apiUrl } = {}) {
  const config = readAuthConfig();
  const token = getStoredToken();
  if (!token) return null;

  const base = getApiBaseUrl({ apiUrl: apiUrl || config.apiUrl });
  const session = await fetchSession({ apiUrl: base, token });
  return { ...session, token, apiUrl: base };
}

export async function ensurePaidAccess({ apiUrl } = {}) {
  const config = readAuthConfig();
  const envToken = process.env.NUB_STACK_TOKEN || '';
  let token = envToken || config.token || '';
  let base = getApiBaseUrl({ apiUrl: apiUrl || config.apiUrl });
  const interactive = Boolean(process.stdin.isTTY);
  const host = websiteHost(base);

  if (!token) {
    if (!interactive) {
      throw new PaidAccessError(
        'Login required: paid website templates need an active monthly subscription.\n' +
        `Log in at ${host}, then run \`nub-stack login\` in an interactive terminal (or set NUB_STACK_TOKEN for CI).`
      );
    }
    console.log(colors.yellow(`\nA paid website template requires an active monthly subscription on ${host}.`));
    console.log(colors.gray(`Checking your ${host} session. Need an account? Subscribe at ${getSubscribeUrl({}, base)}\n`));
    const session = await login({ apiUrl: base });
    token = session.token;
    base = session.apiUrl;
  }

  let session;
  try {
    session = await fetchSession({ apiUrl: base, token });
  } catch (err) {
    if (err.status === 401 && !envToken) {
      if (!interactive) {
        throw new PaidAccessError(
          `Your saved ${host} login is invalid or expired. Run \`nub-stack login\` again to use paid website templates.`
        );
      }
      console.log(colors.yellow(`\nYour saved ${host} login expired. Checking ${host} for a fresh session...\n`));
      const fresh = await login({ apiUrl: base });
      session = fresh;
      token = fresh.token;
      base = fresh.apiUrl;
    } else if (err.status === 401) {
      throw new PaidAccessError(
        `The provided NUB_STACK_TOKEN was not accepted by ${host}. Run \`nub-stack login\` again.`
      );
    } else {
      throw err;
    }
  }

  if (!isSubscriptionActive(session.subscription)) {
    const details = describeSubscription(session.subscription);
    const account = session.user?.email || config.email || 'your account';
    const subscribeUrl = getSubscribeUrl(session, base);
    const renewal = details.renewal ? ` Renewal date: ${details.renewal}.` : '';
    throw new PaidAccessError(
      `An active monthly subscription is required for paid website templates.\n` +
      `Account: ${account} • Plan: ${details.plan} • Status: ${details.status}.${renewal}\n` +
      `Subscribe or manage your plan at: ${subscribeUrl}`
    );
  }

  return { ...session, token, apiUrl: base };
}

export async function runLoginCommand(options = {}) {
  const session = await login({
    token: options.token || process.env.NUB_STACK_TOKEN,
    apiUrl: options.apiUrl
  });
  const details = describeSubscription(session.subscription);
  const email = session.user?.email || session.email || 'your account';

  console.log(colors.green(`\n✓ Logged in as ${email}`));
  if (details.active) {
    console.log(colors.green(`✓ Subscription active — ${details.plan}${details.renewal ? ` (renews ${details.renewal})` : ''}`));
  } else {
    console.log(colors.yellow(`⚠ Subscription ${details.status}. Paid website templates need an active monthly subscription.`));
    console.log(colors.cyan(`  Subscribe at: ${getSubscribeUrl(session, session.apiUrl)}`));
  }
}

export async function runLogoutCommand() {
  const config = readAuthConfig();
  clearAuthConfig();
  if (config.email) {
    console.log(colors.green(`✓ Logged out of ${config.email}`));
  } else {
    console.log(colors.green('✓ Logged out'));
  }
}

export async function runWhoamiCommand(options = {}) {
  const config = readAuthConfig();
  const token = getStoredToken();
  if (!token) {
    console.log(colors.yellow('Not logged in. Run `nub-stack login` to authenticate.'));
    return 1;
  }

  let session;
  try {
    session = await fetchSession({
      apiUrl: getApiBaseUrl({ apiUrl: options.apiUrl || config.apiUrl }),
      token
    });
  } catch (err) {
    if (err.status === 401) {
      console.log(colors.yellow('Your saved login is invalid or expired. Run `nub-stack login` again.'));
      return 1;
    }
    throw err;
  }

  const details = describeSubscription(session.subscription);
  const email = session.user?.email || config.email || 'unknown';
  console.log(colors.bold('\nAccount'));
  console.log(`  ${colors.gray('• Email:')}        ${email}`);
  console.log(`  ${colors.gray('• Name:')}         ${session.user?.name || '—'}`);
  console.log(`  ${colors.gray('• Plan:')}         ${details.plan}`);
  console.log(`  ${colors.gray('• Status:')}       ${details.active ? colors.green(details.status) : colors.yellow(details.status)}`);
  if (details.renewal) {
    console.log(`  ${colors.gray('• Renews:')}       ${details.renewal}`);
  }
  console.log(`  ${colors.gray('• Paid access:')}  ${details.active ? colors.green('enabled') : colors.yellow('disabled')}`);
  if (!details.active) {
    console.log(colors.cyan(`\nSubscribe or manage billing at: ${getSubscribeUrl(session, session.apiUrl)}`));
  }
  return 0;
}
