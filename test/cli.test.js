import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const nubStackBin = path.resolve(__dirname, '../bin/cli.js');
const tmpDir = path.resolve(__dirname, '../.tmp-test');

if (fs.existsSync(tmpDir)) {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
fs.mkdirSync(tmpDir, { recursive: true });

console.log('Testing nub-stack scaffolding CLI...');

try {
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

  console.log('\nAll tests passed successfully!');
} finally {
  if (fs.existsSync(tmpDir)) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
