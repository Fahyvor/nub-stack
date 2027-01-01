# {{PROJECT_NAME}}

Full-stack application created with [nub-stack](https://www.npmjs.com/package/nub-stack).

## Architecture

This project is built using the **Dual-Mode** fullstack pattern:

- **In Development**:
  - Frontend ({{FRONTEND}}) dev server runs on `http://localhost:5173` (Vite HMR + Tailwind CSS v4).
  - Backend server runs on `http://localhost:3000`.
  - Frontend proxies all requests matching `/api` directly to the backend. You call `/api/...` seamlessly without CORS.
- **In Production**:
  - Running `{{RUN}} build` builds the frontend directly into `backend/public`.
  - Running `{{RUN}} start` runs the backend server on port `3000`.
  - Backend serves all `/api/*` routes, serves static client assets, and provides SPA fallback (`index.html`) for client-side routing.

## Getting Started

### Development
```bash
{{RUN}} dev:full
```
Runs both the frontend dev server and backend concurrently.

### Production Build
```bash
{{RUN}} build
```

### Production Start
```bash
{{RUN}} start
```
