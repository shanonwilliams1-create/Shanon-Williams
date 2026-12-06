"""
LeadForge — FastAPI Application Entry Point
"""
import os
import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from app.config import settings
from app.database import engine, BaseModel
from app.routers import auth, users, leads, outreach, appointments, followups, reviews, referrals
from app.routers import intake
from app.routers import video_trailers
from app.routers import groups
from app.routers import news
from app.routers import consents

logger = logging.getLogger("leadforge")

APP_NAME = "LeadForge API"
APP_VERSION = "0.1.0"
APP_DESCRIPTION = "Lead generation engine for contractors and tradespeople"

FRONTEND_DIR = os.path.join(os.path.dirname(__file__), "../../frontend/dist")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan: startup/shutdown logic."""
    # Startup: create tables
    async with engine.begin() as conn:
        await conn.run_sync(BaseModel.metadata.create_all)
        await conn.execute(text("""
            CREATE TABLE IF NOT EXISTS consents (
                id TEXT PRIMARY KEY,
                full_name TEXT NOT NULL,
                agreement_id TEXT UNIQUE NOT NULL,
                signed_date TEXT,
                created_at TEXT
            )
        """))

    # Start background scraper worker
    scraper_task = None
    try:
        from app.scraper_worker import scraper_loop
        shutdown_event = asyncio.Event()
        scraper_task = asyncio.create_task(scraper_loop(shutdown_event))
        logger.info("Background scraper worker started")
    except Exception as e:
        logger.warning(f"Could not start scraper worker: {e}")

    yield

    # Shutdown: cancel scraper worker
    if scraper_task:
        shutdown_event.set()
        scraper_task.cancel()
        try:
            await asyncio.wait_for(scraper_task, timeout=10.0)
        except (asyncio.TimeoutError, asyncio.CancelledError):
            pass
        logger.info("Background scraper worker stopped")

    await engine.dispose()


app = FastAPI(
    title=APP_NAME,
    version=APP_VERSION,
    description=APP_DESCRIPTION,
    lifespan=lifespan,
)

# ── CORS ─────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── API Routers ──────────────────────────────────────────────────────
app.include_router(auth.router, prefix="/api")
app.include_router(users.router, prefix="/api")
app.include_router(leads.router, prefix="/api")
app.include_router(outreach.router, prefix="/api")
app.include_router(appointments.router, prefix="/api")
app.include_router(followups.router, prefix="/api")
app.include_router(reviews.router, prefix="/api")
app.include_router(referrals.router, prefix="/api")
app.include_router(intake.router, prefix="/api")
app.include_router(video_trailers.router, prefix="/api")
app.include_router(groups.router, prefix="/api")
app.include_router(news.router, prefix="/api")
app.include_router(consents.router, prefix="/api")


@app.get("/api/health")
async def health_check():
    """Health check endpoint."""
    return {
        "status": "ok",
        "app": APP_NAME,
        "version": APP_VERSION,
        "environment": settings.environment,
    }


# ── Jax uploader bridge ─────────────────────────────────────────────
# This domain (brantvale.com) still points at the old LeadForge service,
# whose SPA catch-all returns a blank page for /jax/upload. The real Jax
# web uploader lives on the intakeai service. Bounce there so the short
# brantvale.com/jax/upload address lands on the working uploader.
JAX_BASE = "https://intakeai-production.up.railway.app"


@app.get("/")
async def landing_page():
    """Serve the React SPA landing page."""
    file_path = os.path.join(FRONTEND_DIR, "index.html")
    if os.path.exists(file_path):
        return FileResponse(file_path, headers={"Cache-Control": "no-cache, no-store, must-revalidate"})
    landing_file = os.path.join(os.path.dirname(__file__), "landing.html")
    return FileResponse(landing_file, media_type="text/html", headers={"Cache-Control": "no-cache, no-store, must-revalidate"})


@app.get("/jax")
@app.get("/jax/")
async def jax_landing_bridge():
    """Bridge to Jax landing on intakeai (kept for backward compat)."""
    from fastapi.responses import RedirectResponse
    return RedirectResponse(url=f"{JAX_BASE}/jax", status_code=307)


@app.get("/hub")
@app.get("/hub/")
@app.get("/jax/home")
@app.get("/jax/home/")
async def jax_hub_bridge():
    """The contributor hub (upload, record, write, about me, my data)."""
    from fastapi.responses import RedirectResponse
    return RedirectResponse(url=f"{JAX_BASE}/jax/home", status_code=307)


@app.get("/jax/upload")
@app.get("/jax/upload/")
@app.get("/upload")
@app.get("/upload/")
async def jax_upload_bridge():
    """Redirect to the live Jax web uploader on the intakeai service."""
    from fastapi.responses import RedirectResponse
    return RedirectResponse(url=f"{JAX_BASE}/jax/upload", status_code=307)


@app.get("/jax/data")
@app.get("/jax/data/")
@app.get("/data")
@app.get("/data/")
async def jax_data_bridge():
    """Redirect to the live Jax 'see your data' page on the intakeai service."""
    from fastapi.responses import RedirectResponse
    return RedirectResponse(url=f"{JAX_BASE}/jax/data", status_code=307)


@app.get("/jax/export")
@app.get("/jax/export/")
@app.get("/export")
@app.get("/export/")
async def jax_export_bridge():
    """Redirect to the live Jax 'download your set' page on the intakeai service."""
    from fastapi.responses import RedirectResponse
    return RedirectResponse(url=f"{JAX_BASE}/jax/export", status_code=307)


@app.get("/jax/all")
@app.get("/jax/all/")
@app.get("/all")
@app.get("/all/")
async def jax_all_bridge():
    """Redirect to the live Jax 'everything stored' overview on the intakeai service."""
    from fastapi.responses import RedirectResponse
    return RedirectResponse(url=f"{JAX_BASE}/jax/all", status_code=307)


@app.get("/jax/write")
@app.get("/jax/write/")
@app.get("/write")
@app.get("/write/")
async def jax_write_bridge():
    """Redirect to the live Jax 'write/talk' page on the intakeai service."""
    from fastapi.responses import RedirectResponse
    return RedirectResponse(url=f"{JAX_BASE}/jax/write", status_code=307)


@app.get("/jax/me")
@app.get("/jax/me/")
@app.get("/me")
@app.get("/me/")
async def jax_me_bridge():
    """Redirect to the live Jax 'about me' profile page on the intakeai service."""
    from fastapi.responses import RedirectResponse
    return RedirectResponse(url=f"{JAX_BASE}/jax/me", status_code=307)


@app.get("/jax/voice")
@app.get("/jax/voice/")
@app.get("/voice")
@app.get("/voice/")
async def jax_voice_bridge():
    """Redirect to the live Jax voice recorder on the intakeai service."""
    from fastapi.responses import RedirectResponse
    return RedirectResponse(url=f"{JAX_BASE}/jax/voice", status_code=307)


# Legal pages: Brantvale's own privacy policy, terms and SMS policy. The text
# lives on the intakeai service, but brantvale.com shows it itself (fetched and
# served here) so the address bar always says brantvale.com, never the old
# intakeai name. Falls back to a redirect only if that service can't be reached.
async def _legal_page(path: str):
    import httpx
    from fastapi.responses import HTMLResponse, RedirectResponse
    try:
        async with httpx.AsyncClient(timeout=10, follow_redirects=True) as client:
            r = await client.get(f"{JAX_BASE}{path}")
        if r.status_code == 200:
            return HTMLResponse(r.text, headers={"Cache-Control": "public, max-age=300"})
    except Exception as e:  # noqa: BLE001
        logger.warning("legal page fetch failed for %s: %s", path, e)
    return RedirectResponse(url=f"{JAX_BASE}{path}", status_code=307)


@app.get("/policy")
@app.get("/policy/")
@app.get("/privacy")
@app.get("/privacy/")
@app.get("/jax/privacy")
async def legal_policy():
    """Brantvale privacy policy (covers the Jax app too)."""
    return await _legal_page("/policy")


@app.get("/terms")
@app.get("/terms/")
async def legal_terms():
    """Brantvale terms of service."""
    return await _legal_page("/terms")


@app.get("/sms-consent")
@app.get("/sms-consent/")
@app.get("/messaging-policy")
@app.get("/messaging-policy/")
async def legal_sms():
    """Brantvale SMS / messaging policy."""
    return await _legal_page("/sms-consent")


@app.get("/knox")
@app.get("/knox/")
async def jax_knox_bridge():
    """Knox number generator (owner tool) lives on the intakeai service."""
    from fastapi.responses import RedirectResponse
    return RedirectResponse(url=f"{JAX_BASE}/knox", status_code=307)


@app.get("/k/{code}")
async def jax_knox_lookup_bridge(code: str):
    """Public Knox lookup — what a scanned barcode resolves to."""
    from fastapi.responses import RedirectResponse
    return RedirectResponse(url=f"{JAX_BASE}/k/{code}", status_code=307)


# ── Static Files (Serves Built Frontend) ────────────────────────────
if os.path.isdir(FRONTEND_DIR):
    app.mount("/assets", StaticFiles(directory=os.path.join(FRONTEND_DIR, "assets")), name="assets")
    covers_dir = os.path.join(FRONTEND_DIR, "covers")
    if os.path.isdir(covers_dir):
        app.mount("/covers", StaticFiles(directory=covers_dir), name="covers")

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        """Serve the frontend SPA for all non-API routes."""
        from fastapi.responses import RedirectResponse
        # Block signup page — redirect to home
        if full_path in ("auth/signup", "auth/signup/"):
            return RedirectResponse(url="/", status_code=302)
        file_path = os.path.join(FRONTEND_DIR, "index.html")
        if os.path.exists(file_path):
            return FileResponse(file_path, headers={"Cache-Control": "no-cache, no-store, must-revalidate"})
        return {"error": "Frontend not built yet. Run: cd frontend && npm run build"}