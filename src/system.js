import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { colors } from './colors.js';

const TOOL_INFO = {
  bun: { label: 'Bun', url: 'https://bun.sh' },
  php: { label: 'PHP', url: 'https://www.php.net/downloads' },
  composer: { label: 'Composer', url: 'https://getcomposer.org/download/' },
  python: { label: 'Python', url: 'https://www.python.org/downloads/' },
  go: { label: 'Go', url: 'https://go.dev/dl/' }
};

export function hasCommand(cmd, versionFlag = '--version') {
  try {
    execSync(`${cmd} ${versionFlag}`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export function refreshPath() {
  const home = os.homedir();
  const extras = [
    path.join(home, '.bun', 'bin'),
    path.join(home, '.local', 'bin'),
    path.join(home, '.local', 'go', 'bin'),
    '/usr/local/go/bin',
    path.join(home, '.composer', 'vendor', 'bin')
  ];

  if (process.platform === 'darwin') {
    extras.push('/opt/homebrew/bin', '/usr/local/bin');
  } else if (process.platform === 'linux') {
    extras.push('/usr/local/bin', '/usr/bin');
  } else if (process.platform === 'win32') {
    extras.push(
      path.join(home, 'AppData', 'Roaming', 'Composer', 'vendor', 'bin'),
      path.join(home, 'go', 'bin')
    );
    const programFiles = process.env.ProgramFiles || process.env.PROGRAMFILES;
    if (programFiles) {
      extras.push(path.join(programFiles, 'Go', 'bin'));
    }
    const pythonRoot = path.join(home, 'AppData', 'Local', 'Programs', 'Python');
    if (fs.existsSync(pythonRoot)) {
      for (const entry of fs.readdirSync(pythonRoot, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          extras.push(path.join(pythonRoot, entry.name));
          extras.push(path.join(pythonRoot, entry.name, 'Scripts'));
        }
      }
    }
  }

  const existing = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  const seen = new Set(existing);
  const additions = [];
  for (const dir of extras) {
    if (!fs.existsSync(dir) || seen.has(dir)) continue;
    seen.add(dir);
    additions.push(dir);
  }

  if (additions.length > 0) {
    process.env.PATH = [...additions, ...existing].join(path.delimiter);
  }
}

export function detectDevice() {
  const platform = process.platform;
  const arch = process.arch;
  let isWsl = false;

  if (platform === 'linux') {
    try {
      isWsl = /microsoft|wsl/i.test(fs.readFileSync('/proc/version', 'utf-8'));
    } catch {
      isWsl = false;
    }
  }

  const osName = platform === 'darwin'
    ? 'macOS'
    : platform === 'win32'
      ? 'Windows'
      : platform === 'linux'
        ? 'Linux'
        : platform;
  const archName = arch === 'x64' ? 'x64' : arch === 'arm64' ? 'arm64' : arch;

  return {
    platform,
    arch,
    isWsl,
    osName,
    archName,
    label: `${osName} (${archName})${isWsl ? ' on WSL' : ''}`
  };
}

export function getRequiredTools(backend) {
  switch (backend) {
    case 'bun':
      return ['bun'];
    case 'laravel':
      return ['php', 'composer'];
    case 'django':
    case 'fastapi':
      return ['python'];
    case 'gin':
      return ['go'];
    default:
      return [];
  }
}

export function getToolLabel(tool) {
  return TOOL_INFO[tool]?.label || tool;
}

export function getToolUrl(tool) {
  return TOOL_INFO[tool]?.url;
}

export function isToolInstalled(tool) {
  if (tool === 'python') return hasCommand('python3') || hasCommand('python');
  if (tool === 'go') return hasCommand('go', 'version');
  return hasCommand(tool);
}

function runCommand(command) {
  console.log(colors.gray(`$ ${command}`));
  execSync(command, { stdio: 'inherit' });
}

function getLinuxPackageManager() {
  for (const pm of ['apt-get', 'dnf', 'yum', 'pacman', 'apk']) {
    if (hasCommand(pm)) return pm;
  }
  return null;
}

function getWindowsPackageManager() {
  for (const pm of ['winget', 'choco', 'scoop']) {
    if (hasCommand(pm)) return pm;
  }
  return null;
}

function getElevatedPrefix() {
  if (process.platform === 'win32') return '';
  if (typeof process.getuid === 'function' && process.getuid() === 0) return '';
  if (hasCommand('sudo')) return 'sudo ';
  return null;
}

function failure(message) {
  return { ok: false, message };
}

function installBun(device) {
  if (device.platform === 'win32') {
    runCommand('powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "irm bun.sh/install.ps1 | iex"');
    return { ok: true };
  }

  if (!hasCommand('curl')) {
    return failure('curl is required to install Bun. Install curl and try again.');
  }

  runCommand('curl -fsSL https://bun.sh/install | bash');
  return { ok: true };
}

function installPhp(device) {
  if (device.platform === 'darwin') {
    if (!hasCommand('brew')) {
      return failure('Homebrew is required to auto-install PHP on macOS. Install PHP 8.2+ from https://www.php.net/downloads.');
    }
    runCommand('brew install php');
    return { ok: true };
  }

  if (device.platform === 'linux') {
    const pm = getLinuxPackageManager();
    if (!pm) {
      return failure('No supported Linux package manager found (apt-get, dnf, yum, pacman, or apk).');
    }
    const prefix = getElevatedPrefix();
    if (prefix === null) {
      return failure('sudo or root access is required to install PHP with the system package manager.');
    }

    if (pm === 'apt-get') {
      runCommand(`${prefix}env DEBIAN_FRONTEND=noninteractive apt-get update`);
      runCommand(`${prefix}env DEBIAN_FRONTEND=noninteractive apt-get install -y php-cli php-mbstring php-xml php-curl php-zip php-sqlite3`);
    } else if (pm === 'dnf' || pm === 'yum') {
      runCommand(`${prefix}${pm} install -y php-cli php-mbstring php-xml php-curl php-zip php-sqlite3`);
    } else if (pm === 'pacman') {
      runCommand(`${prefix}pacman -Sy --noconfirm php`);
    } else if (pm === 'apk') {
      runCommand(`${prefix}apk add --no-cache php php-cli php-mbstring php-xml php-curl php-zip php-sqlite3 php-pdo_sqlite`);
    }
    return { ok: true };
  }

  if (device.platform === 'win32') {
    const pm = getWindowsPackageManager();
    if (!pm) {
      return failure('No supported Windows package manager found (winget, choco, or scoop).');
    }
    if (pm === 'winget') {
      runCommand('winget install --id PHP.PHP --exact --accept-source-agreements --accept-package-agreements');
    } else if (pm === 'choco') {
      runCommand('choco install php -y');
    } else if (pm === 'scoop') {
      runCommand('scoop install php');
    }
    return { ok: true };
  }

  return failure('Unsupported platform for automatic PHP installation.');
}

function installComposer(device) {
  if (device.platform === 'darwin' && hasCommand('brew')) {
    runCommand('brew install composer');
    return { ok: true };
  }

  if (device.platform === 'win32') {
    const pm = getWindowsPackageManager();
    if (!pm) {
      return failure('No supported Windows package manager found (winget, choco, or scoop).');
    }
    if (pm === 'winget') {
      runCommand('winget install --id Composer.Composer --exact --accept-source-agreements --accept-package-agreements');
    } else if (pm === 'choco') {
      runCommand('choco install composer -y');
    } else if (pm === 'scoop') {
      runCommand('scoop install composer');
    }
    return { ok: true };
  }

  if (!hasCommand('php')) {
    return failure('PHP is required to install Composer. Install PHP 8.2+ first.');
  }
  if (!hasCommand('curl')) {
    return failure('curl is required to install Composer. Install curl and try again.');
  }

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nub-composer-'));
  const installerPath = path.join(tempDir, 'composer-setup.php');

  try {
    runCommand(`curl -fsSL https://getcomposer.org/installer -o "${installerPath}"`);

    let installed = false;
    const prefix = getElevatedPrefix();
    if (prefix !== null) {
      try {
        runCommand(`${prefix}php "${installerPath}" --install-dir=/usr/local/bin --filename=composer`);
        installed = true;
      } catch {
        installed = false;
      }
    }

    if (!installed) {
      const userBin = path.join(os.homedir(), '.local', 'bin');
      fs.mkdirSync(userBin, { recursive: true });
      runCommand(`php "${installerPath}" --install-dir="${userBin}" --filename=composer`);
    }

    return { ok: true };
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

function installPython(device) {
  if (device.platform === 'darwin') {
    if (!hasCommand('brew')) {
      return failure('Homebrew is required to auto-install Python on macOS. Install Python 3.10+ from https://www.python.org/downloads/.');
    }
    runCommand('brew install python');
    return { ok: true };
  }

  if (device.platform === 'linux') {
    const pm = getLinuxPackageManager();
    if (!pm) {
      return failure('No supported Linux package manager found (apt-get, dnf, yum, pacman, or apk).');
    }
    const prefix = getElevatedPrefix();
    if (prefix === null) {
      return failure('sudo or root access is required to install Python with the system package manager.');
    }

    if (pm === 'apt-get') {
      runCommand(`${prefix}env DEBIAN_FRONTEND=noninteractive apt-get update`);
      runCommand(`${prefix}env DEBIAN_FRONTEND=noninteractive apt-get install -y python3 python3-venv python3-pip`);
    } else if (pm === 'dnf' || pm === 'yum') {
      runCommand(`${prefix}${pm} install -y python3 python3-pip`);
    } else if (pm === 'pacman') {
      runCommand(`${prefix}pacman -Sy --noconfirm python python-pip`);
    } else if (pm === 'apk') {
      runCommand(`${prefix}apk add --no-cache python3 py3-pip`);
    }
    return { ok: true };
  }

  if (device.platform === 'win32') {
    const pm = getWindowsPackageManager();
    if (!pm) {
      return failure('No supported Windows package manager found (winget, choco, or scoop).');
    }
    if (pm === 'winget') {
      runCommand('winget install --id Python.Python.3.12 --exact --accept-source-agreements --accept-package-agreements');
    } else if (pm === 'choco') {
      runCommand('choco install python -y');
    } else if (pm === 'scoop') {
      runCommand('scoop install python');
    }
    return { ok: true };
  }

  return failure('Unsupported platform for automatic Python installation.');
}

function installGoTarball(device) {
  const archMap = { x64: 'amd64', arm64: 'arm64' };
  const goArch = archMap[device.arch];
  if (!goArch) {
    return failure(`Unsupported CPU architecture "${device.arch}" for automatic Go installation.`);
  }
  if (!hasCommand('curl')) {
    return failure('curl is required to download Go. Install curl and try again.');
  }

  let version;
  try {
    const raw = execSync("curl -fsSL 'https://go.dev/VERSION?m=text'", {
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe']
    }).trim();
    version = raw.split(/\r?\n/)[0].trim();
  } catch {
    return failure('Could not determine the latest Go version from go.dev.');
  }

  if (!/^go\d+(?:\.\d+)+$/.test(version)) {
    return failure(`Unexpected Go version returned by go.dev: ${version}`);
  }

  const tarballUrl = `https://go.dev/dl/${version}.${device.platform}-${goArch}.tar.gz`;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nub-go-'));
  const tarballPath = path.join(tempDir, 'go.tar.gz');

  try {
    runCommand(`curl -fsSL "${tarballUrl}" -o "${tarballPath}"`);

    let installed = false;
    const prefix = getElevatedPrefix();
    if (prefix !== null) {
      try {
        runCommand(`${prefix}rm -rf /usr/local/go`);
        runCommand(`${prefix}tar -C /usr/local -xzf "${tarballPath}"`);
        installed = true;
      } catch {
        installed = false;
      }
    }

    if (!installed) {
      const installRoot = path.join(os.homedir(), '.local');
      fs.mkdirSync(installRoot, { recursive: true });
      fs.rmSync(path.join(installRoot, 'go'), { recursive: true, force: true });
      runCommand(`tar -C "${installRoot}" -xzf "${tarballPath}"`);
    }

    return { ok: true };
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

function installGo(device) {
  if (device.platform === 'win32') {
    const pm = getWindowsPackageManager();
    if (!pm) {
      return failure('No supported Windows package manager found (winget, choco, or scoop).');
    }
    if (pm === 'winget') {
      runCommand('winget install --id GoLang.Go --exact --accept-source-agreements --accept-package-agreements');
    } else if (pm === 'choco') {
      runCommand('choco install golang -y');
    } else if (pm === 'scoop') {
      runCommand('scoop install go');
    }
    return { ok: true };
  }

  if (device.platform === 'darwin' && hasCommand('brew')) {
    runCommand('brew install go');
    return { ok: true };
  }

  if (device.platform === 'darwin' || device.platform === 'linux') {
    return installGoTarball(device);
  }

  return failure('Unsupported platform for automatic Go installation.');
}

const INSTALLERS = {
  bun: installBun,
  php: installPhp,
  composer: installComposer,
  python: installPython,
  go: installGo
};

export function ensureBackendTools(tools, device) {
  const results = [];
  refreshPath();

  for (const tool of tools) {
    const label = getToolLabel(tool);
    console.log(`\n${colors.cyan(colors.bold(`Installing ${label}...`))}`);

    let result;
    try {
      result = INSTALLERS[tool](device);
    } catch (err) {
      result = { ok: false, message: err.message };
    }

    refreshPath();
    const available = isToolInstalled(tool);

    if (result.ok && available) {
      console.log(colors.green(`✓ ${label} installed successfully.`));
      results.push({ tool, ok: true });
    } else if (result.ok && !available) {
      const message = `${label} was installed, but is not available on PATH yet. Restart your terminal or check its installation directory.`;
      console.log(colors.yellow(`⚠ ${message}`));
      results.push({ tool, ok: false, message });
    } else {
      const message = result.message || `Could not install ${label}.`;
      console.log(colors.yellow(`⚠ ${message}`));
      results.push({ tool, ok: false, message });
    }
  }

  refreshPath();
  return results;
}
