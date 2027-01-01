import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectDevice, getRequiredTools } from '../src/system.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const nubStackBin = path.resolve(__dirname, '../bin/cli.js');
const tmpDir = path.resolve(__dirname, '../.tmp-test');

if (fs.existsSync(tmpDir)) {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
fs.mkdirSync(tmpDir, { recursive: true });

console.log('Testing nub-stack scaffolding CLI...');

try {
  const device = detectDevice();
  if (!device.platform || !device.arch || !device.label) {
    throw new Error('detectDevice() should return platform, arch, and label!');
  }
  if (!getRequiredTools('django').includes('python') || !getRequiredTools('gin').includes('go') || !getRequiredTools('laravel').includes('composer')) {
    throw new Error('getRequiredTools() missing expected backend requirements!');
  }

  // Test default stack when no frontend/language/backend flags are provided
  console.log('Testing default stack (React TS + Express TS)...');
  execSync(`node "${nubStackBin}" test-default --npm --no-install`, {
    cwd: tmpDir,
    stdio: ['ignore', 'inherit', 'inherit']
  });
  const defaultDir = path.join(tmpDir, 'test-default');
  if (!fs.existsSync(path.join(defaultDir, 'src/App.tsx')) || !fs.existsSync(path.join(defaultDir, 'backend/src/index.ts'))) {
    throw new Error('test-default should generate React TypeScript + Express TypeScript files!');
  }
  const defaultPkg = JSON.parse(fs.readFileSync(path.join(defaultDir, 'package.json'), 'utf-8'));
  if (!defaultPkg.scripts['dev:server'].includes('backend') || !fs.existsSync(path.join(defaultDir, 'vite.config.ts'))) {
    throw new Error('test-default should use Node.js + Express TypeScript backend!');
  }
  if (!fs.existsSync(path.join(defaultDir, 'scripts/check-port.mjs'))) {
    throw new Error('test-default missing scripts/check-port.mjs preflight!');
  }
  if (!defaultPkg.scripts['dev:full'].includes('check-port.mjs')) {
    throw new Error('test-default dev:full should run the port preflight!');
  }
  const defaultViteConfig = fs.readFileSync(path.join(defaultDir, 'vite.config.ts'), 'utf-8');
  if (!defaultViteConfig.includes('process.env.PORT')) {
    throw new Error('test-default vite proxy should honor the PORT override!');
  }
  console.log('test-default passed!');

  // Test 1: Scaffold TypeScript + Bun (Bun PM)
  console.log('Testing template: ts-bun with Bun PM...');
  execSync(`node "${nubStackBin}" test-ts-bun --ts --react --bun --pm bun --no-install`, { cwd: tmpDir, stdio: 'inherit' });
  const tsBunPkg = JSON.parse(fs.readFileSync(path.join(tmpDir, 'test-ts-bun/package.json'), 'utf-8'));
  const tsBunVite = fs.readFileSync(path.join(tmpDir, 'test-ts-bun/vite.config.ts'), 'utf-8');
  if (!tsBunVite.includes('/api') || !tsBunVite.includes('./backend/public')) {
    throw new Error('test-ts-bun vite.config.ts missing proxy or outDir!');
  }
  if (!tsBunPkg.scripts['dev:full'].includes('bun run')) {
    throw new Error('test-ts-bun dev:full script does not use bun run!');
  }
  if (!tsBunPkg.workspaces || !tsBunPkg.workspaces.includes('backend')) {
    throw new Error('test-ts-bun missing workspaces: ["backend"]!');
  }
  console.log('test-ts-bun passed!');

  // Test 2: Scaffold JavaScript + Node (NPM)
  console.log('Testing template: js-node with NPM...');
  execSync(`node "${nubStackBin}" test-js-node --js --react --node --pm npm --no-install`, { cwd: tmpDir, stdio: 'inherit' });
  const jsNodePkg = JSON.parse(fs.readFileSync(path.join(tmpDir, 'test-js-node/package.json'), 'utf-8'));
  const jsNodeVite = fs.readFileSync(path.join(tmpDir, 'test-js-node/vite.config.js'), 'utf-8');
  if (!jsNodeVite.includes('/api') || !jsNodeVite.includes('./backend/public')) {
    throw new Error('test-js-node vite.config.js missing proxy or outDir!');
  }
  if (!jsNodePkg.scripts['dev:full'].includes('npm run')) {
    throw new Error('test-js-node dev:full script does not use npm run!');
  }
  console.log('test-js-node passed!');

  // Test 3: Scaffold TypeScript + Node with Yarn
  console.log('Testing template: ts-node with Yarn PM...');
  execSync(`node "${nubStackBin}" test-ts-yarn --ts --react --node --yarn --no-install`, { cwd: tmpDir, stdio: 'inherit' });
  const tsYarnPkg = JSON.parse(fs.readFileSync(path.join(tmpDir, 'test-ts-yarn/package.json'), 'utf-8'));
  const yarnrcPath = path.join(tmpDir, 'test-ts-yarn/.yarnrc.yml');
  const rootYarnLock = path.join(tmpDir, 'test-ts-yarn/yarn.lock');
  const backendYarnLock = path.join(tmpDir, 'test-ts-yarn/backend/yarn.lock');

  if (!fs.existsSync(yarnrcPath) || !fs.readFileSync(yarnrcPath, 'utf-8').includes('nodeLinker: node-modules')) {
    throw new Error('test-ts-yarn missing .yarnrc.yml with nodeLinker: node-modules!');
  }
  if (!fs.existsSync(rootYarnLock) || !fs.existsSync(backendYarnLock)) {
    throw new Error('test-ts-yarn missing yarn.lock files!');
  }
  if (!tsYarnPkg.scripts['dev:full'].includes('yarn run')) {
    throw new Error('test-ts-yarn dev:full script does not use yarn run!');
  }
  console.log('test-ts-yarn passed!');

  // Test 4: Scaffold TypeScript + Node with PNPM
  console.log('Testing template: ts-node with PNPM...');
  execSync(`node "${nubStackBin}" test-ts-pnpm --ts --react --node --pnpm --no-install`, { cwd: tmpDir, stdio: 'inherit' });
  const tsPnpmPkg = JSON.parse(fs.readFileSync(path.join(tmpDir, 'test-ts-pnpm/package.json'), 'utf-8'));
  const pnpmWorkspacePath = path.join(tmpDir, 'test-ts-pnpm/pnpm-workspace.yaml');

  if (!fs.existsSync(pnpmWorkspacePath) || !fs.readFileSync(pnpmWorkspacePath, 'utf-8').includes('backend')) {
    throw new Error('test-ts-pnpm missing pnpm-workspace.yaml listing backend!');
  }
  if (!tsPnpmPkg.pnpm?.onlyBuiltDependencies?.includes('esbuild')) {
    throw new Error('test-ts-pnpm missing pnpm.onlyBuiltDependencies for esbuild!');
  }
  if (!tsPnpmPkg.scripts['dev:full'].includes('pnpm run')) {
    throw new Error('test-ts-pnpm dev:full script does not use pnpm run!');
  }
  console.log('test-ts-pnpm passed!');

  // Test 5: Scaffold TypeScript + Vue with Node (NPM)
  console.log('Testing template: vue-ts-node with NPM...');
  execSync(`node "${nubStackBin}" test-vue-ts-node --ts --vue --node --npm --no-install`, { cwd: tmpDir, stdio: 'inherit' });
  const vueTsDir = path.join(tmpDir, 'test-vue-ts-node');
  const vueTsPkg = JSON.parse(fs.readFileSync(path.join(vueTsDir, 'package.json'), 'utf-8'));
  const vueTsVite = fs.readFileSync(path.join(vueTsDir, 'vite.config.ts'), 'utf-8');
  const vueTsApp = fs.readFileSync(path.join(vueTsDir, 'src/App.vue'), 'utf-8');

  if (!vueTsPkg.dependencies?.vue || vueTsPkg.dependencies?.react) {
    throw new Error('test-vue-ts-node should depend on vue, not react!');
  }
  if (!vueTsPkg.devDependencies?.['@vitejs/plugin-vue'] || vueTsPkg.devDependencies?.['@vitejs/plugin-react']) {
    throw new Error('test-vue-ts-node should use @vitejs/plugin-vue, not @vitejs/plugin-react!');
  }
  if (!vueTsPkg.scripts.build.includes('vue-tsc')) {
    throw new Error('test-vue-ts-node build script should typecheck with vue-tsc!');
  }
  if (!vueTsVite.includes('@vitejs/plugin-vue') || !vueTsVite.includes('vue()') || !vueTsVite.includes('/api') || !vueTsVite.includes('./backend/public')) {
    throw new Error('test-vue-ts-node vite.config.ts missing Vue plugin, proxy, or outDir!');
  }
  if (!vueTsApp.includes('<script setup lang="ts">') || !vueTsApp.includes('test-vue-ts-node') || !vueTsApp.includes('/api/health')) {
    throw new Error('test-vue-ts-node src/App.vue missing setup script, project name, or health check!');
  }
  if (vueTsApp.includes('{{PROJECT_NAME}}')) {
    throw new Error('test-vue-ts-node left an unreplaced project name placeholder!');
  }
  for (const stale of ['src/App.tsx', 'src/main.tsx']) {
    if (fs.existsSync(path.join(vueTsDir, stale))) {
      throw new Error(`test-vue-ts-node should not contain React file ${stale}!`);
    }
  }
  if (!fs.existsSync(path.join(vueTsDir, 'src/main.ts')) || !fs.existsSync(path.join(vueTsDir, 'src/env.d.ts'))) {
    throw new Error('test-vue-ts-node missing src/main.ts or src/env.d.ts!');
  }
  console.log('test-vue-ts-node passed!');

  // Test 6: Scaffold JavaScript + Vue with Bun
  console.log('Testing template: vue-js-bun with Bun PM...');
  execSync(`node "${nubStackBin}" test-vue-js-bun --js --vue --bun --pm bun --no-install`, { cwd: tmpDir, stdio: 'inherit' });
  const vueJsDir = path.join(tmpDir, 'test-vue-js-bun');
  const vueJsPkg = JSON.parse(fs.readFileSync(path.join(vueJsDir, 'package.json'), 'utf-8'));
  const vueJsVite = fs.readFileSync(path.join(vueJsDir, 'vite.config.js'), 'utf-8');
  const vueJsApp = fs.readFileSync(path.join(vueJsDir, 'src/App.vue'), 'utf-8');
  const vueJsHtml = fs.readFileSync(path.join(vueJsDir, 'index.html'), 'utf-8');

  if (!vueJsPkg.dependencies?.vue || vueJsPkg.dependencies?.react) {
    throw new Error('test-vue-js-bun should depend on vue, not react!');
  }
  if (!vueJsPkg.devDependencies?.['@vitejs/plugin-vue']) {
    throw new Error('test-vue-js-bun missing @vitejs/plugin-vue!');
  }
  if (!vueJsVite.includes('@vitejs/plugin-vue') || !vueJsVite.includes('vue()')) {
    throw new Error('test-vue-js-bun vite.config.js missing Vue plugin!');
  }
  if (!vueJsApp.includes('<script setup>') || !vueJsApp.includes('test-vue-js-bun')) {
    throw new Error('test-vue-js-bun src/App.vue missing setup script or project name!');
  }
  if (!vueJsHtml.includes('id="app"') || !vueJsHtml.includes('/src/main.js')) {
    throw new Error('test-vue-js-bun index.html missing Vue mount point or main.js entry!');
  }
  if (!fs.existsSync(path.join(vueJsDir, 'src/main.js'))) {
    throw new Error('test-vue-js-bun missing src/main.js!');
  }
  console.log('test-vue-js-bun passed!');

  // Test 7: Scaffold TypeScript + React + Laravel (NPM)
  console.log('Testing template: ts-react-laravel with NPM...');
  execSync(`node "${nubStackBin}" test-ts-laravel --ts --react --laravel --npm --no-install`, { cwd: tmpDir, stdio: 'inherit' });
  const laravelDir = path.join(tmpDir, 'test-ts-laravel');
  const laravelPkg = JSON.parse(fs.readFileSync(path.join(laravelDir, 'package.json'), 'utf-8'));
  const laravelVite = fs.readFileSync(path.join(laravelDir, 'vite.config.ts'), 'utf-8');
  const laravelComposer = JSON.parse(fs.readFileSync(path.join(laravelDir, 'backend/composer.json'), 'utf-8'));
  const laravelBootstrap = fs.readFileSync(path.join(laravelDir, 'backend/bootstrap/app.php'), 'utf-8');
  const laravelApiRoutes = fs.readFileSync(path.join(laravelDir, 'backend/routes/api.php'), 'utf-8');
  const laravelWebRoutes = fs.readFileSync(path.join(laravelDir, 'backend/routes/web.php'), 'utf-8');
  const laravelEnv = fs.readFileSync(path.join(laravelDir, 'backend/.env.example'), 'utf-8');
  const laravelReadme = fs.readFileSync(path.join(laravelDir, 'README.md'), 'utf-8');
  const laravelGitignore = fs.readFileSync(path.join(laravelDir, '.gitignore'), 'utf-8');

  if (!laravelComposer.require?.['laravel/framework'] || !laravelComposer.require?.php) {
    throw new Error('test-ts-laravel composer.json missing laravel/framework or php requirement!');
  }
  if (!laravelComposer.scripts?.setup) {
    throw new Error('test-ts-laravel composer.json missing setup script!');
  }
  if (!laravelBootstrap.includes("api: __DIR__.'/../routes/api.php'")) {
    throw new Error('test-ts-laravel bootstrap/app.php missing API routes registration!');
  }
  for (const requiredBackendFile of ['artisan', 'public/index.php', 'routes/api.php', 'routes/web.php']) {
    if (!fs.existsSync(path.join(laravelDir, 'backend', requiredBackendFile))) {
      throw new Error(`test-ts-laravel missing backend/${requiredBackendFile}!`);
    }
  }
  if (fs.existsSync(path.join(laravelDir, 'backend/package.json'))) {
    throw new Error('test-ts-laravel should not contain backend/package.json!');
  }
  if (!laravelApiRoutes.includes('/health') || !laravelApiRoutes.includes('PHP + Laravel') || !laravelApiRoutes.includes('Hello from test-ts-laravel API!')) {
    throw new Error('test-ts-laravel routes/api.php missing health route, server label, or project name!');
  }
  if (laravelApiRoutes.includes('{{PROJECT_NAME}}') || laravelReadme.includes('{{PROJECT_NAME}}') || laravelEnv.includes('{{PROJECT_NAME}}')) {
    throw new Error('test-ts-laravel left an unreplaced project name placeholder!');
  }
  if (!laravelWebRoutes.includes("public_path('index.html')") || !laravelWebRoutes.includes("is('api', 'api/*')")) {
    throw new Error('test-ts-laravel routes/web.php missing SPA fallback or API exclusion!');
  }
  if (!laravelEnv.includes('APP_NAME="test-ts-laravel"')) {
    throw new Error('test-ts-laravel .env.example missing project APP_NAME!');
  }
  if (laravelPkg.workspaces) {
    throw new Error('test-ts-laravel should not declare workspaces for the Laravel backend!');
  }
  if (!laravelPkg.scripts['dev:server'].includes('php artisan serve') || !laravelPkg.scripts.start.includes('php artisan serve')) {
    throw new Error('test-ts-laravel dev:server/start scripts should run php artisan serve!');
  }
  if (laravelPkg.scripts['build:backend'] || laravelPkg.scripts.build.includes('build:backend')) {
    throw new Error('test-ts-laravel build script should not call build:backend!');
  }
  if (!laravelPkg.scripts.build.includes('tsc -b') || !laravelPkg.scripts.build.includes('vite build')) {
    throw new Error('test-ts-laravel build script should typecheck and build the frontend!');
  }
  if (!laravelPkg.scripts['install:backend'].includes('composer install')) {
    throw new Error('test-ts-laravel install:backend script should run composer install!');
  }
  if (!laravelVite.includes('outDir: \'./backend/public\'') || !laravelVite.includes('emptyOutDir: false') || !laravelVite.includes('/api')) {
    throw new Error('test-ts-laravel vite.config.ts missing Laravel-safe outDir/emptyOutDir or proxy!');
  }
  if (!laravelReadme.includes('composer setup') || !laravelGitignore.includes('backend/public/assets') || /^backend\/public$/m.test(laravelGitignore)) {
    throw new Error('test-ts-laravel README/.gitignore missing Laravel setup or public directory rules!');
  }
  console.log('test-ts-laravel passed!');

  // Test 8: Scaffold JavaScript + Vue + Laravel with PNPM (--php alias)
  console.log('Testing template: vue-js-laravel with PNPM...');
  execSync(`node "${nubStackBin}" test-vue-js-laravel --js --vue --php --pnpm --no-install`, { cwd: tmpDir, stdio: 'inherit' });
  const vueLaravelDir = path.join(tmpDir, 'test-vue-js-laravel');
  const vueLaravelPkg = JSON.parse(fs.readFileSync(path.join(vueLaravelDir, 'package.json'), 'utf-8'));
  const vueLaravelVite = fs.readFileSync(path.join(vueLaravelDir, 'vite.config.js'), 'utf-8');
  const vueLaravelApp = fs.readFileSync(path.join(vueLaravelDir, 'src/App.vue'), 'utf-8');
  const vueLaravelApiRoutes = fs.readFileSync(path.join(vueLaravelDir, 'backend/routes/api.php'), 'utf-8');

  if (!vueLaravelPkg.scripts['dev:full'].includes('pnpm run') || !vueLaravelPkg.scripts['dev:server'].includes('php artisan serve')) {
    throw new Error('test-vue-js-laravel package scripts missing pnpm run or php artisan serve!');
  }
  if (vueLaravelPkg.scripts.build !== 'vite build') {
    throw new Error('test-vue-js-laravel build script should only run vite build!');
  }
  if (vueLaravelPkg.workspaces) {
    throw new Error('test-vue-js-laravel should not declare workspaces!');
  }
  if (fs.existsSync(path.join(vueLaravelDir, 'pnpm-workspace.yaml'))) {
    throw new Error('test-vue-js-laravel should not create pnpm-workspace.yaml for Laravel!');
  }
  if (!vueLaravelVite.includes("outDir: './backend/public'") || !vueLaravelVite.includes('emptyOutDir: false') || !vueLaravelVite.includes('vue()')) {
    throw new Error('test-vue-js-laravel vite.config.js missing Vue plugin or Laravel-safe build settings!');
  }
  if (!vueLaravelApp.includes('test-vue-js-laravel') || !vueLaravelApp.includes('/api/health')) {
    throw new Error('test-vue-js-laravel src/App.vue missing project name or health check!');
  }
  if (!vueLaravelApiRoutes.includes('Hello from test-vue-js-laravel API!')) {
    throw new Error('test-vue-js-laravel routes/api.php missing replaced project name!');
  }
  console.log('test-vue-js-laravel passed!');

  // Test 9: Scaffold TypeScript + Svelte + Node (NPM)
  console.log('Testing template: svelte-ts-node with NPM...');
  execSync(`node "${nubStackBin}" test-svelte-ts-node --ts --svelte --node --npm --no-install`, { cwd: tmpDir, stdio: 'inherit' });
  const svelteTsDir = path.join(tmpDir, 'test-svelte-ts-node');
  const svelteTsPkg = JSON.parse(fs.readFileSync(path.join(svelteTsDir, 'package.json'), 'utf-8'));
  const svelteTsVite = fs.readFileSync(path.join(svelteTsDir, 'vite.config.ts'), 'utf-8');
  const svelteTsApp = fs.readFileSync(path.join(svelteTsDir, 'src/App.svelte'), 'utf-8');
  const svelteTsMain = fs.readFileSync(path.join(svelteTsDir, 'src/main.ts'), 'utf-8');
  const svelteTsHtml = fs.readFileSync(path.join(svelteTsDir, 'index.html'), 'utf-8');
  const svelteTsConfig = fs.readFileSync(path.join(svelteTsDir, 'tsconfig.json'), 'utf-8');
  const svelteConfig = fs.readFileSync(path.join(svelteTsDir, 'svelte.config.js'), 'utf-8');

  if (!svelteTsPkg.devDependencies?.svelte || !svelteTsPkg.devDependencies?.['@sveltejs/vite-plugin-svelte']) {
    throw new Error('test-svelte-ts-node missing svelte or @sveltejs/vite-plugin-svelte!');
  }
  if (!svelteTsPkg.devDependencies?.['svelte-check'] || !svelteTsPkg.devDependencies?.['@tsconfig/svelte']) {
    throw new Error('test-svelte-ts-node missing svelte-check or @tsconfig/svelte!');
  }
  if (svelteTsPkg.dependencies?.react || svelteTsPkg.dependencies?.vue) {
    throw new Error('test-svelte-ts-node should not depend on react or vue!');
  }
  if (!svelteTsPkg.scripts.build.includes('svelte-check --tsconfig ./tsconfig.json') || !svelteTsPkg.scripts.build.includes('vite build')) {
    throw new Error('test-svelte-ts-node build script should run svelte-check and vite build!');
  }
  if (!svelteTsVite.includes('@sveltejs/vite-plugin-svelte') || !svelteTsVite.includes('svelte()') || !svelteTsVite.includes('/api') || !svelteTsVite.includes('./backend/public')) {
    throw new Error('test-svelte-ts-node vite.config.ts missing Svelte plugin, proxy, or outDir!');
  }
  if (!svelteTsApp.includes('<script lang="ts">') || !svelteTsApp.includes('$state') || !svelteTsApp.includes('test-svelte-ts-node') || !svelteTsApp.includes('/api/health')) {
    throw new Error('test-svelte-ts-node src/App.svelte missing TS script, runes, project name, or health check!');
  }
  if (svelteTsApp.includes('{{PROJECT_NAME}}')) {
    throw new Error('test-svelte-ts-node left an unreplaced project name placeholder!');
  }
  if (!svelteTsMain.includes("from 'svelte'") || !svelteTsMain.includes('mount(App')) {
    throw new Error('test-svelte-ts-node src/main.ts should mount the Svelte app!');
  }
  if (!svelteTsHtml.includes('id="app"') || !svelteTsHtml.includes('/src/main.ts')) {
    throw new Error('test-svelte-ts-node index.html missing mount point or main.ts entry!');
  }
  if (!svelteTsConfig.includes('@tsconfig/svelte') || !svelteTsConfig.includes('**/*.svelte')) {
    throw new Error('test-svelte-ts-node tsconfig.json missing Svelte config or Svelte includes!');
  }
  if (!svelteConfig.includes('vitePreprocess')) {
    throw new Error('test-svelte-ts-node svelte.config.js missing vitePreprocess!');
  }
  for (const stale of ['src/App.tsx', 'src/App.vue', 'src/main.tsx']) {
    if (fs.existsSync(path.join(svelteTsDir, stale))) {
      throw new Error(`test-svelte-ts-node should not contain React/Vue file ${stale}!`);
    }
  }
  console.log('test-svelte-ts-node passed!');

  // Test 10: Scaffold JavaScript + Svelte + Laravel (PNPM)
  console.log('Testing template: svelte-js-laravel with PNPM...');
  execSync(`node "${nubStackBin}" test-svelte-js-laravel --js --svelte --php --pnpm --no-install`, { cwd: tmpDir, stdio: 'inherit' });
  const svelteLaravelDir = path.join(tmpDir, 'test-svelte-js-laravel');
  const svelteLaravelPkg = JSON.parse(fs.readFileSync(path.join(svelteLaravelDir, 'package.json'), 'utf-8'));
  const svelteLaravelVite = fs.readFileSync(path.join(svelteLaravelDir, 'vite.config.js'), 'utf-8');
  const svelteLaravelApp = fs.readFileSync(path.join(svelteLaravelDir, 'src/App.svelte'), 'utf-8');
  const svelteLaravelMain = fs.readFileSync(path.join(svelteLaravelDir, 'src/main.js'), 'utf-8');
  const svelteLaravelApi = fs.readFileSync(path.join(svelteLaravelDir, 'backend/routes/api.php'), 'utf-8');

  if (!svelteLaravelPkg.devDependencies?.svelte || !svelteLaravelPkg.devDependencies?.['@sveltejs/vite-plugin-svelte']) {
    throw new Error('test-svelte-js-laravel missing svelte dependencies!');
  }
  if (svelteLaravelPkg.scripts.build !== 'vite build' || svelteLaravelPkg.scripts['build:backend']) {
    throw new Error('test-svelte-js-laravel build script should only run vite build!');
  }
  if (!svelteLaravelPkg.scripts['dev:server'].includes('php artisan serve') || !svelteLaravelPkg.scripts['dev:full'].includes('pnpm run')) {
    throw new Error('test-svelte-js-laravel dev scripts missing php artisan serve or pnpm run!');
  }
  if (svelteLaravelPkg.workspaces || fs.existsSync(path.join(svelteLaravelDir, 'pnpm-workspace.yaml'))) {
    throw new Error('test-svelte-js-laravel should not contain JS workspace config!');
  }
  if (!svelteLaravelVite.includes('outDir: \'./backend/public\'') || !svelteLaravelVite.includes('emptyOutDir: false') || !svelteLaravelVite.includes('svelte()')) {
    throw new Error('test-svelte-js-laravel vite.config.js missing Svelte plugin or Laravel-safe build settings!');
  }
  if (svelteLaravelApp.includes('<script lang="ts">') || !svelteLaravelApp.includes('$state') || !svelteLaravelApp.includes('test-svelte-js-laravel')) {
    throw new Error('test-svelte-js-laravel src/App.svelte missing JS script, runes, or project name!');
  }
  if (!svelteLaravelMain.includes('mount(App') || !svelteLaravelApi.includes('Hello from test-svelte-js-laravel API!')) {
    throw new Error('test-svelte-js-laravel main.js or Laravel API route missing expected content!');
  }
  console.log('test-svelte-js-laravel passed!');

  // Test 11: Scaffold TypeScript + React + Django (NPM)
  console.log('Testing template: react-ts-django with NPM...');
  execSync(`node "${nubStackBin}" test-django-ts --ts --react --django --npm --no-install`, { cwd: tmpDir, stdio: 'inherit' });
  const djangoDir = path.join(tmpDir, 'test-django-ts');
  const djangoPkg = JSON.parse(fs.readFileSync(path.join(djangoDir, 'package.json'), 'utf-8'));
  const djangoVite = fs.readFileSync(path.join(djangoDir, 'vite.config.ts'), 'utf-8');
  const djangoViews = fs.readFileSync(path.join(djangoDir, 'backend/api/views.py'), 'utf-8');
  const djangoUrls = fs.readFileSync(path.join(djangoDir, 'backend/config/urls.py'), 'utf-8');
  const djangoSettings = fs.readFileSync(path.join(djangoDir, 'backend/config/settings.py'), 'utf-8');
  const djangoRequirements = fs.readFileSync(path.join(djangoDir, 'backend/requirements.txt'), 'utf-8');

  if (djangoPkg.workspaces) {
    throw new Error('test-django-ts should not declare workspaces!');
  }
  if (djangoPkg.scripts.build !== 'tsc -b && vite build' || djangoPkg.scripts['build:backend']) {
    throw new Error('test-django-ts build script should only run the frontend build!');
  }
  if (!djangoPkg.scripts['dev:server'].includes('manage.py runserver 0.0.0.0:${PORT:-3000}') || !djangoPkg.scripts['dev:full'].includes('npm run')) {
    throw new Error('test-django-ts dev scripts missing manage.py runserver or npm run!');
  }
  if (!djangoPkg.scripts.start.includes('gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-3000}')) {
    throw new Error('test-django-ts start script missing gunicorn!');
  }
  if (!djangoPkg.scripts['install:backend'].includes('venv') || !djangoPkg.scripts['install:backend'].includes('requirements.txt')) {
    throw new Error('test-django-ts install:backend script missing venv or requirements install!');
  }
  if (!djangoVite.includes('/api') || !djangoVite.includes('./backend/public') || !djangoVite.includes('emptyOutDir: true')) {
    throw new Error('test-django-ts vite.config.ts missing proxy, outDir, or emptyOutDir!');
  }
  if (!fs.existsSync(path.join(djangoDir, 'backend/manage.py'))) {
    throw new Error('test-django-ts missing backend/manage.py!');
  }
  if (fs.existsSync(path.join(djangoDir, 'backend/package.json'))) {
    throw new Error('test-django-ts should not contain a Node backend package.json!');
  }
  if (!fs.existsSync(path.join(djangoDir, 'backend/.gitignore')) || !fs.readFileSync(path.join(djangoDir, 'backend/.gitignore'), 'utf-8').includes('.venv/')) {
    throw new Error('test-django-ts backend .gitignore missing .venv/!');
  }
  if (fs.existsSync(path.join(djangoDir, 'backend/public'))) {
    // backend/public is generated by the frontend build and should not be pre-created
    throw new Error('test-django-ts should not pre-create backend/public!');
  }
  if (!djangoRequirements.includes('Django') || !djangoRequirements.includes('gunicorn')) {
    throw new Error('test-django-ts requirements.txt missing Django or gunicorn!');
  }
  if (!djangoUrls.includes("path('api/', include('api.urls'))") || !djangoUrls.includes('views.spa')) {
    throw new Error('test-django-ts config/urls.py missing API routes or SPA fallback!');
  }
  if (!djangoSettings.includes("'api'")) {
    throw new Error('test-django-ts config/settings.py missing api app!');
  }
  if (!djangoViews.includes('Hello from test-django-ts API!') || djangoViews.includes('{{PROJECT_NAME}}')) {
    throw new Error('test-django-ts api/views.py failed placeholder replacement!');
  }
  console.log('test-django-ts passed!');

  // Test 12: Scaffold JavaScript + Vue + FastAPI (PNPM)
  console.log('Testing template: vue-js-fastapi with PNPM...');
  execSync(`node "${nubStackBin}" test-fastapi-js --js --vue --fastapi --pnpm --no-install`, { cwd: tmpDir, stdio: 'inherit' });
  const fastapiDir = path.join(tmpDir, 'test-fastapi-js');
  const fastapiPkg = JSON.parse(fs.readFileSync(path.join(fastapiDir, 'package.json'), 'utf-8'));
  const fastapiVite = fs.readFileSync(path.join(fastapiDir, 'vite.config.js'), 'utf-8');
  const fastapiMain = fs.readFileSync(path.join(fastapiDir, 'backend/app/main.py'), 'utf-8');
  const fastapiRequirements = fs.readFileSync(path.join(fastapiDir, 'backend/requirements.txt'), 'utf-8');
  const fastapiApp = fs.readFileSync(path.join(fastapiDir, 'src/App.vue'), 'utf-8');

  if (fastapiPkg.workspaces || fs.existsSync(path.join(fastapiDir, 'pnpm-workspace.yaml'))) {
    throw new Error('test-fastapi-js should not contain JS workspace config!');
  }
  if (fastapiPkg.scripts.build !== 'vite build' || fastapiPkg.scripts['build:backend']) {
    throw new Error('test-fastapi-js build script should only run vite build!');
  }
  if (!fastapiPkg.scripts['dev:server'].includes('uvicorn app.main:app --reload --host 0.0.0.0 --port ${PORT:-3000}')) {
    throw new Error('test-fastapi-js dev:server script missing uvicorn reload command!');
  }
  if (fastapiPkg.scripts.start !== 'cd backend && .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-3000}') {
    throw new Error('test-fastapi-js start script missing uvicorn command!');
  }
  if (!fastapiPkg.scripts['dev:full'].includes('pnpm run') || !fastapiPkg.scripts['install:backend'].includes('requirements.txt')) {
    throw new Error('test-fastapi-js dev:full or install:backend script incorrect!');
  }
  if (!fastapiVite.includes('vue()') || !fastapiVite.includes('/api') || !fastapiVite.includes('./backend/public') || !fastapiVite.includes('emptyOutDir: true')) {
    throw new Error('test-fastapi-js vite.config.js missing Vue plugin, proxy, outDir, or emptyOutDir!');
  }
  if (fs.existsSync(path.join(fastapiDir, 'backend/package.json')) || fs.existsSync(path.join(fastapiDir, 'backend/manage.py'))) {
    throw new Error('test-fastapi-js contains unexpected backend files!');
  }
  if (!fs.existsSync(path.join(fastapiDir, 'backend/.gitignore')) || !fs.readFileSync(path.join(fastapiDir, 'backend/.gitignore'), 'utf-8').includes('.venv/')) {
    throw new Error('test-fastapi-js backend .gitignore missing .venv/!');
  }
  if (!fastapiRequirements.includes('fastapi') || !fastapiRequirements.includes('uvicorn')) {
    throw new Error('test-fastapi-js requirements.txt missing fastapi or uvicorn!');
  }
  if (!fastapiMain.includes('Hello from test-fastapi-js API!') || fastapiMain.includes('{{PROJECT_NAME}}')) {
    throw new Error('test-fastapi-js app/main.py failed placeholder replacement!');
  }
  if (!fastapiMain.includes('StaticFiles') || !fastapiMain.includes('FileResponse(index)') || !fastapiMain.includes('"api/"')) {
    throw new Error('test-fastapi-js app/main.py missing static serving or SPA fallback!');
  }
  if (!fastapiApp.includes('test-fastapi-js') || !fastapiApp.includes('/api/health')) {
    throw new Error('test-fastapi-js src/App.vue missing project name or health check!');
  }
  console.log('test-fastapi-js passed!');

  // Test 13: Scaffold TypeScript + Svelte + Go (Gin) with NPM
  console.log('Testing template: svelte-ts-gin with NPM...');
  execSync(`node "${nubStackBin}" test-gin-ts --ts --svelte --gin --npm --no-install`, { cwd: tmpDir, stdio: 'inherit' });
  const ginDir = path.join(tmpDir, 'test-gin-ts');
  const ginPkg = JSON.parse(fs.readFileSync(path.join(ginDir, 'package.json'), 'utf-8'));
  const ginVite = fs.readFileSync(path.join(ginDir, 'vite.config.ts'), 'utf-8');
  const ginMain = fs.readFileSync(path.join(ginDir, 'backend/main.go'), 'utf-8');
  const ginMod = fs.readFileSync(path.join(ginDir, 'backend/go.mod'), 'utf-8');
  const ginSum = fs.readFileSync(path.join(ginDir, 'backend/go.sum'), 'utf-8');
  const ginGitignore = fs.readFileSync(path.join(ginDir, 'backend/.gitignore'), 'utf-8');
  const ginReadme = fs.readFileSync(path.join(ginDir, 'README.md'), 'utf-8');

  if (ginPkg.workspaces || fs.existsSync(path.join(ginDir, 'backend/package.json'))) {
    throw new Error('test-gin-ts should not contain JS workspace or backend package.json!');
  }
  if (!ginPkg.scripts.build.includes('svelte-check --tsconfig ./tsconfig.json') || !ginPkg.scripts.build.includes('vite build') || !ginPkg.scripts.build.includes('npm run build:backend')) {
    throw new Error('test-gin-ts build script should run svelte-check, vite build, and build:backend!');
  }
  if (ginPkg.scripts['build:backend'] !== 'cd backend && go build -o bin/server .') {
    throw new Error('test-gin-ts build:backend script missing Go build command!');
  }
  if (ginPkg.scripts['dev:server'] !== 'cd backend && go run .') {
    throw new Error('test-gin-ts dev:server script should run go run .!');
  }
  if (ginPkg.scripts.start !== 'cd backend && ./bin/server') {
    throw new Error('test-gin-ts start script should run the compiled Gin binary!');
  }
  if (ginPkg.scripts['install:backend'] !== 'cd backend && go mod tidy') {
    throw new Error('test-gin-ts install:backend script should run go mod tidy!');
  }
  if (!ginVite.includes('svelte()') || !ginVite.includes('/api') || !ginVite.includes('./backend/public') || !ginVite.includes('emptyOutDir: true')) {
    throw new Error('test-gin-ts vite.config.ts missing Svelte plugin, proxy, outDir, or emptyOutDir!');
  }
  if (!ginMod.includes('module test-gin-ts') || !ginMod.includes('go 1.23.0') || !ginMod.includes('github.com/gin-gonic/gin v1.11.0')) {
    throw new Error('test-gin-ts backend/go.mod missing module, Go version, or Gin dependency!');
  }
  if (ginMod.includes('{{') || !ginSum.includes('github.com/gin-gonic/gin v1.11.0')) {
    throw new Error('test-gin-ts backend/go.sum missing Gin checksums or go.mod has placeholders!');
  }
  for (const required of [
    'package main',
    'router.Group("/api")',
    'api.GET("/health"',
    'api.GET("/hello"',
    'Go + Gin',
    'Hello from test-gin-ts API!',
    'router.Static("/assets"',
    'router.NoRoute(',
    'API route not found',
    'Asset not found',
    'index.html',
    'router.Run(":" + port)'
  ]) {
    if (!ginMain.includes(required)) {
      throw new Error(`test-gin-ts backend/main.go missing "${required}"!`);
    }
  }
  if (ginMain.includes('{{')) {
    throw new Error('test-gin-ts backend/main.go has unreplaced placeholders!');
  }
  if (!ginGitignore.includes('bin/') || !ginGitignore.includes('public/')) {
    throw new Error('test-gin-ts backend/.gitignore missing bin/ or public/!');
  }
  if (fs.existsSync(path.join(ginDir, 'backend/public')) || fs.existsSync(path.join(ginDir, 'backend/bin'))) {
    throw new Error('test-gin-ts should not pre-create backend/public or backend/bin!');
  }
  if (!ginReadme.includes('Go + Gin') || !ginReadme.includes('test-gin-ts')) {
    throw new Error('test-gin-ts README.md missing Go/Gin details or project name!');
  }
  console.log('test-gin-ts passed!');

  // Test 14: Scaffold TypeScript + React + NestJS (NPM)
  console.log('Testing template: react-ts-nestjs with NPM...');
  execSync(`node "${nubStackBin}" test-nest-ts --ts --react --nestjs --npm --no-install`, { cwd: tmpDir, stdio: 'inherit' });
  const nestTsDir = path.join(tmpDir, 'test-nest-ts');
  const nestTsPkg = JSON.parse(fs.readFileSync(path.join(nestTsDir, 'package.json'), 'utf-8'));
  const nestTsBackendPkg = JSON.parse(fs.readFileSync(path.join(nestTsDir, 'backend/package.json'), 'utf-8'));
  const nestTsMain = fs.readFileSync(path.join(nestTsDir, 'backend/src/main.ts'), 'utf-8');
  const nestTsController = fs.readFileSync(path.join(nestTsDir, 'backend/src/app.controller.ts'), 'utf-8');
  const nestTsReadme = fs.readFileSync(path.join(nestTsDir, 'README.md'), 'utf-8');

  if (nestTsPkg.workspaces || fs.existsSync(path.join(nestTsDir, 'pnpm-workspace.yaml'))) {
    throw new Error('test-nest-ts should not contain JS workspace config!');
  }
  if (nestTsPkg.scripts.build !== 'tsc -b && vite build && npm run build:backend') {
    throw new Error('test-nest-ts build script should keep build:backend!');
  }
  if (nestTsPkg.scripts['build:backend'] !== 'cd backend && npm run build') {
    throw new Error('test-nest-ts build:backend script missing NestJS build!');
  }
  if (nestTsPkg.scripts['dev:server'] !== 'cd backend && npm run dev' || nestTsPkg.scripts.start !== 'cd backend && npm run start') {
    throw new Error('test-nest-ts dev:server or start script incorrect!');
  }
  if (nestTsPkg.scripts['install:backend'] !== 'cd backend && npm install') {
    throw new Error('test-nest-ts install:backend script incorrect!');
  }
  if (!fs.existsSync(path.join(nestTsDir, 'backend/src/main.ts')) ||
      !fs.existsSync(path.join(nestTsDir, 'backend/src/app.module.ts')) ||
      !fs.existsSync(path.join(nestTsDir, 'backend/tsconfig.json'))) {
    throw new Error('test-nest-ts missing NestJS TypeScript backend files!');
  }
  if (fs.existsSync(path.join(nestTsDir, 'backend/src/main.js')) ||
      fs.existsSync(path.join(nestTsDir, 'backend/babel.config.json')) ||
      fs.existsSync(path.join(nestTsDir, 'backend/ts')) ||
      fs.existsSync(path.join(nestTsDir, 'backend/js'))) {
    throw new Error('test-nest-ts should not contain JavaScript variant or temporary variant dirs!');
  }
  if (!nestTsBackendPkg.dependencies?.['@nestjs/core'] ||
      !nestTsBackendPkg.dependencies?.['@nestjs/common'] ||
      !nestTsBackendPkg.dependencies?.['@nestjs/platform-express']) {
    throw new Error('test-nest-ts backend/package.json missing NestJS dependencies!');
  }
  if (nestTsBackendPkg.scripts.build !== 'tsc -p tsconfig.json' || nestTsBackendPkg.scripts.start !== 'node dist/main.js') {
    throw new Error('test-nest-ts backend scripts missing NestJS tsc build or node start!');
  }
  for (const required of ['NestFactory', 'useStaticAssets', 'express.use', 'Asset not found', 'index.html', 'PORT', 'PUBLIC_DIR']) {
    if (!nestTsMain.includes(required)) {
      throw new Error(`test-nest-ts backend/src/main.ts missing "${required}"!`);
    }
  }
  if (!nestTsController.includes("@Controller('api')") || !nestTsController.includes("@Get('health')") ||
      !nestTsController.includes("@Get('hello')") || !nestTsController.includes('Hello from test-nest-ts API!') ||
      nestTsController.includes('{{')) {
    throw new Error('test-nest-ts app.controller.ts missing API routes or placeholder replacement!');
  }
  if (nestTsMain.includes('{{') || !nestTsReadme.includes('NestJS') || !nestTsReadme.includes('test-nest-ts')) {
    throw new Error('test-nest-ts README or main.ts missing NestJS details or has unreplaced placeholders!');
  }
  console.log('test-nest-ts passed!');

  // Test 15: Scaffold JavaScript + Vue + NestJS (PNPM)
  console.log('Testing template: vue-js-nestjs with PNPM...');
  execSync(`node "${nubStackBin}" test-nest-js --js --vue --nest --pnpm --no-install`, { cwd: tmpDir, stdio: 'inherit' });
  const nestJsDir = path.join(tmpDir, 'test-nest-js');
  const nestJsPkg = JSON.parse(fs.readFileSync(path.join(nestJsDir, 'package.json'), 'utf-8'));
  const nestJsBackendPkg = JSON.parse(fs.readFileSync(path.join(nestJsDir, 'backend/package.json'), 'utf-8'));
  const nestJsBabel = JSON.parse(fs.readFileSync(path.join(nestJsDir, 'backend/babel.config.json'), 'utf-8'));
  const nestJsMain = fs.readFileSync(path.join(nestJsDir, 'backend/src/main.js'), 'utf-8');
  const nestJsController = fs.readFileSync(path.join(nestJsDir, 'backend/src/app.controller.js'), 'utf-8');

  if (nestJsPkg.workspaces || fs.existsSync(path.join(nestJsDir, 'pnpm-workspace.yaml'))) {
    throw new Error('test-nest-js should not contain JS workspace config!');
  }
  if (nestJsPkg.scripts.build !== 'vite build && pnpm run build:backend' ||
      nestJsPkg.scripts['dev:server'] !== 'cd backend && pnpm run dev' ||
      nestJsPkg.scripts.start !== 'cd backend && pnpm run start') {
    throw new Error('test-nest-js root scripts incorrect for PNPM!');
  }
  if (!fs.existsSync(path.join(nestJsDir, 'backend/src/main.js')) ||
      !fs.existsSync(path.join(nestJsDir, 'backend/src/app.module.js')) ||
      fs.existsSync(path.join(nestJsDir, 'backend/src/main.ts')) ||
      fs.existsSync(path.join(nestJsDir, 'backend/tsconfig.json'))) {
    throw new Error('test-nest-js should only contain JavaScript NestJS backend files!');
  }
  if (nestJsBackendPkg.type !== 'commonjs' || nestJsBackendPkg.scripts.build !== 'babel src --out-dir dist' ||
      nestJsBackendPkg.scripts.start !== 'node dist/main.js' || !nestJsBackendPkg.scripts.dev.includes('@babel/register')) {
    throw new Error('test-nest-js backend package scripts missing Babel build or Node start!');
  }
  if (!nestJsBackendPkg.devDependencies?.['@babel/core'] ||
      !nestJsBackendPkg.devDependencies?.['@babel/plugin-proposal-decorators']) {
    throw new Error('test-nest-js backend devDependencies missing Babel decorator support!');
  }
  const babelPlugins = JSON.stringify(nestJsBabel.plugins || []);
  if (!babelPlugins.includes('plugin-proposal-decorators') || !babelPlugins.includes('version":"legacy')) {
    throw new Error('test-nest-js babel.config.json missing legacy decorators plugin!');
  }
  if (!nestJsMain.includes('NestFactory') || !nestJsMain.includes('useStaticAssets') ||
      nestJsMain.includes('{{') || !nestJsController.includes('Hello from test-nest-js API!')) {
    throw new Error('test-nest-js NestJS JavaScript files invalid!');
  }
  console.log('test-nest-js passed!');

  console.log('\nAll tests passed successfully!');
} finally {
  if (fs.existsSync(tmpDir)) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
