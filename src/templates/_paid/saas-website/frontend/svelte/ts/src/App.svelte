<script lang="ts">
  import { onMount } from 'svelte';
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

  function normalizePath(value: string): string {
    return value.replace(/\/+$/, '') || '/';
  }

  function formatDate(value?: string | null): string {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? '—'
      : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function isActiveSubscription(sub: Subscription | null | undefined): boolean {
    if (!sub) return false;
    if (typeof sub.active === 'boolean') {
      if (!sub.active) return false;
    } else if (!['active', 'trialing', 'paid'].includes((sub.status || '').toLowerCase())) {
      return false;
    }
    if (sub.currentPeriodEnd) {
      const end = new Date(sub.currentPeriodEnd);
      if (!Number.isNaN(end.getTime()) && end.getTime() <= Date.now()) return false;
    }
    return true;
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

  const perks = ['Unlimited projects', 'Priority email support', 'Subscription dashboard', 'Cancel anytime'];

  let path = $state(normalizePath(window.location.pathname));
  let query = $state(new URLSearchParams(window.location.search));
  let user: User | null = $state(null);
  let subscription: Subscription = $state({});
  let config: PaymentConfig | null = $state(null);
  let authLoading = $state(isLoggedIn());
  let upgrading = $state(false);
  let actionError = $state('');
  let formName = $state('');
  let formEmail = $state('');
  let formPassword = $state('');
  let formLoading = $state(false);
  let formError = $state('');
  let checkoutStatus: 'verifying' | 'success' | 'error' = $state('verifying');
  let checkoutMessage = $state('Confirming your payment with the server…');
  let verifyRun = 0;

  let providerLabel = $derived(config?.providerLabel || '{{PAYMENT_PROVIDER_LABEL}}');
  let plan = $derived(config?.plan || { id: 'pro', name: 'Pro', amount: 19, currency: 'USD', interval: 'month' });
  let planPrice = $derived(formatMoney(plan.amount, plan.currency));
  let active = $derived(isActiveSubscription(subscription));
  let isRegister = $derived(path === '/register');
  let reference = $derived(query.get('reference') || '');

  function navClass(target: string): string {
    return `rounded-lg px-3 py-2 transition ${path === target ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}`;
  }

  function syncRoute() {
    path = normalizePath(window.location.pathname);
    query = new URLSearchParams(window.location.search);
  }

  function navigate(to: string) {
    window.history.pushState({}, '', to);
    syncRoute();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (path === '/checkout/success') {
      const nextReference = new URLSearchParams(window.location.search).get('reference') || '';
      verifyCheckout(nextReference);
    }
  }

  async function refreshMe() {
    if (!getToken()) {
      user = null;
      subscription = {};
      authLoading = false;
      return;
    }
    authLoading = true;
    try {
      const me = await getMe();
      user = me.user;
      subscription = me.subscription || {};
    } catch {
      setToken('');
      user = null;
      subscription = {};
    } finally {
      authLoading = false;
    }
  }

  async function handleAuthSubmit(event: SubmitEvent) {
    event.preventDefault();
    formError = '';
    formLoading = true;
    try {
      const result = isRegister
        ? await registerRequest(formName, formEmail, formPassword)
        : await loginRequest(formEmail, formPassword);
      setToken(result.token);
      user = result.user;
      authLoading = false;
      navigate('/dashboard');
      await refreshMe();
    } catch (err: unknown) {
      formError = err instanceof Error ? err.message : 'Something went wrong.';
    } finally {
      formLoading = false;
    }
  }

  async function handleLogout() {
    try {
      await logoutRequest();
    } catch {
      // Stateless JWT logout is best-effort.
    }
    setToken('');
    user = null;
    subscription = {};
    actionError = '';
    navigate('/');
  }

  async function handleUpgrade() {
    if (!user) {
      navigate('/login');
      return;
    }
    upgrading = true;
    actionError = '';
    try {
      const result = await checkoutRequest();
      if (result.mock || !result.url) {
        navigate(`/checkout/success?reference=${encodeURIComponent(result.reference)}&provider=${encodeURIComponent(result.provider)}`);
      } else {
        window.location.assign(result.url);
      }
    } catch (err: unknown) {
      actionError = err instanceof Error ? err.message : 'Could not start checkout.';
    } finally {
      upgrading = false;
    }
  }

  async function verifyCheckout(ref: string) {
    const run = ++verifyRun;
    if (!ref) {
      checkoutStatus = 'error';
      checkoutMessage = 'Missing payment reference. Return to the dashboard and try again.';
      return;
    }
    checkoutStatus = 'verifying';
    checkoutMessage = 'Confirming your payment with the server…';
    try {
      await verifyPayment(ref);
      if (run !== verifyRun) return;
      checkoutStatus = 'success';
      checkoutMessage = 'Your Pro subscription is active. Enjoy the upgrade!';
      await refreshMe();
    } catch (err: unknown) {
      if (run !== verifyRun) return;
      checkoutStatus = 'error';
      checkoutMessage = err instanceof Error ? err.message : 'We could not verify this payment.';
    }
  }

  const onPopState = () => syncRoute();

  onMount(() => {
    window.addEventListener('popstate', onPopState);
    refreshMe().then(() => {
      if (!authLoading && path === '/dashboard' && !user) {
        navigate('/login');
      }
    });
    getPaymentConfig()
      .then((result) => {
        config = result;
      })
      .catch(() => undefined);
    if (path === '/checkout/success') {
      verifyCheckout(reference);
    }
    return () => window.removeEventListener('popstate', onPopState);
  });
</script>

<div class="min-h-screen bg-slate-950 text-slate-100">
  <header class="sticky top-0 z-20 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur">
    <div class="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
      <button
        type="button"
        onclick={() => navigate('/')}
        class="flex items-center gap-2 text-left text-base font-bold tracking-tight text-white"
      >
        <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-400 text-sm font-black text-slate-950">
          N
        </span>
        <span>{{PROJECT_NAME}}</span>
      </button>
      <nav class="flex items-center gap-2 text-sm sm:gap-4">
        <button type="button" onclick={() => navigate('/')} class={navClass('/')}>Home</button>
        <button type="button" onclick={() => navigate('/pricing')} class={navClass('/pricing')}>Pricing</button>
        {#if user}
          <button type="button" onclick={() => navigate('/dashboard')} class={navClass('/dashboard')}>Dashboard</button>
          <button
            type="button"
            onclick={handleLogout}
            class="rounded-lg border border-slate-700 px-3 py-2 text-slate-300 transition hover:border-slate-500 hover:text-white"
          >
            Log out
          </button>
        {:else}
          <button type="button" onclick={() => navigate('/login')} class="rounded-lg px-3 py-2 text-slate-300 transition hover:text-white">
            Sign in
          </button>
          <button
            type="button"
            onclick={() => navigate('/register')}
            class="rounded-lg bg-indigo-500 px-4 py-2 font-semibold text-white transition hover:bg-indigo-400"
          >
            Get started
          </button>
        {/if}
      </nav>
    </div>
  </header>

  {#if path === '/'}
    <main>
      <section class="relative overflow-hidden px-4 py-20 sm:px-6 sm:py-28">
        <div class="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.22),transparent_45%),radial-gradient(circle_at_bottom_left,rgba(34,211,238,0.12),transparent_40%)]"></div>
        <div class="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <span class="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-indigo-300">
              Launch faster
            </span>
            <h1 class="mt-5 text-4xl font-black leading-tight tracking-tight text-white sm:text-6xl">
              The full website starter for
              <span class="block bg-gradient-to-r from-indigo-300 via-sky-300 to-cyan-300 bg-clip-text text-transparent">
                {{PROJECT_NAME}}
              </span>
            </h1>
            <p class="mt-6 max-w-xl text-base leading-relaxed text-slate-400 sm:text-lg">
              A complete marketing site, account system and monthly subscription flow — built with Tailwind CSS,
              JWT auth and {providerLabel} payments, ready to customize.
            </p>
            <div class="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onclick={() => navigate(user ? '/dashboard' : '/register')}
                class="rounded-xl bg-indigo-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-950/50 transition hover:bg-indigo-400"
              >
                {user ? 'Go to dashboard' : 'Create your account'}
              </button>
              <button
                type="button"
                onclick={() => navigate('/pricing')}
                class="rounded-xl border border-slate-700 bg-slate-900/60 px-6 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
              >
                View pricing
              </button>
            </div>
            <div class="mt-8 flex flex-wrap gap-5 text-xs text-slate-500">
              <span>✓ Email/password auth</span>
              <span>✓ Webhook verification</span>
              <span>✓ Self-hosted data</span>
            </div>
          </div>

          <div class="relative w-full max-w-md rounded-3xl border border-indigo-500/40 bg-slate-900/80 p-8 shadow-2xl shadow-indigo-950/40">
            <div class="absolute -top-3 right-6 rounded-full bg-indigo-500 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
              Most popular
            </div>
            <p class="text-sm font-semibold uppercase tracking-widest text-indigo-300">{plan.name}</p>
            <div class="mt-3 flex items-end gap-2">
              <span class="text-5xl font-black tracking-tight text-white">{planPrice}</span>
              <span class="pb-2 text-sm text-slate-400">/{plan.interval}</span>
            </div>
            <p class="mt-4 text-sm leading-relaxed text-slate-400">
              Everything you need to launch a polished paid product. Billed monthly and secured by {providerLabel}.
            </p>
            <ul class="mt-6 space-y-3 text-sm text-slate-300">
              {#each perks as perk (perk)}
                <li class="flex items-center gap-3">
                  <span class="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/15 text-xs text-emerald-300">✓</span>
                  {perk}
                </li>
              {/each}
            </ul>
            <button
              type="button"
              disabled={upgrading}
              onclick={() => (user ? handleUpgrade() : navigate('/register'))}
              class="mt-8 w-full rounded-xl bg-indigo-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {upgrading ? 'Opening checkout…' : user ? `Upgrade with ${providerLabel}` : 'Start with Pro'}
            </button>
            <p class="mt-4 text-center text-xs text-slate-500">
              {config?.mock ? 'Demo checkout mode is enabled on the server.' : `Payments are processed securely by ${providerLabel}.`}
            </p>
          </div>
        </div>
      </section>

      <section class="border-y border-slate-800/70 bg-slate-900/30 px-4 py-20 sm:px-6">
        <div class="mx-auto max-w-6xl">
          <div class="max-w-2xl">
            <p class="text-xs font-bold uppercase tracking-widest text-indigo-300">Everything included</p>
            <h2 class="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              From landing page to paid account in one stack
            </h2>
            <p class="mt-4 text-slate-400">
              Replace the sample copy with your product story, connect your payment keys and start onboarding customers.
            </p>
          </div>
          <div class="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {#each features as feature (feature.title)}
              <div class="rounded-2xl border border-slate-800 bg-slate-950/70 p-6 transition hover:border-indigo-500/50">
                <h3 class="text-base font-bold text-white">{feature.title}</h3>
                <p class="mt-2 text-sm leading-relaxed text-slate-400">{feature.body}</p>
              </div>
            {/each}
          </div>
        </div>
      </section>
    </main>
  {:else if path === '/pricing'}
    <main class="px-4 py-16 sm:px-6">
      <div class="mx-auto max-w-5xl">
        <div class="mx-auto max-w-2xl text-center">
          <p class="text-xs font-bold uppercase tracking-widest text-indigo-300">Simple pricing</p>
          <h1 class="mt-3 text-4xl font-black tracking-tight text-white sm:text-5xl">Choose your plan</h1>
          <p class="mt-4 text-slate-400">One straightforward monthly subscription. Cancel anytime from your billing portal.</p>
        </div>
        <div class="mt-12 grid items-start justify-center gap-8 lg:grid-cols-2">
          <div class="rounded-3xl border border-slate-800 bg-slate-900/50 p-8">
            <p class="text-sm font-semibold uppercase tracking-widest text-slate-400">Starter</p>
            <p class="mt-3 text-5xl font-black text-white">Free</p>
            <p class="mt-4 text-sm text-slate-400">Create an account, explore the dashboard and try the product.</p>
            <ul class="mt-6 space-y-3 text-sm text-slate-300">
              <li>✓ Email/password JWT auth</li>
              <li>✓ Personal dashboard</li>
              <li>✓ One project</li>
            </ul>
            <button
              type="button"
              onclick={() => navigate(user ? '/dashboard' : '/register')}
              class="mt-8 w-full rounded-xl border border-slate-700 px-4 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
            >
              {user ? 'Open dashboard' : 'Create free account'}
            </button>
          </div>

          <div class="relative w-full max-w-md rounded-3xl border border-indigo-500/40 bg-slate-900/80 p-8 shadow-2xl shadow-indigo-950/40">
            <div class="absolute -top-3 right-6 rounded-full bg-indigo-500 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
              Most popular
            </div>
            <p class="text-sm font-semibold uppercase tracking-widest text-indigo-300">{plan.name}</p>
            <div class="mt-3 flex items-end gap-2">
              <span class="text-5xl font-black tracking-tight text-white">{planPrice}</span>
              <span class="pb-2 text-sm text-slate-400">/{plan.interval}</span>
            </div>
            <p class="mt-4 text-sm leading-relaxed text-slate-400">
              Everything you need to launch a polished paid product. Billed monthly and secured by {providerLabel}.
            </p>
            <ul class="mt-6 space-y-3 text-sm text-slate-300">
              {#each perks as perk (perk)}
                <li class="flex items-center gap-3">
                  <span class="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/15 text-xs text-emerald-300">✓</span>
                  {perk}
                </li>
              {/each}
            </ul>
            <button
              type="button"
              disabled={upgrading}
              onclick={() => (user ? handleUpgrade() : navigate('/register'))}
              class="mt-8 w-full rounded-xl bg-indigo-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {upgrading ? 'Opening checkout…' : user ? `Upgrade with ${providerLabel}` : 'Start with Pro'}
            </button>
            <p class="mt-4 text-center text-xs text-slate-500">
              {config?.mock ? 'Demo checkout mode is enabled on the server.' : `Payments are processed securely by ${providerLabel}.`}
            </p>
          </div>
        </div>
      </div>
    </main>
  {:else if path === '/login' || path === '/register'}
    <main class="flex min-h-[calc(100vh-73px)] items-center justify-center px-4 py-14">
      <div class="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/70 p-8 shadow-2xl">
        <h1 class="text-2xl font-bold tracking-tight text-white">
          {isRegister ? 'Create your account' : 'Welcome back'}
        </h1>
        <p class="mt-2 text-sm text-slate-400">
          {isRegister
            ? 'Start with a free account and upgrade when you are ready.'
            : 'Sign in to manage your subscription and dashboard.'}
        </p>

        <form onsubmit={handleAuthSubmit} class="mt-6 space-y-4">
          {#if isRegister}
            <label class="block">
              <span class="text-sm font-medium text-slate-300">Name</span>
              <input
                bind:value={formName}
                type="text"
                placeholder="Ada Lovelace"
                class="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none transition focus:border-indigo-500"
              />
            </label>
          {/if}
          <label class="block">
            <span class="text-sm font-medium text-slate-300">Email</span>
            <input
              bind:value={formEmail}
              type="email"
              required
              placeholder="you@example.com"
              class="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none transition focus:border-indigo-500"
            />
          </label>
          <label class="block">
            <span class="text-sm font-medium text-slate-300">Password</span>
            <input
              bind:value={formPassword}
              type="password"
              required
              minlength="8"
              placeholder="At least 8 characters"
              class="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none transition focus:border-indigo-500"
            />
          </label>

          {#if formError}
            <p class="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{formError}</p>
          {/if}

          <button
            type="submit"
            disabled={formLoading}
            class="w-full rounded-xl bg-indigo-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {formLoading ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p class="mt-6 text-center text-sm text-slate-400">
          {isRegister ? 'Already have an account?' : 'New here?'}
          <button
            type="button"
            onclick={() => navigate(isRegister ? '/login' : '/register')}
            class="font-semibold text-indigo-300 hover:text-indigo-200"
          >
            {isRegister ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </div>
    </main>
  {:else if path === '/dashboard'}
    <main class="px-4 py-12 sm:px-6">
      {#if authLoading}
        <div class="flex min-h-[60vh] items-center justify-center text-sm text-slate-400">Loading your dashboard…</div>
      {:else if user}
        <div class="mx-auto max-w-5xl">
          <div class="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p class="text-sm text-slate-400">Dashboard</p>
              <h1 class="mt-1 text-3xl font-bold tracking-tight text-white">
                Welcome back, {user?.name || user?.email}
              </h1>
            </div>
            <button
              type="button"
              onclick={() => navigate('/pricing')}
              class="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
              View plans
            </button>
          </div>

          <div class="mt-8 grid gap-6 lg:grid-cols-3">
            <div class="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 lg:col-span-2">
              <div class="flex items-center justify-between gap-4">
                <div>
                  <p class="text-xs font-bold uppercase tracking-widest text-slate-500">Subscription</p>
                  <h2 class="mt-2 text-2xl font-bold text-white">{subscription.plan || plan.name} plan</h2>
                </div>
                <span
                  class={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${active ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}
                >
                  {active ? 'Active' : subscription.status || 'Inactive'}
                </span>
              </div>

              <dl class="mt-6 grid gap-4 text-sm sm:grid-cols-2">
                <div class="rounded-2xl bg-slate-950/70 p-4">
                  <dt class="text-slate-500">Status</dt>
                  <dd class="mt-1 font-semibold text-white">{active ? 'Active' : 'Inactive'}</dd>
                </div>
                <div class="rounded-2xl bg-slate-950/70 p-4">
                  <dt class="text-slate-500">Current period ends</dt>
                  <dd class="mt-1 font-semibold text-white">{formatDate(subscription.currentPeriodEnd)}</dd>
                </div>
                <div class="rounded-2xl bg-slate-950/70 p-4">
                  <dt class="text-slate-500">Provider</dt>
                  <dd class="mt-1 font-semibold text-white">
                    {subscription.provider
                      ? subscription.provider.charAt(0).toUpperCase() + subscription.provider.slice(1)
                      : providerLabel}
                  </dd>
                </div>
                <div class="rounded-2xl bg-slate-950/70 p-4">
                  <dt class="text-slate-500">Reference</dt>
                  <dd class="mt-1 truncate font-mono text-xs text-slate-300">{subscription.reference || '—'}</dd>
                </div>
              </dl>

              {#if actionError}
                <p class="mt-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
                  {actionError}
                </p>
              {/if}

              <button
                type="button"
                disabled={upgrading}
                onclick={handleUpgrade}
                class="mt-6 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {upgrading ? 'Opening checkout…' : active ? `Renew with ${providerLabel}` : `Upgrade with ${providerLabel}`}
              </button>
            </div>

            <div class="rounded-3xl border border-slate-800 bg-slate-900/60 p-6">
              <p class="text-xs font-bold uppercase tracking-widest text-slate-500">Account</p>
              <div class="mt-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-400 text-xl font-black text-slate-950">
                {(user?.name || user?.email || 'U').slice(0, 1).toUpperCase()}
              </div>
              <p class="mt-4 font-semibold text-white">{user?.name || 'Member'}</p>
              <p class="text-sm text-slate-400">{user?.email}</p>
              <p class="mt-4 text-xs text-slate-500">Member since {formatDate(user?.createdAt)}</p>
              {#if config?.mock}
                <p class="mt-5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">
                  Mock checkout is enabled. Upgrades complete instantly without a real charge.
                </p>
              {/if}
            </div>
          </div>
        </div>
      {:else}
        <div class="flex min-h-[60vh] items-center justify-center text-sm text-slate-400">Redirecting to sign in…</div>
      {/if}
    </main>
  {:else if path === '/checkout/success'}
    <main class="flex min-h-[calc(100vh-73px)] items-center justify-center px-4 py-16">
      <div class="w-full max-w-lg rounded-3xl border border-slate-800 bg-slate-900/70 p-8 text-center shadow-2xl">
        <div
          class={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-2xl ${checkoutStatus === 'success' ? 'bg-emerald-500/15 text-emerald-300' : checkoutStatus === 'error' ? 'bg-rose-500/15 text-rose-300' : 'bg-indigo-500/15 text-indigo-300'}`}
        >
          {checkoutStatus === 'success' ? '✓' : checkoutStatus === 'error' ? '!' : '…'}
        </div>
        <h1 class="mt-5 text-2xl font-bold text-white">
          {checkoutStatus === 'success' ? 'Payment confirmed' : checkoutStatus === 'error' ? 'Verification failed' : 'Verifying checkout'}
        </h1>
        <p class="mt-3 text-sm leading-relaxed text-slate-400">{checkoutMessage}</p>
        <div class="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onclick={() => navigate('/dashboard')}
            class="rounded-xl bg-indigo-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-400"
          >
            Go to dashboard
          </button>
          <button
            type="button"
            onclick={() => navigate('/pricing')}
            class="rounded-xl border border-slate-700 px-5 py-3 text-sm font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white"
          >
            Back to pricing
          </button>
        </div>
      </div>
    </main>
  {:else}
    <main class="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <p class="text-sm font-bold uppercase tracking-widest text-indigo-300">404</p>
      <h1 class="mt-3 text-3xl font-bold text-white">Page not found</h1>
      <button
        type="button"
        onclick={() => navigate('/')}
        class="mt-6 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-400"
      >
        Back home
      </button>
    </main>
  {/if}

  <footer class="border-t border-slate-800/70 px-4 py-8 text-center text-xs text-slate-500 sm:px-6">
    © {new Date().getFullYear()} {{PROJECT_NAME}} · Built with nub-stack
  </footer>
</div>
