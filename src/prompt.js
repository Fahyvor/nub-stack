import fs from 'node:fs';
import readline from 'node:readline';
import { colors } from './colors.js';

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

export function prompt(question, defaultVal = '') {
  const promptText = defaultVal
    ? `${question} ${colors.gray(`(${defaultVal})`)}: `
    : `${question}: `;

  if (!process.stdin.isTTY) {
    const answer = readPipedLine();
    process.stdout.write(`${promptText}${answer}\n`);
    return Promise.resolve((answer || '').trim() || defaultVal);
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

export function selectOption({ message, options, defaultValue, hint }) {
  const defaultIndex = findDefaultIndex(options, defaultValue);

  if (!isInteractiveTerminal()) {
    return selectFallback({ message, options, defaultValue, defaultIndex });
  }

  return new Promise(resolve => {
    let index = defaultIndex;
    const totalLines = options.length + 1;

    const render = () => {
      const rows = [
        `${colors.bold('?')} ${colors.cyan(message)} ${colors.dim(hint || 'Use ↑/↓ to move, Enter to select')}`
      ];

      options.forEach((option, i) => {
        const selected = i === index;
        const bullet = selected ? colors.green('•') : colors.gray('•');
        const label = selected ? colors.bold(colors.cyan(option.label)) : option.label;
        const description = option.description ? ` ${colors.gray(option.description)}` : '';
        const tag = option.tag ? ` ${option.tag}` : '';
        rows.push(`  ${bullet} ${label}${description}${tag}`);
      });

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
      process.stdout.write(`${colors.bold('?')} ${colors.cyan(message)} ${colors.green(options[index].label)}\n`);
      resolve(options[index].value);
    };

    const onKeypress = (str, key = {}) => {
      if (key.ctrl && key.name === 'c') {
        cleanup();
        process.stdout.write('\n');
        process.exit(130);
      }

      if (key.name === 'up' || key.name === 'k') {
        index = (index - 1 + options.length) % options.length;
        clearMenu();
        render();
      } else if (key.name === 'down' || key.name === 'j') {
        index = (index + 1) % options.length;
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

function selectFallback({ message, options, defaultIndex }) {
  console.log(`\n${colors.bold('?')} ${colors.cyan(message)}`);
  options.forEach(option => {
    console.log(`  • ${option.label}`);
  });

  return prompt('  Choose', options[defaultIndex].value).then(answer => {
    const normalized = answer.toLowerCase();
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
