import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import health, products
from app.startup import init_db

logging.basicConfig(
  level=logging.INFO,
  format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger(__name__)
settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
  logger.info("Starting %s v%s", settings.app_name, settings.app_version)
  init_db()
  yield
  logger.info("Shutting down %s", settings.app_name)


app = FastAPI(
  title=settings.app_name,
  version=settings.app_version,
  lifespan=lifespan,
)

app.add_middleware(
  CORSMiddleware,
  allow_origins=settings.cors_origins,
  allow_credentials=True,
  allow_methods=["*"],
  allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(products.router, prefix=settings.api_prefix)

# Legacy routes (backward compatible with existing frontend)
app.include_router(products.router, prefix="", include_in_schema=False)

@app.get("/")
def root():
  return {
    "message": settings.app_name,
    "version": settings.app_version,
    "docs": "/docs",
    "health": "/health",
    "api": settings.api_prefix,
  }
