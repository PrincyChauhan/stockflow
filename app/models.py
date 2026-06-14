from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

CATEGORIES = ["Electronics", "Clothing", "Food", "Books", "General"]


class ProductCreate(BaseModel):
  name: str = Field(..., min_length=1, max_length=200)
  description: str = Field(..., min_length=1, max_length=1000)
  price: float = Field(..., gt=0)
  quantity: int = Field(..., ge=0)
  category: str = Field(default="General", max_length=50)

  @field_validator("category")
  @classmethod
  def validate_category(cls, v: str) -> str:
    if v not in CATEGORIES:
      raise ValueError(f"Category must be one of: {', '.join(CATEGORIES)}")
    return v


class ProductUpdate(ProductCreate):
  pass


class StockAdjust(BaseModel):
  delta: int = Field(..., description="Amount to add or subtract from quantity")


class Product(BaseModel):
  model_config = ConfigDict(from_attributes=True)

  id: int
  name: str
  description: str
  price: float
  quantity: int
  category: str = "General"
  created_at: Optional[datetime] = None
  updated_at: Optional[datetime] = None


class CategoryStat(BaseModel):
  name: str
  count: int
  value: float


class StatsResponse(BaseModel):
  total_products: int
  inventory_value: float
  low_stock_count: int
  out_of_stock_count: int
  avg_price: float
  top_product: Optional[str]
  categories: list[CategoryStat]


class PaginatedProducts(BaseModel):
  items: list[Product]
  total: int
  page: int
  page_size: int
  total_pages: int
