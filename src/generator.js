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

export function applyLaravelOverlay(targetDir, overlayDir, replacements, { language, scriptRun }) {
  const backendDir = path.join(targetDir, 'backend');

  // Replace the JS/TS backend from the base template with the shared Laravel backend.
  fs.rmSync(backendDir, { recursive: true, force: true });
  copyDir(overlayDir, targetDir, replacements);

  const pkgPath = path.join(targetDir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));

  delete pkg.workspaces;
  pkg.scripts['dev:server'] = 'cd backend && php artisan serve --host=0.0.0.0 --port=3000';
  pkg.scripts.build = pkg.scripts.build.replace(` && ${scriptRun} build:backend`, '');
  delete pkg.scripts['build:backend'];
  pkg.scripts.start = 'cd backend && php artisan serve --host=0.0.0.0 --port=3000';
  pkg.scripts['install:backend'] = 'cd backend && composer install';

  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf-8');

  // Laravel keeps its front controller in backend/public/index.php, so Vite must
  // not empty the public directory when building the frontend.
  const viteConfigPath = path.join(targetDir, language === 'ts' ? 'vite.config.ts' : 'vite.config.js');
  const viteConfig = fs.readFileSync(viteConfigPath, 'utf-8').replace(
    /emptyOutDir:\s*true,?/,
    "emptyOutDir: false, // Keep Laravel's public/index.php"
  );
  fs.writeFileSync(viteConfigPath, viteConfig, 'utf-8');
}

export function getAvailableTemplates() {
  const templatesDir = path.join(__dirname, 'templates');
  return fs.readdirSync(templatesDir).filter(f => {
    const fullPath = path.join(templatesDir, f);
    return fs.statSync(fullPath).isDirectory() && !f.startsWith('_');
  });
}
