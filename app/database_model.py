from datetime import datetime

from sqlalchemy import Column, DateTime, Float, Integer, String, func
from sqlalchemy.orm import declarative_base

Base = declarative_base()


class Product(Base):
  __tablename__ = "product"

  id = Column(Integer, primary_key=True, index=True, autoincrement=True)
  name = Column(String(200), index=True, nullable=False)
  description = Column(String(1000), nullable=False)
  price = Column(Float, nullable=False)
  quantity = Column(Integer, nullable=False, default=0)
  category = Column(String(50), index=True, default="General", nullable=False)
  created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
  updated_at = Column(
    DateTime(timezone=True),
    server_default=func.now(),
    onupdate=func.now(),
    nullable=False,
  )
