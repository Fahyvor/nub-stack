# {{PROJECT_NAME}}

Full-stack application created with [nub-stack](https://www.npmjs.com/package/nub-stack).

## Architecture

This project uses the **Dual-Mode** full-stack pattern with a **{{FRONTEND}}** frontend and a **NestJS** backend:

- **In Development**:
  - Frontend ({{FRONTEND}}) dev server runs on `http://localhost:5173` (Vite HMR + Tailwind CSS v4).
  - NestJS backend runs on `http://localhost:3000`.
  - Vite proxies all requests matching `/api` directly to NestJS. You call `/api/...` seamlessly without CORS.
  - API routes live in `backend/src/app.controller.ts` (TypeScript) or `backend/src/app.controller.js` (JavaScript).
- **In Production**:
  - Running `{{RUN}} build` compiles the frontend into `backend/public` and builds the NestJS backend into `backend/dist`.
  - Running `{{RUN}} start` launches the compiled NestJS server on port `3000`.
  - NestJS handles `/api/*` routes, serves built assets from `backend/public/assets`, and provides an SPA fallback returning `backend/public/index.html`.

## Requirements

- **Node.js 20+** for NestJS 12
- A JavaScript package manager for the frontend and backend dependencies

## Backend Setup (NestJS)

If dependencies were not installed automatically during scaffolding, run:

```bash
cd backend
npm install
cd ..
```

Or run `{{RUN}} install:backend` using your package manager.

Optional environment variables: `PORT` (default `3000`) and `PUBLIC_DIR` (default `public`).

## Getting Started

### Development
```bash
{{RUN}} dev:full
```
Runs the Vite frontend and NestJS concurrently.

### Production Build
```bash
{{RUN}} build
```

### Production Start
```bash
{{RUN}} start
```
