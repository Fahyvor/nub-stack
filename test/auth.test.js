import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ensurePaidAccess } from '../src/auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const nubStackBin = path.resolve(__dirname, '../bin/cli.js');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nub-stack-auth-test-'));
const configDir = path.join(tmpDir, 'config');
const browserScript = path.join(tmpDir, 'fake-browser.mjs');

// Simulates a browser that is already logged in on elreytechnologies.com:
// visiting the authorize URL follows the website redirect back to the CLI.
fs.writeFileSync(
  browserScript,
  '#!/usr/bin/env node\n' +
  'const url = process.argv[2];\n' +
  'fetch(url).then(r => r.text()).catch(() => process.exit(1));\n'
);
fs.chmodSync(browserScript, 0o755);

const website = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (url.pathname === '/v1/auth/cli/authorize') {
    const redirect = new URL(url.searchParams.get('redirect_uri'));
    redirect.searchParams.set('code', 'website-login-code');
    redirect.searchParams.set('state', url.searchParams.get('state'));
    res.writeHead(302, { Location: redirect.toString() });
    res.end();
    return;
  }
  if (url.pathname === '/v1/auth/cli/token' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      const parsed = JSON.parse(body || '{}');
      if (parsed.code !== 'website-login-code') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid code' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ token: 'elrey-website-session-token' }));
    });
    return;
  }
  if (url.pathname === '/v1/auth/me') {
    if (req.headers.authorization === 'Bearer elrey-website-session-token') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        user: { name: 'Website User', email: 'user@elreytechnologies.com' },
        subscription: { active: true, plan: 'Pro', status: 'active' }
      }));
      return;
    }
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorized' }));
    return;
  }
  res.writeHead(404);
  res.end();
});

function runCli(args) {
  return new Promise(resolve => {
    const child = spawn(process.execPath, [nubStackBin, ...args], {
      cwd: path.resolve(__dirname, '..'),
      env: {
        ...process.env,
        NUB_STACK_CONFIG_DIR: configDir,
        NUB_STACK_TOKEN: '',
        NUB_STACK_API_URL: '',
        BROWSER: browserScript
      }
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('close', code => resolve({ code, stdout, stderr }));
  });
}

console.log('Testing elreytechnologies.com website authentication...');

try {
  await new Promise(resolve => website.listen(0, '127.0.0.1', resolve));
  const { port } = website.address();
  const apiUrl = `http://127.0.0.1:${port}`;

  const loginResult = await runCli(['login', '--api-url', apiUrl]);
  if (loginResult.code !== 0) {
    throw new Error(`login failed: ${loginResult.stderr || loginResult.stdout}`);
  }
  if (!loginResult.stdout.includes('user@elreytechnologies.com')) {
    throw new Error('login should use the account authenticated on the website!');
  }
  if (/Account email|Account password/i.test(loginResult.stdout)) {
    throw new Error('login should not prompt for an email or password!');
  }
  const authConfig = JSON.parse(fs.readFileSync(path.join(configDir, 'auth.json'), 'utf-8'));
  if (authConfig.token !== 'elrey-website-session-token' || authConfig.apiUrl !== apiUrl) {
    throw new Error('login should save the website session token and API URL!');
  }

  const whoamiResult = await runCli(['whoami', '--api-url', apiUrl]);
  if (whoamiResult.code !== 0 || !whoamiResult.stdout.includes('Paid access:') || !whoamiResult.stdout.includes('enabled')) {
    throw new Error('whoami should report the active subscription from the website session!');
  }

  process.env.NUB_STACK_CONFIG_DIR = configDir;
  const paidSession = await ensurePaidAccess({ apiUrl });
  if (!paidSession.user || paidSession.user.email !== 'user@elreytechnologies.com') {
    throw new Error('ensurePaidAccess should authenticate with the saved website session!');
  }

  console.log('Website authentication passed!');
} finally {
  website.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
