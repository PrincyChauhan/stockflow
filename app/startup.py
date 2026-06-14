import logging

from sqlalchemy import inspect, text

from app.config import get_settings
from app.database import SessionLocal, engine
from app.database_model import Base, Product
from app.models import Product as ProductSchema

logger = logging.getLogger(__name__)
settings = get_settings()

SEED_PRODUCTS = [
  ProductSchema(
    id=1,
    name="Laptop",
    description="A high-performance laptop",
    price=999.99,
    quantity=10,
    category="Electronics",
  ),
  ProductSchema(
    id=2,
    name="Smartphone",
    description="A latest model smartphone",
    price=499.99,
    quantity=20,
    category="Electronics",
  ),
  ProductSchema(
    id=3,
    name="Headphones",
    description="Noise-cancelling headphones",
    price=199.99,
    quantity=15,
    category="Electronics",
  ),
]


def migrate_db() -> None:
  inspector = inspect(engine)
  if "product" not in inspector.get_table_names():
    return

  columns = {column["name"] for column in inspector.get_columns("product")}
  db = SessionLocal()
  try:
    if "category" not in columns:
      db.execute(
        text("ALTER TABLE product ADD COLUMN category VARCHAR(50) DEFAULT 'General'")
      )
    if "created_at" not in columns:
      db.execute(
        text(
          "ALTER TABLE product ADD COLUMN created_at "
          "DATETIME DEFAULT CURRENT_TIMESTAMP"
        )
      )
    if "updated_at" not in columns:
      db.execute(
        text(
          "ALTER TABLE product ADD COLUMN updated_at "
          "DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"
        )
      )
    db.commit()
  finally:
    db.close()


def sync_id_sequence(db) -> None:
  next_id = db.execute(text("SELECT COALESCE(MAX(id), 0) + 1 FROM product")).scalar()
  db.execute(text(f"ALTER TABLE product AUTO_INCREMENT = {next_id}"))


def init_db() -> None:
  Base.metadata.create_all(bind=engine)
  migrate_db()
  db = SessionLocal()
  try:
    count = db.query(Product).count()
    if count == 0 and settings.seed_on_empty:
      logger.info("Seeding demo products")
      for product in SEED_PRODUCTS:
        data = product.model_dump(exclude={"created_at", "updated_at"})
        db.add(Product(**data))
      db.commit()
    sync_id_sequence(db)
    db.commit()
    logger.info("Database ready (%s products)", db.query(Product).count())
  finally:
    db.close()
