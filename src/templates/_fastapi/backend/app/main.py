from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

BASE_DIR = Path(__file__).resolve().parent.parent
PUBLIC_DIR = BASE_DIR / "public"
ASSETS_DIR = PUBLIC_DIR / "assets"

app = FastAPI(title="{{PROJECT_NAME}} API")

app.mount(
    "/assets",
    StaticFiles(directory=str(ASSETS_DIR), check_dir=False),
    name="assets",
)


@app.get("/api/health")
def health():
    return {
        "status": "online",
        "message": "nub-stack backend is healthy",
        "server": "Python + FastAPI",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/hello")
def hello():
    return {"greeting": "Hello from {{PROJECT_NAME}} API!"}


@app.get("/{full_path:path}", include_in_schema=False)
def spa_fallback(full_path: str):
    if full_path == "api" or full_path.startswith("api/"):
        raise HTTPException(status_code=404, detail="API route not found")

    # Serve real files at the public root (favicon.ico, robots.txt, ...).
    # /assets is already handled by the StaticFiles mount above.
    if full_path:
        public_root = PUBLIC_DIR.resolve()
        candidate = (PUBLIC_DIR / full_path).resolve()
        try:
            candidate.relative_to(public_root)
        except ValueError:
            raise HTTPException(status_code=404)
        if candidate.is_file():
            return FileResponse(candidate)

    index = PUBLIC_DIR / "index.html"
    if not index.is_file():
        return JSONResponse(
            status_code=404,
            content={"error": "Frontend not built yet. Run `{{RUN}} build` first."},
        )

    return FileResponse(index)
