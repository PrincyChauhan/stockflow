from __future__ import annotations

import math
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database_model import Product as ProductORM
from app.deps import get_db
from app.models import (
  CATEGORIES,
  PaginatedProducts,
  Product,
  ProductCreate,
  ProductUpdate,
  StatsResponse,
  CategoryStat,
  StockAdjust,
)

router = APIRouter(tags=["products"])
settings = get_settings()


@router.get("/categories")
def get_categories():
  return CATEGORIES


@router.get("/stats", response_model=StatsResponse)
def get_stats(db: Session = Depends(get_db)):
  products = db.query(ProductORM).all()
  threshold = settings.low_stock_threshold

  if not products:
    return StatsResponse(
      total_products=0,
      inventory_value=0,
      low_stock_count=0,
      out_of_stock_count=0,
      avg_price=0,
      top_product=None,
      categories=[],
    )

  inventory_value = sum(p.price * p.quantity for p in products)
  low_stock = [p for p in products if 0 < p.quantity <= threshold]
  out_of_stock = [p for p in products if p.quantity == 0]
  top = max(products, key=lambda p: p.price * p.quantity)

  cat_map: dict[str, dict] = {}
  for p in products:
    cat = p.category or "General"
    if cat not in cat_map:
      cat_map[cat] = {"count": 0, "value": 0.0}
    cat_map[cat]["count"] += 1
    cat_map[cat]["value"] += p.price * p.quantity

  categories = [
    CategoryStat(name=k, count=v["count"], value=round(v["value"], 2))
    for k, v in sorted(cat_map.items(), key=lambda x: x[1]["value"], reverse=True)
  ]

  return StatsResponse(
    total_products=len(products),
    inventory_value=round(inventory_value, 2),
    low_stock_count=len(low_stock),
    out_of_stock_count=len(out_of_stock),
    avg_price=round(sum(p.price for p in products) / len(products), 2),
    top_product=top.name,
    categories=categories,
  )


@router.get("/products", response_model=PaginatedProducts)
def list_products(
  category: Optional[str] = None,
  search: Optional[str] = None,
  low_stock: bool = False,
  page: int = Query(1, ge=1),
  page_size: int = Query(100, ge=1, le=200),
  db: Session = Depends(get_db),
):
  query = db.query(ProductORM)
  if category:
    query = query.filter(ProductORM.category == category)
  if search:
    term = f"%{search.lower()}%"
    query = query.filter(
      or_(
        ProductORM.name.ilike(term),
        ProductORM.description.ilike(term),
      )
    )
  if low_stock:
    query = query.filter(ProductORM.quantity <= settings.low_stock_threshold)

  total = query.count()
  items = (
    query.order_by(ProductORM.id.desc())
    .offset((page - 1) * page_size)
    .limit(page_size)
    .all()
  )

  return PaginatedProducts(
    items=items,
    total=total,
    page=page,
    page_size=page_size,
    total_pages=max(1, math.ceil(total / page_size)),
  )


@router.get("/products/{product_id}", response_model=Product)
def get_product(product_id: int, db: Session = Depends(get_db)):
  product = db.query(ProductORM).filter(ProductORM.id == product_id).first()
  if not product:
    raise HTTPException(status_code=404, detail="Product not found")
  return product


@router.post("/products", response_model=Product, status_code=201)
def create_product(product: ProductCreate, db: Session = Depends(get_db)):
  db_product = ProductORM(**product.model_dump())
  db.add(db_product)
  db.commit()
  db.refresh(db_product)
  return db_product


@router.put("/products/{product_id}", response_model=Product)
def update_product(
  product_id: int,
  product: ProductUpdate,
  db: Session = Depends(get_db),
):
  db_product = db.query(ProductORM).filter(ProductORM.id == product_id).first()
  if not db_product:
    raise HTTPException(status_code=404, detail="Product not found")
  for key, value in product.model_dump().items():
    setattr(db_product, key, value)
  db.commit()
  db.refresh(db_product)
  return db_product


@router.patch("/products/{product_id}/stock", response_model=Product)
def adjust_stock(
  product_id: int,
  adjust: StockAdjust,
  db: Session = Depends(get_db),
):
  db_product = db.query(ProductORM).filter(ProductORM.id == product_id).first()
  if not db_product:
    raise HTTPException(status_code=404, detail="Product not found")
  new_qty = db_product.quantity + adjust.delta
  if new_qty < 0:
    raise HTTPException(status_code=400, detail="Quantity cannot go below zero")
  db_product.quantity = new_qty
  db.commit()
  db.refresh(db_product)
  return db_product


@router.delete("/products/{product_id}")
def delete_product(product_id: int, db: Session = Depends(get_db)):
  db_product = db.query(ProductORM).filter(ProductORM.id == product_id).first()
  if not db_product:
    raise HTTPException(status_code=404, detail="Product not found")
  db.delete(db_product)
  db.commit()
  return {"message": "Product deleted successfully"}
