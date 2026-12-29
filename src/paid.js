import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { copyDir } from './generator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const PAID_TEMPLATES = {
  'saas-website': {
    id: 'saas-website',
    label: 'SaaS Website',
    description: 'Full marketing site with JWT auth, dashboard, pricing and monthly payment checkout.',
    aliases: ['website', 'saas', 'paid', 'full'],
    requiresSubscription: true
  }
};

export const PAYMENT_PROVIDERS = {
  stripe: {
    id: 'stripe',
    label: 'Stripe',
    envKey: 'STRIPE_SECRET_KEY',
    docUrl: 'https://dashboard.stripe.com/apikeys'
  },
  paystack: {
    id: 'paystack',
    label: 'Paystack',
    envKey: 'PAYSTACK_SECRET_KEY',
    docUrl: 'https://dashboard.paystack.com/#/settings/developers'
  },
  flutterwave: {
    id: 'flutterwave',
    label: 'Flutterwave',
    envKey: 'FLUTTERWAVE_SECRET_KEY',
    docUrl: 'https://dashboard.flutterwave.com/settings/developers'
  }
};

export function resolveTemplateName(input) {
  const value = String(input || '').trim().toLowerCase();
  if (!value) return 'basic';
  if (['basic', 'starter', 'minimal', 'free'].includes(value)) return 'basic';
  if (PAID_TEMPLATES[value]) return value;
  for (const [id, meta] of Object.entries(PAID_TEMPLATES)) {
    if (meta.aliases.includes(value)) return id;
  }
  return null;
}

export function isPaidTemplate(template) {
  return Object.prototype.hasOwnProperty.call(PAID_TEMPLATES, template);
}

export function resolvePaymentProvider(input) {
  const value = String(input || 'stripe').trim().toLowerCase();
  if (PAYMENT_PROVIDERS[value]) return value;
  return null;
}

function applyReplacements(content, replacements) {
  let output = content;
  for (const [placeholder, value] of Object.entries(replacements)) {
    output = output.replaceAll(placeholder, value);
  }
  return output;
}

function ensureLinesInGitignore(targetDir, lines) {
  const gitignorePath = path.join(targetDir, '.gitignore');
  let content = fs.existsSync(gitignorePath) ? fs.readFileSync(gitignorePath, 'utf-8') : '';
  const existing = new Set(content.split(/\r?\n/).map(line => line.trim()));
  const missing = lines.filter(line => !existing.has(line));
  if (missing.length === 0) return;
  if (content.length > 0 && !content.endsWith('\n')) content += '\n';
  content += `${missing.join('\n')}\n`;
  fs.writeFileSync(gitignorePath, content, 'utf-8');
}

export function applyPaidTemplate({
  targetDir,
  template,
  frontend,
  language,
  backend,
  provider,
  replacements
}) {
  const meta = PAID_TEMPLATES[template];
  if (!meta) {
    throw new Error(`Unknown paid template: ${template}`);
  }

  const templateDir = path.join(__dirname, 'templates', '_paid', template);

  // 1. Overlay the full website frontend for the selected framework + language.
  const frontendDir = path.join(templateDir, 'frontend', frontend, language);
  if (!fs.existsSync(frontendDir)) {
    throw new Error(`Paid template "${template}" has no frontend variant for ${frontend} (${language}).`);
  }
  copyDir(frontendDir, targetDir, replacements);

  // 2. Overlay the auth/payments backend for the selected backend (+ language variant).
  const backendRoot = path.join(templateDir, 'backend', backend);
  let backendDir = backendRoot;
  const languageVariant = path.join(backendRoot, language);
  if (fs.existsSync(languageVariant) && fs.statSync(languageVariant).isDirectory()) {
    backendDir = languageVariant;
  }
  if (!fs.existsSync(backendDir)) {
    throw new Error(`Paid template "${template}" has no backend variant for ${backend}.`);
  }
  copyDir(backendDir, path.join(targetDir, 'backend'), replacements);

  // 3. Replace the project README with the paid template guide.
  const readmeTemplate = path.join(templateDir, 'README.md');
  if (fs.existsSync(readmeTemplate)) {
    const content = applyReplacements(fs.readFileSync(readmeTemplate, 'utf-8'), replacements);
    fs.writeFileSync(path.join(targetDir, 'README.md'), content, 'utf-8');
  }

  // 4. Keep generated user data and backend secrets out of git.
  ensureLinesInGitignore(targetDir, ['backend/data/', 'backend/.env', 'backend/.env.local']);

  return {
    template: meta,
    provider: PAYMENT_PROVIDERS[provider] || PAYMENT_PROVIDERS.stripe
  };
}
