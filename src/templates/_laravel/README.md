# {{PROJECT_NAME}}

Full-stack application created with [nub-stack](https://www.npmjs.com/package/nub-stack).

## Architecture

This project uses the **Dual-Mode** full-stack pattern with a **{{FRONTEND}}** frontend and a **Laravel (PHP)** backend:

- **In Development**:
  - Frontend ({{FRONTEND}}) dev server runs on `http://localhost:5173` (Vite HMR + Tailwind CSS v4).
  - Laravel backend runs on `http://localhost:3000` via `php artisan serve`.
  - Vite proxies all requests matching `/api` directly to Laravel. You call `/api/...` seamlessly without CORS.
  - API routes live in `backend/routes/api.php` (automatically prefixed with `/api`).
- **In Production**:
  - Running `{{RUN}} build` compiles the frontend into `backend/public` (the Laravel public directory) without deleting Laravel's `index.php`.
  - Running `{{RUN}} start` launches Laravel on port `3000`.
  - Laravel handles `/api/*` routes and serves the built SPA for all other routes via the fallback in `backend/routes/web.php`.

## Requirements

- **PHP 8.2+** with the usual Laravel extensions (PDO SQLite, mbstring, openssl, etc.)
- **Composer**
- **Node.js 18+** and a JavaScript package manager for the frontend

## Backend Setup (Laravel)

If dependencies were not installed automatically during scaffolding, run:

```bash
cd backend
composer install
composer setup
cd ..
```

`composer setup` creates `.env` and the SQLite database, generates `APP_KEY`, and runs migrations.

## Getting Started

### Development
```bash
{{RUN}} dev:full
```
Runs the Vite frontend and `php artisan serve` concurrently.

### Production Build
```bash
{{RUN}} build
```

### Production Start
```bash
{{RUN}} start
```
