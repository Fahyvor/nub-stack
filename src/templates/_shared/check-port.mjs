#!/usr/bin/env node
/**
 * nub-stack dev preflight.
 *
 * The Vite dev server proxies /api to the backend port (default 3000). If that
 * port is already owned by a *different* application, the backend fails to bind
 * while Vite keeps proxying to the foreign server — producing another app's
 * pages/404s. This check fails fast with the owning process and an override.
 *
 * The backend port is controlled by the PORT environment variable and defaults
 * to 3000. Every supported backend (Laravel/Django/FastAPI/Gin/Node/Nest) and
 * the Vite proxy honor the same value.
 */
import net from 'node:net';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const DEFAULT_PORT = 3000;

function resolvePort() {
  const raw = process.env.PORT;
  if (raw === undefined || raw === '') return DEFAULT_PORT;
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error(`\n✖ Invalid PORT="${raw}". Use an integer between 1 and 65535.\n`);
    process.exit(1);
  }
  return port;
}

const port = resolvePort();

function packageManager() {
  if (existsSync('bun.lockb') || existsSync('bun.lock')) return 'bun';
  if (existsSync('pnpm-lock.yaml')) return 'pnpm';
  if (existsSync('yarn.lock')) return 'yarn';
  return 'npm';
}

/**
 * Returns the listening `lsof` table rows for the port, `[]` when lsof ran and
 * found nothing, or `null` when lsof is unavailable.
 */
function lsofListeners(targetPort) {
  try {
    const stdout = execFileSync(
      'lsof',
      ['-nP', `-iTCP:${targetPort}`, '-sTCP:LISTEN'],
      { encoding: 'utf8' },
    );
    return stdout.trim().split('\n').slice(1).filter(Boolean);
  } catch (error) {
    if (error && error.stdout !== undefined) return []; // lsof ran, no match (exit 1)
    return null; // lsof missing / could not run
  }
}

function canConnect(host, targetPort) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port: targetPort });
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(value);
    };
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    setTimeout(() => finish(false), 800);
  });
}

let rows = lsofListeners(port);
let busy;

if (rows === null) {
  // No lsof: fall back to a TCP connect on the common loopback addresses.
  busy = (await canConnect('127.0.0.1', port)) || (await canConnect('::1', port));
  rows = [];
} else {
  busy = rows.length > 0;
}

if (!busy) process.exit(0);

const firstPid = rows[0] ? rows[0].trim().split(/\s+/)[1] : null;
const nextPort = port === DEFAULT_PORT ? 3001 : port + 1;
const run = packageManager() === 'npm' ? 'npm run' : `${packageManager()} run`;

console.error('');
console.error(`✖ Port ${port} is already in use by another process.`);
if (rows.length > 0) {
  for (const row of rows.slice(0, 3)) console.error(`    ${row.trim()}`);
}
console.error('');
console.error('  The Vite dev proxy forwards /api to this port, so API requests would be');
console.error('  handled by that other application (foreign pages / 404 responses).');
console.error('');
console.error('  Fix it by either:');
if (firstPid) console.error(`    1. Stopping the process above (e.g. kill ${firstPid}), or`);
else console.error('    1. Stopping the process currently listening on this port, or');
console.error(`    2. Starting this stack on another port:`);
console.error(`         PORT=${nextPort} ${run} dev:full`);
console.error('       The backend and the Vite /api proxy both honor PORT.');
console.error('');
process.exit(1);
