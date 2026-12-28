import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { colors } from './colors.js';
import { copyDir, applyBackendOverlay } from './generator.js';
import { prompt, selectOption } from './prompt.js';
import {
  hasCommand,
  refreshPath,
  detectDevice,
  getRequiredTools,
  getToolLabel,
  getToolUrl,
  isToolInstalled,
  ensureBackendTools
} from './system.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BANNER = `
${colors.cyan(colors.bold('   _   _ _   _ ____        ____ _____    _    ____ _  __'))}
${colors.cyan(colors.bold('  | \\ | | | | | __ )      / ___|_   _|  / \\  / ___| |/ /'))}
${colors.blue(colors.bold('  |  \\| | | | |  _ \\ ____ \\___ \\ | |   / _ \\| |   | \' / '))}
${colors.blue(colors.bold('  | |\\  | |_| | |_) |_____|___) || |  / ___ \\ |___| . \\ '))}
${colors.magenta(colors.bold('  |_| \\_|\\___/|____/      |____/ |_| /_/   \\_\\____|_|\\_\\'))}

${colors.dim('  Dual-Mode Full-Stack Scaffolder • dev proxy /api ⇄ prod static server')}
`;

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    projectName: '',
    language: '', // 'ts' or 'js'
    frontend: '', // 'react', 'vue' or 'svelte'
    backend: '',  // 'bun', 'node', 'nestjs', 'laravel', 'django', 'fastapi' or 'gin'
    install: null,
    pm: '',
    help: false
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--ts' || arg === '--typescript') {
      options.language = 'ts';
    } else if (arg === '--js' || arg === '--javascript') {
      options.language = 'js';
    } else if (arg === '--vue' || arg === '--vuejs') {
      options.frontend = 'vue';
    } else if (arg === '--svelte' || arg === '--sveltejs') {
      options.frontend = 'svelte';
    } else if (arg === '--react' || arg === '--reactjs') {
      options.frontend = 'react';
    } else if (arg === '--bun' || arg === '--elysia') {
      options.backend = 'bun';
    } else if (arg === '--node' || arg === '--express') {
      options.backend = 'node';
    } else if (arg === '--nestjs' || arg === '--nest') {
      options.backend = 'nestjs';
    } else if (arg === '--laravel' || arg === '--php') {
      options.backend = 'laravel';
    } else if (arg === '--django') {
      options.backend = 'django';
    } else if (arg === '--fastapi') {
      options.backend = 'fastapi';
    } else if (arg === '--gin' || arg === '--go') {
      options.backend = 'gin';
    } else if (arg === '--install') {
      options.install = true;
    } else if (arg === '--no-install') {
      options.install = false;
    } else if (arg === '--pm' && args[i + 1]) {
      options.pm = args[++i];
    } else if (arg.startsWith('--pm=')) {
      options.pm = arg.split('=')[1];
    } else if (arg === '--yarn') {
      options.pm = 'yarn';
    } else if (arg === '--pnpm') {
      options.pm = 'pnpm';
    } else if (arg === '--npm') {
      options.pm = 'npm';
    } else if (!arg.startsWith('-') && !options.projectName) {
      options.projectName = arg;
    }
  }

  return options;
}

function detectInvokedPackageManager() {
  const userAgent = process.env.npm_config_user_agent || '';
  if (userAgent.startsWith('yarn')) return 'yarn';
  if (userAgent.startsWith('pnpm')) return 'pnpm';
  if (userAgent.startsWith('bun')) return 'bun';
  if (userAgent.startsWith('npm')) return 'npm';
  if (typeof process.versions.bun !== 'undefined') return 'bun';
  return null;
}

function printHelp() {
  console.log(BANNER);
  console.log(`
${colors.bold('USAGE:')}
  ${colors.cyan('npx nub-stack')} [project-name] [options]
  ${colors.cyan('npm create nub-stack@latest')} [project-name] [options]
  ${colors.cyan('pnpm create nub-stack')} [project-name] [options]
  ${colors.cyan('yarn create nub-stack')} [project-name] [options]
  ${colors.cyan('bun create nub-stack')} [project-name] [options]

${colors.bold('OPTIONS:')}
  ${colors.green('--ts, --typescript')}    Use TypeScript for frontend (and Bun/Node backend)
  ${colors.green('--js, --javascript')}    Use JavaScript for frontend (and Bun/Node backend)
  ${colors.green('--react, --reactjs')}    Use React 19 frontend (default)
  ${colors.green('--vue, --vuejs')}        Use Vue 3 frontend
  ${colors.green('--svelte, --sveltejs')}  Use Svelte 5 frontend
  ${colors.green('--bun, --elysia')}       Use Bun + Elysia backend (match-nexx style)
  ${colors.green('--node, --express')}     Use Node.js + Express backend (universal)
  ${colors.green('--nestjs, --nest')}      Use NestJS backend
  ${colors.green('--laravel, --php')}      Use PHP + Laravel backend
  ${colors.green('--django')}              Use Python + Django backend
  ${colors.green('--fastapi')}             Use Python + FastAPI backend
  ${colors.green('--gin, --go')}           Use Go + Gin backend
  ${colors.green('--install')}             Install dependencies and any missing backend runtimes
  ${colors.green('--no-install')}          Skip dependency installation
  ${colors.green('--pm <npm|pnpm|bun|yarn>')} Package manager to use
  ${colors.green('--yarn')}                Use yarn as package manager
  ${colors.green('--pnpm')}                Use pnpm as package manager
  ${colors.green('--npm')}                 Use npm as package manager
  ${colors.green('-h, --help')}            Show this help message

${colors.bold('ARCHITECTURE:')}
  • ${colors.bold('Development')}: Frontend dev server (Vite) proxies ${colors.cyan('/api')} to backend.
  • ${colors.bold('Production')}: Frontend builds into backend public dir; backend serves frontend & ${colors.cyan('/api')}.
`);
}

async function main() {
  const options = parseArgs();

  if (options.help) {
    printHelp();
    process.exit(0);
  }

  console.log(BANNER);
  refreshPath();

  // 1. Frontend framework: React, Vue, or Svelte (required, asked first)
  let frontend = options.frontend;
  if (!frontend) {
    frontend = await selectOption({
      message: 'Select frontend framework',
      options: [
        { value: 'react', label: 'React' },
        { value: 'vue', label: 'Vue' },
        { value: 'svelte', label: 'Svelte' }
      ],
      defaultValue: 'react'
    });
  }

  // 2. Project name
  let targetName = options.projectName;
  if (!targetName) {
    targetName = await prompt(`${colors.bold('?')} ${colors.cyan('Project name')}`, 'my-nub-stack-app');
  }

  const targetDir = path.resolve(process.cwd(), targetName);

  if (fs.existsSync(targetDir)) {
    const existing = fs.readdirSync(targetDir);
    if (existing.length > 0) {
      console.log(colors.yellow(`\nTarget directory "${targetName}" is not empty!`));
      const proceed = await selectOption({
        message: `Overwrite existing files in "${targetName}"?`,
        options: [
          { value: 'n', label: 'No' },
          { value: 'y', label: 'Yes' }
        ],
        defaultValue: 'n'
      });
      if (proceed !== 'y') {
        console.log(colors.red('Aborted.'));
        process.exit(1);
      }
    }
  }

  // 3. Language: TypeScript or JavaScript (optional, defaults to TypeScript)
  let language = options.language;
  if (!language) {
    language = await selectOption({
      message: 'Select language',
      options: [
        { value: 'ts', label: 'TypeScript' },
        { value: 'js', label: 'JavaScript' }
      ],
      defaultValue: 'ts'
    });
  }

  // 4. Backend: Node + Express (default), NestJS, Bun + Elysia, Laravel, Django, FastAPI, Gin
  const device = detectDevice();
  const bunInstalled = isToolInstalled('bun');
  let backend = options.backend;
  if (!backend) {
    backend = await selectOption({
      message: 'Select backend framework',
      options: [
        { value: 'node', label: 'Node.js + Express' },
        { value: 'nestjs', label: 'NestJS' },
        { value: 'bun', label: 'Bun + Elysia' },
        { value: 'laravel', label: 'Laravel 12' },
        { value: 'django', label: 'Django' },
        { value: 'fastapi', label: 'FastAPI' },
        { value: 'gin', label: 'Gin' }
      ],
      defaultValue: 'node'
    });
  }

  const isPythonBackend = backend === 'django' || backend === 'fastapi';
  const isGoBackend = backend === 'gin';
  const isNestJS = backend === 'nestjs';
  const backendLabels = {
    bun: 'Bun + Elysia',
    node: 'Node.js + Express',
    nestjs: 'NestJS',
    laravel: 'PHP + Laravel',
    django: 'Python + Django',
    fastapi: 'Python + FastAPI',
    gin: 'Go + Gin'
  };
  const backendLabel = backendLabels[backend] || backendLabels.node;
  const missingTools = getRequiredTools(backend).filter(tool => !isToolInstalled(tool));
  if (missingTools.length > 0) {
    console.log(colors.yellow(`\n⚠️  Warning: Missing backend requirement${missingTools.length > 1 ? 's' : ''}: ${missingTools.map(getToolLabel).join(', ')}.`));
    console.log(colors.yellow(`   Required for the ${backendLabel} backend on ${device.label}.`));
    for (const tool of missingTools) {
      console.log(colors.yellow(`   • ${getToolLabel(tool)}: ${getToolUrl(tool)}`));
    }
    console.log(colors.yellow(`   It will be installed automatically during dependency setup if you choose to install now.\n`));
  }

  // 5. Package Manager selection
  const invokedPm = detectInvokedPackageManager();
  let defaultPm = 'npm';
  if (options.pm) {
    defaultPm = options.pm.toLowerCase();
  } else if (invokedPm && hasCommand(invokedPm)) {
    defaultPm = invokedPm;
  } else if (backend === 'bun' && bunInstalled) {
    defaultPm = 'bun';
  } else if (hasCommand('pnpm')) {
    defaultPm = 'pnpm';
  } else if (hasCommand('yarn')) {
    defaultPm = 'yarn';
  } else if (hasCommand('bun')) {
    defaultPm = 'bun';
  } else {
    defaultPm = 'npm';
  }

  let pm = options.pm ? options.pm.toLowerCase() : '';
  if (!pm) {
    pm = await selectOption({
      message: 'Select package manager',
      options: [
        { value: 'npm', label: 'npm' },
        { value: 'pnpm', label: 'pnpm' },
        { value: 'yarn', label: 'yarn' },
        { value: 'bun', label: 'bun' }
      ],
      defaultValue: defaultPm
    });
  }

  if (!['npm', 'pnpm', 'yarn', 'bun'].includes(pm)) {
    console.log(colors.yellow(`Unknown package manager "${pm}". Defaulting to npm.`));
    pm = 'npm';
  }

  if (!hasCommand(pm)) {
    console.log(colors.yellow(`\n⚠️  Warning: "${pm}" is not detected in your PATH. Please ensure it is installed.`));
  }

  const isLaravel = backend === 'laravel';
  const isOverlayBackend = isLaravel || isPythonBackend || isGoBackend || isNestJS;
  const frontendLabel = frontend === 'vue' ? 'Vue 3' : frontend === 'svelte' ? 'Svelte 5' : 'React 19';
  const frontendPrefix = frontend === 'react' ? '' : `${frontend}-`;
  const templateKey = `${frontendPrefix}${language}-${isOverlayBackend ? 'node' : backend}`;
  const templateDir = path.join(__dirname, 'templates', templateKey);

  if (!fs.existsSync(templateDir)) {
    console.error(colors.red(`Error: Template "${templateKey}" not found!`));
    process.exit(1);
  }

  console.log(`\n${colors.bold('Scaffolding nub-stack project...')}`);
  console.log(`  ${colors.gray('• Destination:')}     ${colors.cyan(targetDir)}`);
  console.log(`  ${colors.gray('• Flavor:')}          ${colors.green(language === 'ts' ? 'TypeScript' : 'JavaScript')}`);
  console.log(`  ${colors.gray('• Frontend:')}        ${colors.cyan(frontendLabel)}`);
  console.log(`  ${colors.gray('• Backend:')}         ${colors.magenta(backendLabel)}`);
  console.log(`  ${colors.gray('• Package Manager:')} ${colors.yellow(pm)}`);
  console.log(`  ${colors.gray('• Device:')}          ${colors.blue(device.label)}`);
  console.log(`  ${colors.gray('• Dev Flow:')}        ${colors.blue('Frontend proxies /api -> Backend (port 3000)')}`);
  console.log(`  ${colors.gray('• Prod Flow:')}       ${colors.blue('Backend serves frontend build + handles /api')}\n`);

  const scriptRun = `${pm} run`;
  const backendRun = backend === 'bun' ? 'bun run' : `${pm} run`;
  const backendInstall = backend === 'bun' && bunInstalled ? 'bun install' : `${pm} install`;

  const replacements = {
    '{{PROJECT_NAME}}': path.basename(targetDir),
    '{{LANGUAGE}}': language,
    '{{FRONTEND}}': frontendLabel,
    '{{BACKEND}}': backend,
    '{{PM}}': pm,
    '{{RUN}}': scriptRun,
    '{{BACKEND_RUN}}': backendRun,
    '{{BACKEND_INSTALL}}': backendInstall
  };

  copyDir(templateDir, targetDir, replacements);

  if (isOverlayBackend) {
    applyBackendOverlay(
      targetDir,
      path.join(__dirname, 'templates', `_${backend}`),
      replacements,
      { language, scriptRun, backend }
    );
  }

  // Package-manager-specific configuration
  if (pm === 'pnpm' && !isOverlayBackend) {
    // Generate pnpm-workspace.yaml so root and backend are treated as workspaces
    const pnpmWorkspacePath = path.join(targetDir, 'pnpm-workspace.yaml');
    if (!fs.existsSync(pnpmWorkspacePath)) {
      fs.writeFileSync(pnpmWorkspacePath, "packages:\n  - 'backend'\n", 'utf-8');
    }
  } else if (pm === 'yarn') {
    // Yarn Berry (v2+) requires yarn.lock to identify project boundary
    // and nodeLinker: node-modules so standard node_modules are created
    const yarnrcPath = path.join(targetDir, '.yarnrc.yml');
    if (!fs.existsSync(yarnrcPath)) {
      fs.writeFileSync(yarnrcPath, 'nodeLinker: node-modules\n', 'utf-8');
    }
    const rootLockPath = path.join(targetDir, 'yarn.lock');
    if (!fs.existsSync(rootLockPath)) {
      fs.writeFileSync(rootLockPath, '# yarn lockfile v1\n', 'utf-8');
    }
    const backendDir = path.join(targetDir, 'backend');
    if (!isOverlayBackend && fs.existsSync(backendDir)) {
      const backendLockPath = path.join(backendDir, 'yarn.lock');
      if (!fs.existsSync(backendLockPath)) {
        fs.writeFileSync(backendLockPath, '# yarn lockfile v1\n', 'utf-8');
      }
    }
  }

  // Installation prompt if not provided
  let shouldInstall = options.install;
  if (shouldInstall === null) {
    const installChoice = await selectOption({
      message: `Install dependencies now using ${pm}?`,
      options: [
        { value: 'y', label: 'Yes' },
        { value: 'n', label: 'No' }
      ],
      defaultValue: 'y'
    });
    shouldInstall = installChoice === 'y';
  }

  let backendSetupDone = !isOverlayBackend;

  if (shouldInstall) {
    // Detect the device, then install any missing backend runtimes/frameworks
    // through the platform-appropriate package manager or official installer.
    const stillMissing = getRequiredTools(backend).filter(tool => !isToolInstalled(tool));
    if (stillMissing.length > 0) {
      console.log(`\n${colors.bold('Setting up missing backend frameworks...')}`);
      console.log(`  ${colors.gray('• Device:')} ${colors.cyan(device.label)}`);
      console.log(`  ${colors.gray('• Missing:')} ${colors.yellow(stillMissing.map(getToolLabel).join(', '))}`);
      ensureBackendTools(stillMissing, device);
    }

    console.log(`\n${colors.bold('Installing dependencies with ' + pm + '...')}`);
    try {
      console.log(colors.gray(`$ cd ${targetName} && ${pm} install`));
      execSync(`${pm} install`, { cwd: targetDir, stdio: 'inherit' });

      const backendDir = path.join(targetDir, 'backend');

      if (isLaravel) {
        if (hasCommand('composer') && hasCommand('php')) {
          console.log(colors.gray(`$ cd ${targetName}/backend && composer install`));
          execSync('composer install --no-interaction', { cwd: backendDir, stdio: 'inherit' });
          console.log(colors.gray(`$ cd ${targetName}/backend && composer setup`));
          execSync('composer setup --no-interaction', { cwd: backendDir, stdio: 'inherit' });
          backendSetupDone = true;
        } else {
          console.log(colors.yellow('\nSkipping Laravel backend setup: PHP and/or Composer was not found.'));
        }
      } else if (isPythonBackend) {
        const pythonCmd = hasCommand('python3') ? 'python3' : (hasCommand('python') ? 'python' : null);
        if (pythonCmd) {
          console.log(colors.gray(`$ cd ${targetName}/backend && ${pythonCmd} -m venv .venv`));
          execSync(`${pythonCmd} -m venv .venv`, { cwd: backendDir, stdio: 'inherit' });

          const venvPython = process.platform === 'win32'
            ? path.join('.venv', 'Scripts', 'python.exe')
            : path.join('.venv', 'bin', 'python');
          console.log(colors.gray(`$ cd ${targetName}/backend && "${venvPython}" -m pip install -r requirements.txt`));
          execSync(`"${venvPython}" -m pip install -r requirements.txt`, { cwd: backendDir, stdio: 'inherit' });
          backendSetupDone = true;
        } else {
          console.log(colors.yellow(`\nSkipping ${backend === 'django' ? 'Django' : 'FastAPI'} backend setup: Python was not found.`));
        }
      } else if (isGoBackend) {
        if (isToolInstalled('go')) {
          console.log(colors.gray(`$ cd ${targetName}/backend && go mod tidy`));
          execSync('go mod tidy', { cwd: backendDir, stdio: 'inherit' });
          backendSetupDone = true;
        } else {
          console.log(colors.yellow('\nSkipping Gin backend setup: Go was not found.'));
        }
      } else {
        const backendModules = path.join(backendDir, 'node_modules');
        // If backend node_modules is not populated (e.g. if workspaces didn't link backend or backend uses bun)
        if (fs.existsSync(backendDir) && !fs.existsSync(backendModules)) {
          const bInstallCmd = (backend === 'bun' && isToolInstalled('bun')) ? 'bun install' : `${pm} install`;
          console.log(colors.gray(`$ cd ${targetName}/backend && ${bInstallCmd}`));
          execSync(bInstallCmd, { cwd: backendDir, stdio: 'inherit' });
        }
        if (isNestJS) backendSetupDone = true;
      }
      console.log(colors.green('\nDependencies installed successfully!'));
    } catch (err) {
      console.log(colors.yellow('\nAutomatic installation encountered an issue. You can run install manually.'));
    }
  }

  const displayRun = pm === 'npm' ? 'npm run' : `${pm} run`;
  const displayStart = pm === 'npm' ? 'npm start' : `${pm} start`;

  // Print Next Steps
  console.log(`
${colors.green(colors.bold('Success! Created ' + path.basename(targetDir) + ' at ' + targetDir))}

${colors.bold('Inside that directory, you can run:')}

  ${colors.cyan(`cd ${targetName}`)}
  ${!shouldInstall ? colors.cyan(`${pm} install`) : ''}
  ${isLaravel && !backendSetupDone ? colors.cyan('cd backend && composer install && composer setup && cd ..') : ''}
  ${isPythonBackend && !backendSetupDone ? colors.cyan('cd backend && python3 -m venv .venv && .venv/bin/python -m pip install -r requirements.txt && cd ..') : ''}
  ${isGoBackend && !backendSetupDone ? colors.cyan('cd backend && go mod tidy && cd ..') : ''}
  ${isNestJS && !backendSetupDone ? colors.cyan(`cd backend && ${pm} install && cd ..`) : ''}

  ${colors.bold('• Development Mode (Runs Frontend + Proxies /api to Backend):')}
     ${colors.cyan(`${displayRun} dev:full`)}
     ${colors.gray('→ Frontend: http://localhost:5173')}
     ${colors.gray('→ Backend API: http://localhost:3000/api')}

  ${colors.bold('• Production Build (Builds Frontend into Backend Static Host):')}
     ${colors.cyan(`${displayRun} build`)}

  ${colors.bold('• Production Server (Runs Backend serving both Frontend & /api):')}
     ${colors.cyan(`${displayStart}`)}
     ${colors.gray('→ Unified app: http://localhost:3000')}

${colors.magenta(colors.bold('Happy building with nub-stack!'))}
`);
}

main().catch(err => {
  console.error(colors.red('\nUnexpected error:'), err);
  process.exit(1);
});
