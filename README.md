<div align="center">

# nub-stack

**The dual-mode full-stack scaffolder**

React · Vue · Svelte · TypeScript · JavaScript · Bun · Node.js · NestJS · Laravel · Django · FastAPI · Go

[![npm version](https://img.shields.io/npm/v/nub-stack?style=flat-square&color=4f46e5)](https://www.npmjs.com/package/nub-stack)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/license-MIT-22c55e?style=flat-square)](#license)

**One command. Any frontend. Any backend.**  
Zero-CORS development with Vite proxying `/api`, and a single production server serving both your UI and API.

</div>

---

## Why nub-stack

`nub-stack` generates full-stack projects that follow one consistent serving architecture, regardless of the frameworks you choose.

| | |
|---|---|
| **Zero-CORS development** | Vite proxies `/api` requests directly to your backend on port `3000`. |
| **One-server production** | `build` writes the frontend into `backend/public`; `start` serves the UI, static assets, and API together. |
| **Framework freedom** | Pick React, Vue, or Svelte on the frontend and Bun, Node.js, NestJS, Laravel, Django, FastAPI, or Gin on the backend. |
| **Native backend stacks** | Laravel stays PHP, Django/FastAPI stay Python, and Gin stays Go — no wrapper layers. |
| **Tailwind CSS v4** | Preconfigured in every frontend template via `@tailwindcss/vite` and `@import "tailwindcss";`. |
| **Package-manager native** | First-class workspaces and lockfile handling for npm, pnpm, Yarn, and Bun. |

---

## Quick Start

Create a project with your preferred package manager:

| Runner | Command |
|---|---|
| npm (`npx`) | `npx nub-stack my-app` |
| npm create | `npm create nub-stack@latest my-app` |
| pnpm | `pnpm create nub-stack my-app` |
| yarn | `yarn create nub-stack my-app` |
| bun | `bun create nub-stack my-app` |

Or launch the interactive wizard and choose each option as you go:

```bash
npx nub-stack my-app
```

The first screen asks you to choose your **frontend framework** (React, Vue, or Svelte) with **keyboard-selectable menus** (`↑`/`↓` to move, `Enter` to choose). It then asks for the project name and the optional choices — language (TypeScript or JavaScript), backend framework (Node/Express, NestJS, Bun/Elysia, Laravel/PHP, Django, FastAPI, or Gin/Go), package manager, and install confirmation. Language is optional and defaults to TypeScript. If an optional selection is skipped or the CLI runs non-interactively, the default stack is **React + TypeScript on the frontend** and **Node.js + Express + TypeScript on the backend**. The detected device (OS + CPU architecture) is shown before scaffolding, and if a selected backend needs a missing runtime or framework, nub-stack installs it automatically during dependency setup using the right tool for your platform (Homebrew, apt/dnf/yum/pacman/apk, winget/choco/scoop, or official installers). Pass flags to skip the prompts entirely — see [Command Line Reference](#command-line-reference).

---

## The Dual-Mode Architecture

Every generated project uses the same two-mode workflow.

### Development

```text
Browser
  │
  ▼
Vite dev server :5173
  ├── /          → frontend with HMR
  └── /api/*     → proxy → backend :3000
```

Run both servers together:

```bash
npm run dev:full
```

The proxy is preconfigured in `vite.config.ts`:

```ts
server: {
  proxy: {
    '/api': {
      target: 'http://localhost:3000',
      changeOrigin: true,
      secure: false,
    },
  },
}
```

### Production

```bash
npm run build
npm start
```

```text
Browser
  │
  ▼
Backend :3000
  ├── /api/*     → API routes
  ├── /assets/*  → built static assets
  └── /*         → SPA fallback (backend/public/index.html)
```

- `vite build` outputs directly to `backend/public`.
- The backend serves `/api/*`, static assets from `/assets/*`, and falls back to `index.html` for client-side routes.
- With **Laravel**, Vite builds with `emptyOutDir: false` so `backend/public/index.php` and `.htaccess` stay intact.

---

## Supported Stack

### Frontend

| Framework | Version | Vite plugin | Notes |
|---|---|---|---|
| **React** | 19 | `@vitejs/plugin-react` | Default option; `.tsx` / `.jsx` |
| **Vue** | 3 | `@vitejs/plugin-vue` | `<script setup>` single-file components |
| **Svelte** | 5 | `@sveltejs/vite-plugin-svelte` | Runes (`$state`), `.svelte` components; TS projects include `svelte-check` |

### Language

- **TypeScript** — end-to-end typing for the Vite frontend and Bun/Node/NestJS backends.
- **JavaScript** — modern ES modules for the Vite frontend and Bun/Node/NestJS backends.
- **Native backends** — Laravel is always PHP, Django and FastAPI are always Python, and Gin is always Go. The language choice controls the frontend (and Bun/Node/NestJS backend).

### Backend

| Backend | Flags | API entry point | Production server | Requires |
|---|---|---|---|---|
| **Bun + Elysia** | `--bun`, `--elysia` | `backend/src/index.ts` / `.js` | Bun server | Bun |
| **Node.js + Express** | `--node`, `--express` | `backend/src/index.ts` / `.js` | Node.js server | Node.js 18+ |
| **NestJS** | `--nestjs`, `--nest` | `backend/src/app.controller.ts` / `.js` | Node.js server | Node.js 20+ |
| **PHP + Laravel** | `--laravel`, `--php` | `backend/routes/api.php` | `php artisan serve` | PHP 8.2+, Composer |
| **Python + Django** | `--django` | `backend/api/urls.py` | Gunicorn | Python 3.10+ |
| **Python + FastAPI** | `--fastapi` | `backend/app/main.py` | Uvicorn | Python 3.10+ |
| **Go + Gin** | `--gin`, `--go` | `backend/main.go` | `backend/bin/server` | Go 1.23+ |

Every backend starts with `/api/health` and `/api/hello` endpoints, static asset serving, and an SPA fallback.

### Package Managers

| Manager | Flag | Highlights |
|---|---|---|
| **npm** | `--npm` | Standard workspaces (`workspaces: ["backend"]`) |
| **pnpm** | `--pnpm` | `pnpm-workspace.yaml` + `onlyBuiltDependencies: ["esbuild"]` |
| **yarn** | `--yarn` | Yarn Berry & Classic support via `.yarnrc.yml` (`nodeLinker: node-modules`) |
| **bun** | `--pm bun` | Bun workspace and lockfile support |

> The selected JavaScript package manager manages the Vite frontend. Native backends keep their own tooling: Composer for Laravel, a local `backend/.venv` + `requirements.txt` for Django/FastAPI, Go modules (`go.mod` + `go.sum`) for Gin, and a standalone NestJS package in `backend/` for NestJS.

---

## Command Line Reference

```bash
npx nub-stack [project-name] [options]
```

| Flag | Description |
|---|---|
| `--ts, --typescript` | Use TypeScript for the frontend (and Bun/Node backend) |
| `--js, --javascript` | Use JavaScript for the frontend (and Bun/Node backend) |
| `--react, --reactjs` | Use React 19 frontend (default) |
| `--vue, --vuejs` | Use Vue 3 frontend |
| `--svelte, --sveltejs` | Use Svelte 5 frontend |
| `--bun, --elysia` | Use Bun + Elysia backend |
| `--node, --express` | Use Node.js + Express backend |
| `--nestjs, --nest` | Use NestJS backend |
| `--laravel, --php` | Use PHP + Laravel backend |
| `--django` | Use Python + Django backend |
| `--fastapi` | Use Python + FastAPI backend |
| `--gin, --go` | Use Go + Gin backend |
| `--install` | Install dependencies and any missing backend runtimes automatically |
| `--no-install` | Skip dependency installation |
| `--pm <npm\|pnpm\|bun\|yarn>` | Explicit package manager |
| `--npm` | Shorthand for `--pm npm` |
| `--pnpm` | Shorthand for `--pm pnpm` |
| `--yarn` | Shorthand for `--pm yarn` |
| `-h, --help` | Show help message |

### Examples

```bash
# TypeScript + React + Bun/Elysia with Bun toolchain
npx nub-stack my-app --ts --react --bun --pm bun --install

# TypeScript + Vue 3 + NestJS with npm
npx nub-stack my-app --ts --vue --nestjs --npm

# TypeScript + React + Node/Express with pnpm
npx nub-stack my-app --ts --react --node --pnpm

# JavaScript + Svelte 5 + Laravel with npm (also runs composer setup)
npx nub-stack my-app --js --svelte --laravel --npm --install

# TypeScript + React + Django with npm (also creates backend/.venv)
npx nub-stack my-app --ts --react --django --npm --install

# JavaScript + Vue 3 + FastAPI with pnpm
npx nub-stack my-app --js --vue --fastapi --pnpm

# TypeScript + Svelte 5 + Go/Gin with npm (also runs go mod tidy)
npx nub-stack my-app --ts --svelte --gin --npm --install
```

---

## Project Structure

```text
my-app/
├── backend/                 # Backend server & API routes
│   ├── src/index.ts         # Bun/Node: API + static hosting
│   ├── public/              # Generated frontend build (gitignored)
│   ├── .env.example
│   └── package.json
├── src/
│   ├── App.tsx | App.vue | App.svelte   # Frontend UI + /api/health demo
│   ├── main.tsx | main.ts | main.js     # Frontend entry point
│   └── index.css            # Tailwind CSS v4 entry (@import "tailwindcss")
├── index.html
├── vite.config.ts           # Vite + Tailwind plugin + /api proxy
├── package.json             # Unified dev, build, start, and install scripts
├── tsconfig.json / jsconfig.json
└── README.md
```

NestJS, Laravel, Django, FastAPI, and Gin replace `backend/` with a dedicated backend implementation.

### Scripts

| Script | Purpose |
|---|---|
| `dev` | Start the Vite frontend dev server |
| `dev:server` | Start the backend alone on port `3000` |
| `dev:full` | Run Vite and the backend together |
| `build` | Build the frontend into `backend/public` (+ backend build where applicable) |
| `build:backend` | Build the Bun/Node/NestJS/Go backend (not present for Laravel/Python) |
| `start` | Run the production backend serving UI + API on port `3000` |
| `preview` | Preview the frontend build with Vite |
| `install:backend` | Install backend dependencies using the backend's native tooling |

<details>
<summary><strong>NestJS backend layout (<code>--nestjs</code>, <code>--nest</code>)</strong></summary>

```text
backend/
├── src/
│   ├── main.ts / main.js        # Nest bootstrap, static assets, SPA fallback
│   ├── app.module.ts / .js      # Root Nest module
│   └── app.controller.ts / .js  # API routes (/api/health, /api/hello)
├── dist/                        # Compiled backend (generated by build, gitignored)
├── public/                      # Built frontend (generated, gitignored)
├── tsconfig.json                # TypeScript variant
├── babel.config.json            # JavaScript variant
├── package.json                 # NestJS 12 dependencies and scripts
└── .gitignore
```

- Requires **Node.js 20+**.
- `npm run install:backend` (or `--install`) installs the NestJS backend dependencies in `backend/` with the selected package manager.
- `npm run dev:full` runs Vite and the NestJS dev server together (`ts-node` for TypeScript, Babel register for JavaScript).
- `npm run build` builds the frontend into `backend/public` and compiles NestJS into `backend/dist`.
- `npm start` runs `node dist/main.js` on port `3000`.
- Optional env vars: `PORT` (default `3000`) and `PUBLIC_DIR` (default `public`).

</details>

<details>
<summary><strong>Laravel backend layout (<code>--laravel</code>, <code>--php</code>)</strong></summary>

```text
backend/
├── app/
├── bootstrap/app.php        # Registers routes/api.php under /api
├── config/
├── database/
├── public/
│   ├── index.php            # Laravel front controller (preserved by Vite build)
│   ├── .htaccess
│   ├── index.html           # Built frontend (generated)
│   └── assets/              # Built frontend assets (generated)
├── routes/
│   ├── api.php              # API routes (/api/health, /api/hello)
│   └── web.php              # SPA fallback serving public/index.html
├── composer.json
└── .env.example
```

- `npm run dev:full` runs Vite and `php artisan serve` together.
- `npm run build` builds the frontend with `emptyOutDir: false`.
- `npm start` starts Laravel on port `3000`.
- `composer setup` (in `backend/`) creates `.env` and the SQLite database, generates `APP_KEY`, and runs migrations.

</details>

<details>
<summary><strong>Python backend layout (<code>--django</code>, <code>--fastapi</code>)</strong></summary>

```text
backend/
├── requirements.txt
├── .venv/                   # Created by --install or install:backend (gitignored)
├── public/
│   ├── index.html           # Built frontend (generated)
│   └── assets/              # Built frontend assets (generated)
├── manage.py                # Django: entry point
├── config/                  # Django: settings, urls, wsgi, asgi
├── api/                     # Django: api/urls.py + api/views.py
├── app/                     # FastAPI: app/main.py
└── .gitignore
```

- `npm run install:backend` (or `--install`) creates `backend/.venv` and installs `requirements.txt`.
- `npm run dev:full` runs Vite and Django (`manage.py runserver`) or FastAPI (`uvicorn --reload`) together.
- `npm run build` builds the frontend into `backend/public`.
- `npm start` starts Django with Gunicorn or FastAPI with Uvicorn on port `3000`.

</details>

<details>
<summary><strong>Go backend layout (<code>--gin</code>, <code>--go</code>)</strong></summary>

```text
backend/
├── main.go                  # API routes + static assets + SPA fallback
├── go.mod                   # Go module (requires Go 1.23+)
├── go.sum                   # Pre-generated dependency checksums
├── public/
│   ├── index.html           # Built frontend (generated)
│   └── assets/              # Built frontend assets (generated)
├── bin/
│   └── server               # Compiled binary (generated by build)
└── .gitignore
```

- `npm run install:backend` (or `--install`) runs `go mod tidy` in `backend/`.
- `npm run dev:full` runs Vite and `go run .` together.
- `npm run build` builds the frontend into `backend/public` and compiles `backend/bin/server`.
- `npm start` runs the compiled Gin server on port `3000`.
- Optional env vars: `PORT` (default `3000`) and `PUBLIC_DIR` (default `public`).

</details>

---

## Requirements

- **Node.js 18+** for the CLI and frontend tooling
- **Backend runtime** only when using that backend:
  - Bun for Bun + Elysia
  - Node.js 20+ for NestJS
  - PHP 8.2+ and Composer for Laravel
  - Python 3.10+ for Django/FastAPI
  - Go 1.23+ for Gin
- One of **npm**, **pnpm**, **Yarn**, or **Bun** for frontend packages

> **Automatic setup:** When you pass `--install` or accept the install prompt, nub-stack detects your OS, CPU architecture, and available package managers/installers, then installs any missing backend runtime or framework (Bun, PHP + Composer, Python, or Go) before installing project dependencies. If automatic installation isn't possible on your device, the CLI prints the exact download link and manual steps.

---

## Local Development

Run the test suite from a checkout of this repository:

```bash
npm test
```

Scaffold a project directly from the local source:

```bash
node ./bin/cli.js test-app --ts --svelte --node --npm --no-install
cd test-app
npm install
npm run dev:full
```

To test the installed `nub-stack` binary instead:

```bash
npm link
nub-stack test-app --js --react --fastapi --npm
npm unlink -g nub-stack
```

---

## License

MIT © [Favour](https://github.com/nub-stack)
