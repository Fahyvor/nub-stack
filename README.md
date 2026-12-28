# nub-stack

> The Dual-Mode Full-Stack Scaffolder for React, Vue, Svelte, JavaScript, TypeScript and Laravel/PHP.
> Inspired by the architectural elegance of **match-nexx**.

`nub-stack` is an ultra-fast CLI library to spin up full-stack projects configured with an intuitive, unified serving cycle:

- **In Development**: The frontend dev server (Vite) proxies `/api` directly to the backend. You write and test full-stack code without CORS friction.
- **In Production**: Frontend builds into the backend's static directory, and the backend serves the compiled client bundle with SPA client fallback while handling all `/api` routes.
- **Tailwind CSS v4 Out of the Box**: Zero-configuration styling powered by the official `@tailwindcss/vite` plugin and modern CSS imports.

---

## Quick Start

Create a new full-stack project in seconds:

```bash
# Using npx
npx nub-stack my-app

# Or using npm create
npm create nub-stack@latest my-app

# Or using pnpm
pnpm create nub-stack my-app

# Or using yarn
yarn create nub-stack my-app

# Or using bun
bun create nub-stack my-app
```

---

## Flavor & Runtime Options

Interactive prompts or CLI flags let you customize your project:

### 1. Frontend Framework
- **React 19**: Vite + `@vitejs/plugin-react` (default).
- **Vue 3**: Vite + `@vitejs/plugin-vue` with `<script setup>` single-file components.
- **Svelte 5**: Vite + `@sveltejs/vite-plugin-svelte` with `.svelte` single-file components and runes (`$state`). TypeScript projects include `svelte-check`.

### 2. Language Options
- **TypeScript**: Complete end-to-end typing for the frontend and Bun/Node backend routes.
- **JavaScript**: Clean, modern ES modules for the frontend and Bun/Node backend.
- **Laravel backend**: Always PHP, regardless of the selected frontend language. The language option controls the Vite frontend.

### 3. Styling
- **Tailwind CSS v4**: Preconfigured on all frontend templates using `@tailwindcss/vite` and `@import "tailwindcss";` (no `tailwind.config.js` needed).

### 4. Backend Options
- **Bun + Elysia**: Ultra-fast, lightweight HTTP framework (the signature architecture used in `match-nexx`).
- **Node.js + Express**: Universal compatibility for any standard Node environment or host.
- **PHP + Laravel**: Full Laravel 12 application with `routes/api.php` for API endpoints, `php artisan serve` in development, and an SPA fallback for the built frontend in production. Requires PHP 8.2+ and Composer. Composer dependencies are installed and initialized (`composer setup`) automatically when `--install` is used.

### 5. Package Managers
The package manager handles frontend dependencies. Bun and Node backends are JavaScript workspaces; Laravel uses Composer for backend dependencies. Full, native support with automatic workspaces for:
- **npm**: Uses standard npm workspaces (`workspaces: ["backend"]`).
- **pnpm**: Configures `pnpm-workspace.yaml` and enables native build scripts (`onlyBuiltDependencies: ["esbuild"]`).
- **yarn**: Full Yarn Berry (v2+) & Yarn Classic support with `.yarnrc.yml` (`nodeLinker: node-modules`) and independent lockfiles.
- **bun**: Full Bun workspace and lockfile support with native script execution.

---

## Command Line Flags

```bash
npx nub-stack [project-name] [options]
```

| Flag | Description |
|------|-------------|
| `--ts, --typescript` | Use TypeScript for frontend (and Bun/Node backend) |
| `--js, --javascript` | Use JavaScript for frontend (and Bun/Node backend) |
| `--react, --reactjs` | Use React 19 frontend (default) |
| `--vue, --vuejs` | Use Vue 3 frontend |
| `--svelte, --sveltejs` | Use Svelte 5 frontend |
| `--bun, --elysia` | Use Bun + Elysia backend |
| `--node, --express` | Use Node.js + Express backend |
| `--laravel, --php` | Use PHP + Laravel backend |
| `--install` | Automatically install dependencies |
| `--no-install` | Skip installing dependencies |
| `--pm <npm\|pnpm\|bun\|yarn>` | Explicit package manager to use |
| `--yarn` | Shorthand for `--pm yarn` |
| `--pnpm` | Shorthand for `--pm pnpm` |
| `--npm` | Shorthand for `--pm npm` |
| `-h, --help` | Show help message |

### Examples:
```bash
# TypeScript + Bun with Bun package manager & install
npx nub-stack my-app --ts --bun --pm bun --install

# TypeScript + Node with Yarn
npx nub-stack my-app --ts --node --yarn --install

# TypeScript + Node with PNPM
npx nub-stack my-app --ts --node --pnpm --install

# JavaScript + Node.js Express with npm
npx nub-stack my-app --js --node --npm

# TypeScript + Vue 3 + Node.js Express with npm
npx nub-stack my-app --ts --vue --node --npm

# JavaScript + Vue 3 + Bun + Elysia with bun
npx nub-stack my-app --js --vue --bun --pm bun

# TypeScript + React + Laravel with npm (also installs Composer deps & runs composer setup)
npx nub-stack my-app --ts --react --laravel --npm --install

# JavaScript + Vue 3 + Laravel with pnpm
npx nub-stack my-app --js --vue --laravel --pnpm

# TypeScript + Svelte 5 + Node.js Express with npm
npx nub-stack my-app --ts --svelte --node --npm

# JavaScript + Svelte 5 + Bun + Elysia with bun
npx nub-stack my-app --js --svelte --bun --pm bun

# TypeScript + Svelte 5 + Laravel with npm
npx nub-stack my-app --ts --svelte --laravel --npm
```

---

## Generated Project Structure

```
my-app/
├── backend/                  # Backend server & API routes
│   ├── src/
│   │   └── index.ts          # Handles /api routes + static file hosting
│   ├── public/               # Target directory for built frontend assets
│   ├── .env.example
│   └── package.json
├── src/                      # Frontend application (React 19, Vue 3 or Svelte 5)
│   ├── App.tsx               # React: styled with Tailwind CSS v4 & demonstrates /api/health
│   ├── App.vue               # Vue 3 alternative (<script setup> SFC)
│   ├── App.svelte            # Svelte 5 alternative (runes SFC)
│   ├── main.tsx / main.ts    # Frontend entrypoint
│   └── index.css             # Tailwind CSS v4 entrypoint (@import "tailwindcss")
├── index.html
├── vite.config.ts            # Configured with @tailwindcss/vite and /api proxy
├── package.json              # Unified dev & build scripts
└── README.md
```

### Laravel Backend Structure (`--laravel`)

```
my-app/
├── backend/                  # Laravel 12 application (Composer project)
│   ├── app/
│   ├── bootstrap/app.php     # Registers routes/api.php under /api
│   ├── config/
│   ├── database/
│   ├── public/
│   │   ├── index.php         # Laravel front controller (preserved by Vite build)
│   │   ├── .htaccess
│   │   ├── index.html        # Built frontend (generated)
│   │   └── assets/           # Built frontend assets (generated)
│   ├── routes/
│   │   ├── api.php           # API routes (/api/health, /api/hello)
│   │   └── web.php           # SPA fallback serving public/index.html
│   ├── composer.json
│   └── .env.example
├── src/
├── vite.config.ts            # outDir: ./backend/public, emptyOutDir: false
├── package.json              # Scripts run php artisan serve for the backend
└── README.md
```

Setup/install scripts for Laravel:
- `npm run dev:full` runs Vite and `php artisan serve` together.
- `npm run build` builds the frontend into `backend/public` while keeping Laravel's `index.php`.
- `npm start` starts Laravel on port `3000`.
- `composer setup` (inside `backend/`) creates `.env` + SQLite database, generates `APP_KEY`, and runs migrations.

---

## How the Dual-Mode Pattern Works

### 1. In Development (`npm run dev:full`)
- **Frontend** runs on `http://localhost:5173`.
- **Backend** runs on `http://localhost:3000`.
- In `vite.config.ts`:
  ```ts
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
      }
    }
  }
  ```
- Any request from the frontend to `/api/health` or `/api/users` transparently routes to the backend server.

### 2. In Production (`npm run build` && `npm start`)
- Running `npm run build` builds the frontend directly into `backend/public`.
- Running `npm start` launches the backend server on port `3000`.
- The backend serves:
  - `/api/*` -> Handled by backend route handlers.
  - `/assets/*` -> Direct static asset serving with caching.
  - `/*` -> SPA fallback returning `index.html` for the frontend client-side router.
- With **Laravel**, `backend/public` is Laravel's public directory: Vite writes the compiled frontend there with `emptyOutDir: false` so `index.php` and `.htaccess` stay intact. API endpoints live in `backend/routes/api.php`, and the SPA fallback in `backend/routes/web.php` returns the built `index.html` for non-API routes.

---

## License

MIT © [Favour](https://github.com/nub-stack)
