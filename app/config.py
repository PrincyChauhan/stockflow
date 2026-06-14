import os
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")


@lru_cache
def get_settings():
    return Settings()


class Settings:
  def __init__(self):
    self.database_url: str = os.getenv(
      "DATABASE_URL",
      "mysql+pymysql://root:root@localhost:3306/fastapi_demo",
    )
    self.cors_origins: list[str] = [
      o.strip()
      for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
      if o.strip()
    ]
    self.low_stock_threshold: int = int(os.getenv("LOW_STOCK_THRESHOLD", "5"))
    self.seed_on_empty: bool = os.getenv("SEED_ON_EMPTY", "true").lower() == "true"
    self.api_prefix: str = "/api/v1"
    self.app_name: str = "StockFlow"
    self.app_version: str = "3.0.0"
