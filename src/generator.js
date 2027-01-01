import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function copyDir(src, dest, replacements = {}) {
  fs.mkdirSync(dest, { recursive: true });

  const entries = fs.readdirSync(src, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') {
      continue;
    }
    const srcPath = path.join(src, entry.name);
    // Rename _gitignore to .gitignore if present
    const targetName = entry.name === '_gitignore' ? '.gitignore' : entry.name;
    const destPath = path.join(dest, targetName);

    if (entry.isDirectory()) {
      copyDir(srcPath, destPath, replacements);
    } else {
      let content = fs.readFileSync(srcPath, 'utf-8');
      for (const [placeholder, val] of Object.entries(replacements)) {
        content = content.replaceAll(placeholder, val);
      }
      fs.writeFileSync(destPath, content, 'utf-8');
    }
  }
}

export function applyBackendOverlay(targetDir, overlayDir, replacements, { language, scriptRun, backend }) {
  const backendDir = path.join(targetDir, 'backend');

  // Replace the JS/TS backend from the base template with the shared backend.
  fs.rmSync(backendDir, { recursive: true, force: true });
  copyDir(overlayDir, targetDir, replacements);

  if (backend === 'nestjs') {
    // NestJS overlays ship both TS and JS variants; keep only the chosen language.
    const variantDir = path.join(backendDir, language === 'ts' ? 'ts' : 'js');
    const unusedDir = path.join(backendDir, language === 'ts' ? 'js' : 'ts');
    fs.rmSync(unusedDir, { recursive: true, force: true });
    for (const entry of fs.readdirSync(variantDir)) {
      fs.renameSync(path.join(variantDir, entry), path.join(backendDir, entry));
    }
    fs.rmSync(variantDir, { recursive: true, force: true });
  }

  const pkgPath = path.join(targetDir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));

  delete pkg.workspaces;

  if (backend === 'nestjs') {
    // Keep the frontend + NestJS build chain from the base template.
    // The base scripts already target backend dev/build/start/install.
  } else if (backend === 'gin') {
    // Keep the frontend + Go backend build chain from the base template.
    pkg.scripts['dev:server'] = 'cd backend && go run .';
    pkg.scripts['build:backend'] = 'cd backend && go build -o bin/server .';
    pkg.scripts.start = 'cd backend && ./bin/server';
    pkg.scripts['install:backend'] = 'cd backend && go mod tidy';
  } else {
    pkg.scripts.build = pkg.scripts.build.replace(` && ${scriptRun} build:backend`, '');
    delete pkg.scripts['build:backend'];

    const pythonInstall = 'cd backend && python3 -m venv .venv && .venv/bin/python -m pip install -r requirements.txt';

    if (backend === 'laravel') {
      pkg.scripts['dev:server'] = 'cd backend && php artisan serve --host=0.0.0.0 --port=${PORT:-3000}';
      pkg.scripts.start = 'cd backend && php artisan serve --host=0.0.0.0 --port=${PORT:-3000}';
      pkg.scripts['install:backend'] = 'cd backend && composer install';
    } else if (backend === 'django') {
      pkg.scripts['dev:server'] = 'cd backend && .venv/bin/python manage.py runserver 0.0.0.0:${PORT:-3000}';
      pkg.scripts.start = 'cd backend && .venv/bin/gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-3000}';
      pkg.scripts['install:backend'] = pythonInstall;
    } else if (backend === 'fastapi') {
      pkg.scripts['dev:server'] = 'cd backend && .venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port ${PORT:-3000}';
      pkg.scripts.start = 'cd backend && .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-3000}';
      pkg.scripts['install:backend'] = pythonInstall;
    } else {
      throw new Error(`Unknown overlay backend: ${backend}`);
    }
  }

  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf-8');

  if (backend === 'laravel') {
    // Laravel keeps its front controller in backend/public/index.php, so Vite must
    // not empty the public directory when building the frontend.
    const viteConfigPath = path.join(targetDir, language === 'ts' ? 'vite.config.ts' : 'vite.config.js');
    const viteConfig = fs.readFileSync(viteConfigPath, 'utf-8').replace(
      /emptyOutDir:\s*true,?/,
      "emptyOutDir: false, // Keep Laravel's public/index.php"
    );
    fs.writeFileSync(viteConfigPath, viteConfig, 'utf-8');
  }
}

export function getAvailableTemplates() {
  const templatesDir = path.join(__dirname, 'templates');
  return fs.readdirSync(templatesDir).filter(f => {
    const fullPath = path.join(templatesDir, f);
    return fs.statSync(fullPath).isDirectory() && !f.startsWith('_');
  });
}

/**
 * Add the shared port preflight to a generated project.
 *
 * The preflight runs before `dev:full` and fails fast if the backend PORT
 * (default 3000) is already owned by another application. This keeps the Vite
 * dev proxy from silently forwarding /api to a foreign server.
 */
export function applyPortWiring(targetDir) {
  const preflightSrc = path.join(__dirname, 'templates', '_shared', 'check-port.mjs');
  const scriptsDir = path.join(targetDir, 'scripts');
  fs.mkdirSync(scriptsDir, { recursive: true });
  fs.copyFileSync(preflightSrc, path.join(scriptsDir, 'check-port.mjs'));

  const pkgPath = path.join(targetDir, 'package.json');
  if (!fs.existsSync(pkgPath)) return;

  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
  const devFull = pkg.scripts && pkg.scripts['dev:full'];
  if (typeof devFull === 'string' && !devFull.includes('check-port.mjs')) {
    pkg.scripts['dev:full'] = `node scripts/check-port.mjs && ${devFull}`;
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf-8');
  }
}
