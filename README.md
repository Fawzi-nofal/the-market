# 🛒 The Market — Multilingual Grocery Platform

Full-stack grocery platform: NestJS API + Next.js frontend + PostgreSQL + Redis, all in Docker.

## Quick Start

```bash
# 1. Copy env (defaults work for local dev)
cp .env.example .env

# 2. Build & start everything
docker compose up -d --build

# 3. Wait ~60s for DB init + API boot, then open:
#    Store:   http://localhost:3001
#    API:     http://localhost:3000/api
#    Swagger: http://localhost:3000/api/docs
```

## Demo Login
| Email | Password | Role |
|-------|----------|------|
| admin@market.com | Admin1234! | Super Admin |
| Register any email | min 8 chars | Customer |

## Pages
| URL | Description |
|-----|-------------|
| `/`  | Homepage — product grid, categories, search |
| `/cart` | Cart with coupon (try `SAVE10`, `FRESH`, `WELCOME`) |
| `/login` | Login / Register |
| `/account` | Orders, loyalty points |
| `/admin` | Admin dashboard (admins only) — metrics, orders, inventory, users |

## Languages
Switch with the EN / עב / عر buttons in the header. Full RTL for Hebrew and Arabic.

## API Endpoints
```
POST /api/auth/register       Register
POST /api/auth/login          Login → JWT + refresh token
POST /api/auth/refresh        Refresh access token
POST /api/auth/logout         Logout

GET  /api/products            List products (category, price, organic filters)
GET  /api/products/search?q=  Search products
GET  /api/products/categories All categories

GET  /api/cart                Get cart (Redis)
POST /api/cart/items          Add item
PATCH /api/cart/items/:id     Update qty
DELETE /api/cart/items/:id    Remove item

POST /api/orders              Place order (JWT required)
GET  /api/orders              My orders
POST /api/coupons/validate    Validate coupon code

GET  /api/admin/metrics       Sales dashboard (admin)
GET  /api/admin/orders        All orders (admin)
GET  /api/admin/inventory     Stock levels (admin)
GET  /api/admin/users         All users (admin)

GET  /api/health              Health check
```

## Useful Commands
```bash
docker compose logs -f api        # API logs
docker compose logs -f frontend   # Frontend logs
docker compose ps                 # Status
docker compose down               # Stop
docker compose down -v            # Stop + delete DB data
docker compose up -d --build api  # Rebuild API only
```

## Stack
- **Backend**: NestJS + TypeORM + PostgreSQL + Redis + JWT
- **Frontend**: Next.js 13 + React Query + Zustand + i18next
- **Infra**: Docker Compose (no external services needed)
