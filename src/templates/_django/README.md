# {{PROJECT_NAME}}

Full-stack application created with [nub-stack](https://www.npmjs.com/package/nub-stack).

## Architecture

This project uses the **Dual-Mode** full-stack pattern with a **{{FRONTEND}}** frontend and a **Django (Python)** backend:

- **In Development**:
  - Frontend ({{FRONTEND}}) dev server runs on `http://localhost:5173` (Vite HMR + Tailwind CSS v4).
  - Django backend runs on `http://localhost:3000` via `manage.py runserver`.
  - Vite proxies all requests matching `/api` directly to Django. You call `/api/...` seamlessly without CORS.
  - API routes live in `backend/api/urls.py` and `backend/api/views.py`.
- **In Production**:
  - Running `{{RUN}} build` compiles the frontend into `backend/public`.
  - Running `{{RUN}} start` launches Django with Gunicorn on port `3000`.
  - Django handles `/api/*` routes, serves built assets from `backend/public/assets`, and provides an SPA fallback returning `backend/public/index.html`.

## Requirements

- **Python 3.10+**
- **Node.js 18+** and a JavaScript package manager for the frontend

## Backend Setup (Django)

If dependencies were not installed automatically during scaffolding, run:

```bash
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
cd ..
```

Or run `{{RUN}} install:backend`.

Django defaults work out of the box. Optional environment variables: `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`.

## Getting Started

### Development
```bash
{{RUN}} dev:full
```
Runs the Vite frontend and Django concurrently.

### Production Build
```bash
{{RUN}} build
```

### Production Start
```bash
{{RUN}} start
```
