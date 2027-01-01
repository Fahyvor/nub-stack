# {{PROJECT_NAME}}

Full-stack application created with [nub-stack](https://www.npmjs.com/package/nub-stack).

## Architecture

This project uses the **Dual-Mode** full-stack pattern with a **{{FRONTEND}}** frontend and a **FastAPI (Python)** backend:

- **In Development**:
  - Frontend ({{FRONTEND}}) dev server runs on `http://localhost:5173` (Vite HMR + Tailwind CSS v4).
  - FastAPI backend runs on `http://localhost:3000` via Uvicorn with auto-reload.
  - Vite proxies all requests matching `/api` directly to FastAPI. You call `/api/...` seamlessly without CORS.
  - API routes live in `backend/app/main.py`.
- **In Production**:
  - Running `{{RUN}} build` compiles the frontend into `backend/public`.
  - Running `{{RUN}} start` launches FastAPI with Uvicorn on port `3000`.
  - FastAPI handles `/api/*` routes, serves built assets from `backend/public/assets`, and provides an SPA fallback returning `backend/public/index.html`.

## Requirements

- **Python 3.10+**
- **Node.js 18+** and a JavaScript package manager for the frontend

## Backend Setup (FastAPI)

If dependencies were not installed automatically during scaffolding, run:

```bash
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
cd ..
```

Or run `{{RUN}} install:backend`.

## Getting Started

### Development
```bash
{{RUN}} dev:full
```
Runs the Vite frontend and Uvicorn concurrently.

### Production Build
```bash
{{RUN}} build
```

### Production Start
```bash
{{RUN}} start
```
