from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.deps import get_db

router = APIRouter(tags=["health"])
settings = get_settings()


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
  db.execute(text("SELECT 1"))
  return {
    "status": "healthy",
    "app": settings.app_name,
    "version": settings.app_version,
    "database": "connected",
  }
