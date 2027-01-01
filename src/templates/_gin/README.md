# {{PROJECT_NAME}}

Full-stack application created with [nub-stack](https://www.npmjs.com/package/nub-stack).

## Architecture

This project uses the **Dual-Mode** full-stack pattern with a **{{FRONTEND}}** frontend and a **Go + Gin** backend:

- **In Development**:
  - Frontend ({{FRONTEND}}) dev server runs on `http://localhost:5173` (Vite HMR + Tailwind CSS v4).
  - Gin backend runs on `http://localhost:3000` via `go run .`.
  - Vite proxies all requests matching `/api` directly to Gin. You call `/api/...` seamlessly without CORS.
  - API routes live in `backend/main.go`.
- **In Production**:
  - Running `{{RUN}} build` compiles the frontend into `backend/public` and builds the Go binary at `backend/bin/server`.
  - Running `{{RUN}} start` launches the compiled Gin server on port `3000`.
  - Gin handles `/api/*` routes, serves built assets from `backend/public/assets`, and provides an SPA fallback returning `backend/public/index.html`.

## Requirements

- **Go 1.23+**
- **Node.js 18+** and a JavaScript package manager for the frontend

## Backend Setup (Gin)

If dependencies were not installed automatically during scaffolding, run:

```bash
cd backend
go mod tidy
cd ..
```

Or run `{{RUN}} install:backend`.

Optional environment variables: `PORT` (default `3000`) and `PUBLIC_DIR` (default `public`).

## Getting Started

### Development
```bash
{{RUN}} dev:full
```
Runs the Vite frontend and Gin concurrently.

### Production Build
```bash
{{RUN}} build
```

### Production Start
```bash
{{RUN}} start
```
