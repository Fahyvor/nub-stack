import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  checkoutRequest,
  formatMoney,
  getMe,
  getPaymentConfig,
  getToken,
  isLoggedIn,
  loginRequest,
  logoutRequest,
  registerRequest,
  setToken,
  verifyPayment,
} from './api';
import type { PaymentConfig, Subscription, User } from './api';

interface RouteState {
  path: string;
  query: URLSearchParams;
}

function readRoute(): RouteState {
  return {
    path: window.location.pathname.replace(/\/+$/, '') || '/',
    query: new URLSearchParams(window.location.search),
  };
}

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function isActiveSubscription(subscription: Subscription): boolean {
  if (typeof subscription.active === 'boolean') {
    if (!subscription.active) return false;
  } else if (!['active', 'trialing', 'paid'].includes((subscription.status || '').toLowerCase())) {
    return false;
  }
  if (subscription.currentPeriodEnd) {
    const end = new Date(subscription.currentPeriodEnd);
    if (!Number.isNaN(end.getTime()) && end.getTime() <= Date.now()) return false;
  }
  return true;
}

interface NavbarProps {
  path: string;
  user: User | null;
  navigate: (to: string) => void;
  onLogout: () => void;
}

function Navbar({ path, user, navigate, onLogout }: NavbarProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex items-center gap-2 text-left text-base font-bold tracking-tight text-white"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-400 text-sm font-black text-slate-950">
            N
          </span>
          <span>{{PROJECT_NAME}}</span>
        </button>
        <nav className="flex items-center gap-2 text-sm sm:gap-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className={`rounded-lg px-3 py-2 transition ${path === '/' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => navigate('/pricing')}
            className={`rounded-lg px-3 py-2 transition ${path === '/pricing' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            Pricing
          </button>
          {user ? (
            <>
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className={`rounded-lg px-3 py-2 transition ${path === '/dashboard' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="rounded-lg border border-slate-700 px-3 py-2 text-slate-300 transition hover:border-slate-500 hover:text-white"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="rounded-lg px-3 py-2 text-slate-300 transition hover:text-white"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="rounded-lg bg-indigo-500 px-4 py-2 font-semibold text-white transition hover:bg-indigo-400"
              >
                Get started
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

const features = [
  {
    title: 'JWT authentication',
    body: 'Register, log in and keep users signed in with signed tokens and securely hashed passwords.',
  },
  {
    title: 'Monthly subscriptions',
    body: 'Checkout, verification and webhook flows activate and renew the Pro plan for 30 days.',
  },
  {
    title: 'Tailwind CSS v4',
    body: 'Responsive marketing pages and an app dashboard are already styled with utility classes.',
  },
  {
    title: 'Dual-mode deploy',
    body: 'Vite proxies /api in development; the backend serves the built site and API from one server.',
  },
];

interface PlanCardProps {
  config: PaymentConfig | null;
  user: User | null;
  upgrading: boolean;
  onUpgrade: () => void;
  navigate: (to: string) => void;
}

function PlanCard({ config, user, upgrading, onUpgrade, navigate }: PlanCardProps) {
  const plan = config?.plan || { id: 'pro', name: 'Pro', amount: 19, currency: 'USD', interval: 'month' };
  const providerLabel = config?.providerLabel || '{{PAYMENT_PROVIDER_LABEL}}';
  return (
    <div className="relative w-full max-w-md rounded-3xl border border-indigo-500/40 bg-slate-900/80 p-8 shadow-2xl shadow-indigo-950/40">
      <div className="absolute -top-3 right-6 rounded-full bg-indigo-500 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
        Most popular
      </div>
      <p className="text-sm font-semibold uppercase tracking-widest text-indigo-300">{plan.name}</p>
      <div className="mt-3 flex items-end gap-2">
        <span className="text-5xl font-black tracking-tight text-white">
          {formatMoney(plan.amount, plan.currency)}
        </span>
        <span className="pb-2 text-sm text-slate-400">/{plan.interval}</span>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-slate-400">
        Everything you need to launch a polished paid product. Billed monthly and secured by {providerLabel}.
      </p>
      <ul className="mt-6 space-y-3 text-sm text-slate-300">
        {['Unlimited projects', 'Priority email support', 'Subscription dashboard', 'Cancel anytime'].map((item) => (
          <li key={item} className="flex items-center gap-3">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/15 text-xs text-emerald-300">✓</span>
            {item}
          </li>
        ))}
      </ul>
      <button
        type="button"
        disabled={upgrading}
        onClick={() => {
          if (user) {
            onUpgrade();
          } else {
            navigate('/register');
          }
        }}
        className="mt-8 w-full rounded-xl bg-indigo-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {upgrading ? 'Opening checkout…' : user ? `Upgrade with ${providerLabel}` : 'Start with Pro'}
      </button>
      <p className="mt-4 text-center text-xs text-slate-500">
        {config?.mock
          ? 'Demo checkout mode is enabled on the server.'
          : `Payments are processed securely by ${providerLabel}.`}
      </p>
    </div>
  );
}

interface LandingProps {
  config: PaymentConfig | null;
  user: User | null;
  upgrading: boolean;
  navigate: (to: string) => void;
  onUpgrade: () => void;
}

function Landing({ config, user, upgrading, navigate, onUpgrade }: LandingProps) {
  return (
    <main>
      <section className="relative overflow-hidden px-4 py-20 sm:px-6 sm:py-28">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.22),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(34,211,238,0.12),transparent_40%)]" />
        <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-indigo-300">
              Launch faster
            </span>
            <h1 className="mt-5 text-4xl font-black leading-tight tracking-tight text-white sm:text-6xl">
              The full website starter for
              <span className="block bg-gradient-to-r from-indigo-300 via-sky-300 to-cyan-300 bg-clip-text text-transparent">
                {{PROJECT_NAME}}
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
              A complete marketing site, account system and monthly subscription flow — built with Tailwind CSS,
              JWT auth and {config?.providerLabel || '{{PAYMENT_PROVIDER_LABEL}}'} payments, ready to customize.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate(user ? '/dashboard' : '/register')}
                className="rounded-xl bg-indigo-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-950/50 transition hover:bg-indigo-400"
              >
                {user ? 'Go to dashboard' : 'Create your account'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/pricing')}
                className="rounded-xl border border-slate-700 bg-slate-900/60 px-6 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
              >
                View pricing
              </button>
            </div>
            <div className="mt-8 flex flex-wrap gap-5 text-xs text-slate-500">
              <span>✓ Email/password auth</span>
              <span>✓ Webhook verification</span>
              <span>✓ Self-hosted data</span>
            </div>
          </div>
          <PlanCard config={config} user={user} upgrading={upgrading} onUpgrade={onUpgrade} navigate={navigate} />
        </div>
      </section>

      <section className="border-y border-slate-800/70 bg-slate-900/30 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-300">Everything included</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              From landing page to paid account in one stack
            </h2>
            <p className="mt-4 text-slate-400">
              Replace the sample copy with your product story, connect your payment keys and start onboarding customers.
            </p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <div key={feature.title} className="rounded-2xl border border-slate-800 bg-slate-950/70 p-6 transition hover:border-indigo-500/50">
                <h3 className="text-base font-bold text-white">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{feature.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

interface AuthPageProps {
  mode: 'login' | 'register';
  navigate: (to: string) => void;
  onAuthenticated: (user: User, token: string) => void;
}

function AuthPage({ mode, navigate, onAuthenticated }: AuthPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isRegister = mode === 'register';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = isRegister
        ? await registerRequest(name, email, password)
        : await loginRequest(email, password);
      onAuthenticated(result.user, result.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-[calc(100vh-73px)] items-center justify-center px-4 py-14">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/70 p-8 shadow-2xl">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          {isRegister ? 'Create your account' : 'Welcome back'}
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          {isRegister
            ? 'Start with a free account and upgrade when you are ready.'
            : 'Sign in to manage your subscription and dashboard.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {isRegister && (
            <label className="block">
              <span className="text-sm font-medium text-slate-300">Name</span>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ada Lovelace"
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none transition focus:border-indigo-500"
              />
            </label>
          )}
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none transition focus:border-indigo-500"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Password</span>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none transition focus:border-indigo-500"
            />
          </label>

          {error && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-indigo-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          {isRegister ? 'Already have an account?' : 'New here?'}{' '}
          <button
            type="button"
            onClick={() => navigate(isRegister ? '/login' : '/register')}
            className="font-semibold text-indigo-300 hover:text-indigo-200"
          >
            {isRegister ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </div>
    </main>
  );
}

interface PricingPageProps {
  config: PaymentConfig | null;
  user: User | null;
  upgrading: boolean;
  onUpgrade: () => void;
  navigate: (to: string) => void;
}

function PricingPage({ config, user, upgrading, onUpgrade, navigate }: PricingPageProps) {
  return (
    <main className="px-4 py-16 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-indigo-300">Simple pricing</p>
          <h1 className="mt-3 text-4xl font-black tracking-tight text-white sm:text-5xl">Choose your plan</h1>
          <p className="mt-4 text-slate-400">
            One straightforward monthly subscription. Cancel anytime from your billing portal.
          </p>
        </div>
        <div className="mt-12 grid items-start justify-center gap-8 lg:grid-cols-2">
          <div className="rounded-3xl border border-slate-800 bg-slate-900/50 p-8">
            <p className="text-sm font-semibold uppercase tracking-widest text-slate-400">Starter</p>
            <p className="mt-3 text-5xl font-black text-white">Free</p>
            <p className="mt-4 text-sm text-slate-400">Create an account, explore the dashboard and try the product.</p>
            <ul className="mt-6 space-y-3 text-sm text-slate-300">
              <li>✓ Email/password JWT auth</li>
              <li>✓ Personal dashboard</li>
              <li>✓ One project</li>
            </ul>
            <button
              type="button"
              onClick={() => navigate(user ? '/dashboard' : '/register')}
              className="mt-8 w-full rounded-xl border border-slate-700 px-4 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
            >
              {user ? 'Open dashboard' : 'Create free account'}
            </button>
          </div>
          <PlanCard config={config} user={user} upgrading={upgrading} onUpgrade={onUpgrade} navigate={navigate} />
        </div>
      </div>
    </main>
  );
}

interface DashboardProps {
  user: User;
  subscription: Subscription;
  config: PaymentConfig | null;
  upgrading: boolean;
  actionError: string;
  navigate: (to: string) => void;
  onUpgrade: () => void;
}

function Dashboard({ user, subscription, config, upgrading, actionError, navigate, onUpgrade }: DashboardProps) {
  const active = isActiveSubscription(subscription);
  const providerLabel = config?.providerLabel || '{{PAYMENT_PROVIDER_LABEL}}';
  const planName = subscription.plan || config?.plan.name || 'Pro';

  return (
    <main className="px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-slate-400">Dashboard</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">
              Welcome back, {user.name || user.email}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => navigate('/pricing')}
            className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:border-slate-500 hover:text-white"
          >
            View plans
          </button>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 lg:col-span-2">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Subscription</p>
                <h2 className="mt-2 text-2xl font-bold text-white">{planName} plan</h2>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-amber-500/15 text-amber-300'
                }`}
              >
                {active ? 'Active' : subscription.status || 'Inactive'}
              </span>
            </div>

            <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
              <div className="rounded-2xl bg-slate-950/70 p-4">
                <dt className="text-slate-500">Status</dt>
                <dd className="mt-1 font-semibold text-white">{active ? 'Active' : 'Inactive'}</dd>
              </div>
              <div className="rounded-2xl bg-slate-950/70 p-4">
                <dt className="text-slate-500">Current period ends</dt>
                <dd className="mt-1 font-semibold text-white">{formatDate(subscription.currentPeriodEnd)}</dd>
              </div>
              <div className="rounded-2xl bg-slate-950/70 p-4">
                <dt className="text-slate-500">Provider</dt>
                <dd className="mt-1 font-semibold text-white">
                  {subscription.provider ? subscription.provider.charAt(0).toUpperCase() + subscription.provider.slice(1) : providerLabel}
                </dd>
              </div>
              <div className="rounded-2xl bg-slate-950/70 p-4">
                <dt className="text-slate-500">Reference</dt>
                <dd className="mt-1 truncate font-mono text-xs text-slate-300">{subscription.reference || '—'}</dd>
              </div>
            </dl>

            {actionError && (
              <p className="mt-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
                {actionError}
              </p>
            )}

            <button
              type="button"
              disabled={upgrading}
              onClick={onUpgrade}
              className="mt-6 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {upgrading
                ? 'Opening checkout…'
                : active
                  ? `Renew with ${providerLabel}`
                  : `Upgrade with ${providerLabel}`}
            </button>
          </div>

          <div className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-500">Account</p>
            <div className="mt-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-400 text-xl font-black text-slate-950">
              {(user.name || user.email || 'U').slice(0, 1).toUpperCase()}
            </div>
            <p className="mt-4 font-semibold text-white">{user.name || 'Member'}</p>
            <p className="text-sm text-slate-400">{user.email}</p>
            <p className="mt-4 text-xs text-slate-500">Member since {formatDate(user.createdAt)}</p>
            {config?.mock && (
              <p className="mt-5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
                Mock checkout is enabled. Upgrades complete instantly without a real charge.
              </p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

interface CheckoutSuccessProps {
  reference: string;
  navigate: (to: string) => void;
  onVerified: () => void;
}

function CheckoutSuccess({ reference, navigate, onVerified }: CheckoutSuccessProps) {
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [message, setMessage] = useState('Confirming your payment with the server…');

  useEffect(() => {
    let cancelled = false;
    if (!reference) {
      setStatus('error');
      setMessage('Missing payment reference. Return to the dashboard and try again.');
      return;
    }
    verifyPayment(reference)
      .then(() => {
        if (cancelled) return;
        setStatus('success');
        setMessage('Your Pro subscription is active. Enjoy the upgrade!');
        onVerified();
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setStatus('error');
        setMessage(err instanceof Error ? err.message : 'We could not verify this payment.');
      });
    return () => {
      cancelled = true;
    };
  }, [reference, onVerified]);

  return (
    <main className="flex min-h-[calc(100vh-73px)] items-center justify-center px-4 py-16">
      <div className="w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900/70 p-8 text-center shadow-2xl">
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-2xl ${
            status === 'success'
              ? 'bg-emerald-500/15 text-emerald-300'
              : status === 'error'
                ? 'bg-rose-500/15 text-rose-300'
                : 'bg-indigo-500/15 text-indigo-300'
          }`}
        >
          {status === 'success' ? '✓' : status === 'error' ? '!' : '…'}
        </div>
        <h1 className="mt-5 text-2xl font-bold text-white">
          {status === 'success' ? 'Payment confirmed' : status === 'error' ? 'Verification failed' : 'Verifying checkout'}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-400">{message}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="rounded-xl bg-indigo-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-400"
          >
            Go to dashboard
          </button>
          <button
            type="button"
            onClick={() => navigate('/pricing')}
            className="rounded-xl border border-slate-700 px-5 py-3 text-sm font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white"
          >
            Back to pricing
          </button>
        </div>
      </div>
    </main>
  );
}

function Footer() {
  return (
    <footer className="border-t border-slate-800/70 px-4 py-8 text-center text-xs text-slate-500 sm:px-6">
      © {new Date().getFullYear()} {{PROJECT_NAME}} · Built with nub-stack
    </footer>
  );
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(readRoute);
  const [user, setUser] = useState<User | null>(null);
  const [subscription, setSubscription] = useState<Subscription>({});
  const [config, setConfig] = useState<PaymentConfig | null>(null);
  const [authLoading, setAuthLoading] = useState(isLoggedIn());
  const [upgrading, setUpgrading] = useState(false);
  const [actionError, setActionError] = useState('');

  const navigate = (to: string) => {
    window.history.pushState({}, '', to);
    setRoute(readRoute());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const refreshMe = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setSubscription({});
      setAuthLoading(false);
      return;
    }
    setAuthLoading(true);
    try {
      const me = await getMe();
      setUser(me.user);
      setSubscription(me.subscription || {});
    } catch {
      setToken('');
      setUser(null);
      setSubscription({});
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
    getPaymentConfig()
      .then((result) => setConfig(result))
      .catch(() => undefined);
    const onPopState = () => setRoute(readRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [refreshMe]);

  useEffect(() => {
    if (!authLoading && route.path === '/dashboard' && !user) {
      navigate('/login');
    }
  }, [authLoading, route.path, user]);

  const handleAuthenticated = (nextUser: User, token: string) => {
    setToken(token);
    setUser(nextUser);
    setAuthLoading(false);
    navigate('/dashboard');
    refreshMe();
  };

  const handleLogout = async () => {
    try {
      await logoutRequest();
    } catch {
      // Stateless JWT logout is best-effort.
    }
    setToken('');
    setUser(null);
    setSubscription({});
    setActionError('');
    navigate('/');
  };

  const handleUpgrade = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    setUpgrading(true);
    setActionError('');
    try {
      const result = await checkoutRequest();
      if (result.mock || !result.url) {
        navigate(`/checkout/success?reference=${encodeURIComponent(result.reference)}&provider=${encodeURIComponent(result.provider)}`);
      } else {
        window.location.assign(result.url);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not start checkout.');
    } finally {
      setUpgrading(false);
    }
  };

  let page;
  if (route.path === '/') {
    page = (
      <Landing
        config={config}
        user={user}
        upgrading={upgrading}
        navigate={navigate}
        onUpgrade={handleUpgrade}
      />
    );
  } else if (route.path === '/pricing') {
    page = (
      <PricingPage
        config={config}
        user={user}
        upgrading={upgrading}
        onUpgrade={handleUpgrade}
        navigate={navigate}
      />
    );
  } else if (route.path === '/login' || route.path === '/register') {
    page = (
      <AuthPage
        mode={route.path === '/register' ? 'register' : 'login'}
        navigate={navigate}
        onAuthenticated={handleAuthenticated}
      />
    );
  } else if (route.path === '/dashboard') {
    page = authLoading ? (
      <main className="flex min-h-[60vh] items-center justify-center text-sm text-slate-400">Loading your dashboard…</main>
    ) : user ? (
      <Dashboard
        user={user}
        subscription={subscription}
        config={config}
        upgrading={upgrading}
        actionError={actionError}
        navigate={navigate}
        onUpgrade={handleUpgrade}
      />
    ) : (
      <main className="flex min-h-[60vh] items-center justify-center text-sm text-slate-400">Redirecting to sign in…</main>
    );
  } else if (route.path === '/checkout/success') {
    page = (
      <CheckoutSuccess
        reference={route.query.get('reference') || ''}
        navigate={navigate}
        onVerified={refreshMe}
      />
    );
  } else {
    page = (
      <main className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
        <p className="text-sm font-bold uppercase tracking-widest text-indigo-300">404</p>
        <h1 className="mt-3 text-3xl font-bold text-white">Page not found</h1>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-6 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-400"
        >
          Back home
        </button>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar path={route.path} user={user} navigate={navigate} onLogout={handleLogout} />
      {page}
      <Footer />
    </div>
  );
}
