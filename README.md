# StockFlow

A full-stack inventory management app for tracking products, stock levels, and catalog value. Built with **FastAPI**, **PostgreSQL**, and **React**.

![Python](https://img.shields.io/badge/Python-3.9+-blue)
![FastAPI](https://img.shields.io/badge/FastAPI-0.128-green)
![React](https://img.shields.io/badge/React-18-61dafb)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791)

## Features

- **Product CRUD** — create, read, update, and delete products
- **Auto-increment IDs** — no manual ID entry required
- **Categories** — Electronics, Clothing, Food, Books, General
- **Stock management** — quick +/- adjustments from the catalog
- **Search & filters** — by name, description, category, or low stock
- **Dashboard stats** — inventory value, low stock, out-of-stock counts
- **Grid & list views** — switch catalog layout
- **CSV export** — download your catalog
- **Dark / light theme**
- **Pagination** — server-side product listing
- **Health check** — `/health` endpoint for monitoring

## Tech Stack

| Layer      | Technology                          |
|------------|-------------------------------------|
| Backend    | FastAPI, SQLAlchemy, Pydantic       |
| Database   | PostgreSQL                          |
| Frontend   | React, Axios                        |
| Server     | Uvicorn                             |

## Project Structure

```
fastapi-demo/
├── app/
│   ├── main.py              # FastAPI app & middleware
│   ├── config.py            # Environment settings
│   ├── database.py          # DB engine & session
│   ├── database_model.py    # SQLAlchemy models
│   ├── models.py            # Pydantic schemas
│   ├── startup.py           # Migrations & seed data
│   ├── deps.py              # Shared dependencies
│   └── routers/
│       ├── health.py        # Health check
│       └── products.py      # Product API routes
├── frontend/
│   ├── src/
│   │   ├── App.js           # Main React UI
│   │   └── App.css
│   └── public/
├── main.py                  # Uvicorn entry point
├── requirements.txt
├── .env.example
└── README.md
```

## Prerequisites

- **Python 3.9+**
- **Node.js 18+** and npm
- **PostgreSQL** running locally

## Getting Started

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd fastapi-demo
```

### 2. Set up the database

Create a PostgreSQL database:

```bash
createdb stockflow
```

Or with `psql`:

```sql
CREATE DATABASE stockflow;
```

### 3. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` if needed:

```env
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/stockflow
CORS_ORIGINS=http://localhost:3000
LOW_STOCK_THRESHOLD=5
SEED_ON_EMPTY=true
```

### 4. Start the backend

```bash
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

API runs at **http://localhost:8000**

- Swagger docs: http://localhost:8000/docs
- Health check: http://localhost:8000/health

### 5. Start the frontend

In a new terminal:

```bash
cd frontend
npm install
npm start
```

UI runs at **http://localhost:3000**

## API Reference

### Health

| Method | Endpoint   | Description              |
|--------|------------|--------------------------|
| GET    | `/health`  | API & database status    |

### Products

| Method | Endpoint                      | Description                    |
|--------|-------------------------------|--------------------------------|
| GET    | `/products`                   | List products (paginated)      |
| GET    | `/products/{id}`              | Get product by ID              |
| POST   | `/products`                   | Create product                 |
| PUT    | `/products/{id}`              | Update product                 |
| PATCH  | `/products/{id}/stock`        | Adjust stock (`{ "delta": 1 }`) |
| DELETE | `/products/{id}`              | Delete product                 |

### Other

| Method | Endpoint       | Description           |
|--------|----------------|-----------------------|
| GET    | `/stats`       | Dashboard analytics   |
| GET    | `/categories`  | List categories       |

All product routes are also available under `/api/v1/`.

### Query parameters (`GET /products`)

| Parameter   | Type    | Description                    |
|-------------|---------|--------------------------------|
| `category`  | string  | Filter by category             |
| `search`    | string  | Search name or description     |
| `low_stock` | boolean | Only items at or below threshold |
| `page`      | int     | Page number (default: 1)       |
| `page_size` | int     | Items per page (default: 100)  |

### Example: create a product

```bash
curl -X POST http://localhost:8000/products \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Wireless Mouse",
    "description": "Ergonomic Bluetooth mouse",
    "price": 29.99,
    "quantity": 50,
    "category": "Electronics"
  }'
```

## Environment Variables

| Variable              | Default                                              | Description                          |
|-----------------------|------------------------------------------------------|--------------------------------------|
| `DATABASE_URL`        | `postgresql://postgres:postgres@localhost:5432/stockflow` | PostgreSQL connection string    |
| `CORS_ORIGINS`        | `http://localhost:3000`                              | Allowed frontend origins (comma-separated) |
| `LOW_STOCK_THRESHOLD` | `5`                                                  | Quantity threshold for low-stock alerts |
| `SEED_ON_EMPTY`       | `true`                                               | Seed demo products on first run      |
