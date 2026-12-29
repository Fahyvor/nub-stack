import fs from 'node:fs';
import readline from 'node:readline';
import { colors } from './colors.js';

export const BACK = Symbol('back');

let pipedLines = null;
let pipedIndex = 0;

function readPipedLine() {
  if (pipedLines === null) {
    try {
      pipedLines = fs.readFileSync(0, 'utf8').replace(/\r\n/g, '\n').split('\n');
    } catch {
      pipedLines = [];
    }
  }
  if (pipedIndex < pipedLines.length) {
    return pipedLines[pipedIndex++];
  }
  return '';
}

function isBackInput(answer) {
  return ['back', 'b', 'left', '..', '<'].includes(String(answer || '').trim().toLowerCase());
}

function promptWithBack(promptText, defaultVal) {
  return new Promise(resolve => {
    const stdin = process.stdin;
    let value = '';
    let settled = false;
    process.stdout.write(`${promptText}${colors.dim(' [←/Esc to go back]')}`);

    const cleanup = () => {
      stdin.removeListener('keypress', onKeypress);
      if (typeof stdin.setRawMode === 'function') stdin.setRawMode(false);
      stdin.pause();
    };

    const finish = result => {
      if (settled) return;
      settled = true;
      cleanup();
      process.stdout.write('\n');
      resolve(result);
    };

    const onKeypress = (str, key = {}) => {
      if (key.ctrl && key.name === 'c') {
        cleanup();
        process.stdout.write('\n');
        process.exit(130);
      }
      if (key.name === 'left' || key.name === 'escape') {
        finish(BACK);
      } else if (key.name === 'return' || key.name === 'enter') {
        finish(value.trim() || defaultVal);
      } else if (key.name === 'backspace') {
        if (value.length > 0) {
          value = value.slice(0, -1);
          process.stdout.write('\b \b');
        }
      } else if (str && !key.ctrl && !key.meta && str >= ' ') {
        value += str;
        process.stdout.write(str);
      }
    };

    readline.emitKeypressEvents(stdin);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('keypress', onKeypress);
  });
}

export function prompt(question, defaultVal = '', { allowBack = false } = {}) {
  const promptText = defaultVal
    ? `${question} ${colors.gray(`(${defaultVal})`)}: `
    : `${question}: `;

  if (!process.stdin.isTTY) {
    const answer = readPipedLine();
    process.stdout.write(`${promptText}${answer}\n`);
    if (allowBack && isBackInput(answer)) {
      return Promise.resolve(BACK);
    }
    return Promise.resolve((answer || '').trim() || defaultVal);
  }

  if (allowBack) {
    return promptWithBack(promptText, defaultVal);
  }

  return new Promise(resolve => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    let settled = false;

    const finish = answer => {
      if (settled) return;
      settled = true;
      rl.close();
      resolve((answer || '').trim() || defaultVal);
    };

    rl.once('close', () => finish(''));
    rl.question(promptText, answer => finish(answer));
  });
}

export function promptHidden(question) {
  const promptText = `${question}: `;

  if (!process.stdin.isTTY) {
    const answer = readPipedLine();
    process.stdout.write(`${promptText}\n`);
    return Promise.resolve((answer || '').trim());
  }

  return new Promise(resolve => {
    const stdin = process.stdin;
    let value = '';
    let settled = false;
    process.stdout.write(promptText);

    const cleanup = () => {
      stdin.removeListener('keypress', onKeypress);
      if (typeof stdin.setRawMode === 'function') stdin.setRawMode(false);
      stdin.pause();
    };

    const finish = () => {
      if (settled) return;
      settled = true;
      cleanup();
      process.stdout.write('\n');
      resolve(value.trim());
    };

    const onKeypress = (str, key = {}) => {
      if (key.ctrl && key.name === 'c') {
        cleanup();
        process.stdout.write('\n');
        process.exit(130);
      }
      if (key.name === 'return' || key.name === 'enter') {
        finish();
      } else if (key.name === 'backspace') {
        if (value.length > 0) {
          value = value.slice(0, -1);
          process.stdout.write('\b \b');
        }
      } else if (str && !key.ctrl && !key.meta && str >= ' ') {
        value += str;
        process.stdout.write('*');
      }
    };

    readline.emitKeypressEvents(stdin);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('keypress', onKeypress);
  });
}

function isInteractiveTerminal() {
  return Boolean(
    process.stdin.isTTY &&
    process.stdout.isTTY &&
    typeof process.stdin.setRawMode === 'function'
  );
}

function findDefaultIndex(options, defaultValue) {
  const index = options.findIndex(option => option.value === defaultValue);
  return index === -1 ? 0 : index;
}

export function selectOption({ message, options, defaultValue, hint, allowBack = false }) {
  const defaultIndex = findDefaultIndex(options, defaultValue);

  if (!isInteractiveTerminal()) {
    return selectFallback({ message, options, defaultIndex, allowBack });
  }

  return new Promise(resolve => {
    let index = defaultIndex;
    const backIndex = options.length;
    const itemCount = options.length + (allowBack ? 1 : 0);
    const totalLines = itemCount + 1;

    const render = () => {
      const defaultHint = allowBack
        ? 'Use ↑/↓ to move, Enter to select, ←/Esc to go back'
        : 'Use ↑/↓ to move, Enter to select';
      const rows = [
        `${colors.bold('?')} ${colors.cyan(message)} ${colors.dim(hint || defaultHint)}`
      ];

      options.forEach((option, i) => {
        const selected = i === index;
        const bullet = selected ? colors.green('•') : colors.gray('•');
        const label = selected ? colors.bold(colors.cyan(option.label)) : option.label;
        const description = option.description ? ` ${colors.gray(option.description)}` : '';
        const tag = option.tag ? ` ${option.tag}` : '';
        rows.push(`  ${bullet} ${label}${description}${tag}`);
      });

      if (allowBack) {
        const selected = index === backIndex;
        const bullet = selected ? colors.green('•') : colors.gray('•');
        const label = selected ? colors.bold(colors.cyan('← Back')) : colors.dim('← Back');
        rows.push(`  ${bullet} ${label}`);
      }

      process.stdout.write(`${rows.join('\n')}\n`);
    };

    const clearMenu = () => {
      readline.moveCursor(process.stdout, 0, -totalLines);
      readline.clearScreenDown(process.stdout);
    };

    const cleanup = () => {
      process.stdin.removeListener('keypress', onKeypress);
      if (typeof process.stdin.setRawMode === 'function') {
        process.stdin.setRawMode(false);
      }
      process.stdin.pause();
    };

    const confirm = () => {
      cleanup();
      clearMenu();
      if (allowBack && index === backIndex) {
        process.stdout.write(`${colors.bold('?')} ${colors.cyan(message)} ${colors.dim('← Back')}\n`);
        resolve(BACK);
        return;
      }
      process.stdout.write(`${colors.bold('?')} ${colors.cyan(message)} ${colors.green(options[index].label)}\n`);
      resolve(options[index].value);
    };

    const onKeypress = (str, key = {}) => {
      if (key.ctrl && key.name === 'c') {
        cleanup();
        process.stdout.write('\n');
        process.exit(130);
      }

      if (allowBack && (key.name === 'left' || key.name === 'escape' || key.name === 'backspace')) {
        index = backIndex;
        confirm();
        return;
      }

      if (key.name === 'up' || key.name === 'k') {
        index = (index - 1 + itemCount) % itemCount;
        clearMenu();
        render();
      } else if (key.name === 'down' || key.name === 'j') {
        index = (index + 1) % itemCount;
        clearMenu();
        render();
      } else if (key.name === 'return' || key.name === 'enter') {
        confirm();
      } else if (/^[1-9]$/.test(str || '') && Number(str) <= options.length) {
        index = Number(str) - 1;
        clearMenu();
        render();
      }
    };

    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on('keypress', onKeypress);
    render();
  });
}

function selectFallback({ message, options, defaultIndex, allowBack = false }) {
  console.log(`\n${colors.bold('?')} ${colors.cyan(message)}`);
  options.forEach(option => {
    console.log(`  • ${option.label}`);
  });
  if (allowBack) {
    console.log('  • ← Back');
  }

  return prompt('  Choose', options[defaultIndex].value).then(answer => {
    const normalized = answer.toLowerCase();
    if (allowBack && isBackInput(normalized)) return BACK;

    const byValue = options.find(option => option.value.toLowerCase() === normalized);
    if (byValue) return byValue.value;

    const byLabel = options.find(option => option.label.toLowerCase() === normalized);
    if (byLabel) return byLabel.value;

    const byAlias = options.find(option =>
      (option.aliases || []).some(alias => alias.toLowerCase() === normalized)
    );
    if (byAlias) return byAlias.value;

    const byNumber = Number.parseInt(normalized, 10);
    if (Number.isInteger(byNumber) && byNumber >= 1 && byNumber <= options.length) {
      return options[byNumber - 1].value;
    }

    return options[defaultIndex].value;
  });
}
