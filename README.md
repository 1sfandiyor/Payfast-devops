# Inventory Pro — Inventory & Sales Management System

Production-oriented Inventory, Warehouse, Supplier, Sales, and Business Analytics platform built for a university DevOps team project (`payfast-<team-name>-devops`).

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Backend** | Python 3.13, Django 5.2, Django REST Framework, SimpleJWT, drf-spectacular |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons |
| **Database** | PostgreSQL 16 (with SQLite test/local fallback option) |
| **Reverse Proxy & Web Server** | Nginx 1.27 |
| **Containerization** | Docker + Docker Compose |
| **CI/CD** | GitHub Actions (`.github/workflows/ci.yml`) |
| **Testing** | Pytest, pytest-django, Vitest, React Testing Library |

---

## Repository Structure

```text
payfast-<team-name>-devops/
├── backend/
│   ├── config/                     # Settings (base, local, prod, test), URLs, WSGI/ASGI
│   ├── apps/
│   │   ├── accounts/               # User, Role, JWT auth, RBAC permissions, seed_demo command
│   │   ├── common/                 # Shared TimeStampedModel base class
│   │   ├── inventory/              # Category, Product, Warehouse, Stock, StockMovement
│   │   ├── suppliers/              # Supplier, Purchase, PurchaseItem
│   │   ├── sales/                  # Sale, SaleItem (atomic stock deduction & cancellation)
│   │   └── reports/                # Dashboard KPIs, low-stock, top products, monthly sales
│   ├── entrypoint.sh
│   ├── manage.py
│   ├── pyproject.toml
│   ├── pytest.ini
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/                    # Typed HTTP client with JWT refresh + endpoint services
│   │   ├── components/             # Layout, StatCard, Modal, MonthlySalesChart, ProtectedRoute
│   │   ├── context/                # AuthContext
│   │   ├── pages/                  # Login, Dashboard, Products, Warehouses, Suppliers, Sales, Reports, Users
│   │   ├── types/                  # TypeScript API models
│   │   └── __tests__/              # Vitest + Testing Library unit tests
│   ├── package.json
│   └── vite.config.ts
├── docker/
│   ├── backend.Dockerfile
│   └── frontend.Dockerfile
├── nginx/
│   ├── default.conf                # Unified reverse proxy (/api, /admin, /static, /)
│   └── frontend.conf               # Frontend SPA fallback config
├── tests/
│   └── test_end_to_end_flows.py    # Cross-module supply chain -> sale -> reports lifecycle tests
├── .github/
│   └── workflows/
│       └── ci.yml                  # Automated lint, migration check, pytest, frontend build, Docker build
├── docker-compose.yml
├── .env.example
├── .dockerignore
├── .gitignore
├── CONTRIBUTING.md
└── README.md
```

---

## Database Schema & ER Diagram

All 12 core entities inherit `created_at` and `updated_at` timestamps (`TimeStampedModel`). Sales, purchase receiving, stock adjustments, and inter-warehouse transfers execute inside `transaction.atomic()` with row-level `select_for_update()` locking to prevent negative stock and race conditions.

```mermaid
erDiagram
    ROLE ||--o{ USER : "assigned to"
    CATEGORY ||--o{ PRODUCT : "groups"
    PRODUCT ||--o{ STOCK : "stored as"
    WAREHOUSE ||--o{ STOCK : "holds"
    PRODUCT ||--o{ STOCK_MOVEMENT : "audited in"
    WAREHOUSE ||--o{ STOCK_MOVEMENT : "source"
    USER ||--o{ STOCK_MOVEMENT : "performed by"
    SUPPLIER ||--o{ PURCHASE : "fulfills"
    WAREHOUSE ||--o{ PURCHASE : "receives"
    USER ||--o{ PURCHASE : "created by"
    PURCHASE ||--|{ PURCHASE_ITEM : "contains"
    PRODUCT ||--o{ PURCHASE_ITEM : "ordered"
    WAREHOUSE ||--o{ SALE : "dispatches"
    USER ||--o{ SALE : "sold by"
    SALE ||--|{ SALE_ITEM : "contains"
    PRODUCT ||--o{ SALE_ITEM : "sold"
```

### Role-Based Access Control (RBAC)

| Role | Capabilities |
| :--- | :--- |
| **ADMIN** | Full access including user/role management (`/api/v1/users/`), inventory, warehouses, suppliers, purchases, sales, cancellations, and reports. |
| **MANAGER** | Manage categories, products, warehouses, stock transfers/adjustments, suppliers, purchases, sales, and view full reports. |
| **EMPLOYEE** | View inventory, warehouses, and suppliers; create new sales and view sales/reports (cannot delete catalog items, cancel sales, or manage users). |

---

## REST API Documentation

Interactive OpenAPI / Swagger UI is available at:
- Swagger UI: `http://localhost/api/docs/` (or `http://127.0.0.1:8000/api/docs/` in local dev)
- OpenAPI Schema JSON/YAML: `/api/schema/`
- Health Check: `GET /api/health/`

| Module | Endpoint | Methods | Access |
| :--- | :--- | :--- | :--- |
| **Auth** | `/api/v1/auth/login/` | `POST` | Public (returns JWT pair + user profile) |
| **Auth** | `/api/v1/auth/refresh/` | `POST` | Public (refresh token) |
| **Auth** | `/api/v1/auth/logout/` | `POST` | Authenticated (blacklists refresh token) |
| **Auth** | `/api/v1/auth/me/` | `GET, PATCH` | Authenticated |
| **Users** | `/api/v1/users/`, `/api/v1/roles/` | `CRUD / GET` | `ADMIN` (roles readable by authenticated) |
| **Inventory** | `/api/v1/categories/`, `/api/v1/products/` | `GET, POST, PATCH, DELETE` | Read: All · Write: `ADMIN`, `MANAGER` |
| **Warehouses** | `/api/v1/warehouses/`, `/api/v1/stocks/` | `GET, POST, PATCH, DELETE` | Read: All · Write: `ADMIN`, `MANAGER` |
| **Stock Ops** | `/api/v1/stocks/adjust/`, `/api/v1/stocks/transfer/` | `POST` | `ADMIN`, `MANAGER` |
| **Movements** | `/api/v1/stock-movements/` | `GET` | Authenticated |
| **Suppliers** | `/api/v1/suppliers/` | `GET, POST, PATCH, DELETE` | Read: All · Write: `ADMIN`, `MANAGER` |
| **Purchases** | `/api/v1/purchases/`, `/api/v1/purchases/{id}/receive/`, `/cancel/` | `GET, POST` | Read: All · Write: `ADMIN`, `MANAGER` |
| **Sales** | `/api/v1/sales/`, `/api/v1/sales/{id}/cancel/` | `GET, POST` | Create: All · Cancel: `ADMIN`, `MANAGER` |
| **Reports** | `/api/v1/reports/overview/`, `/dashboard/`, `/low-stock/`, `/top-products/`, `/monthly-sales/` | `GET` | Authenticated |

---

## Environment Configuration

1. Copy `.env.example` to `.env` (never commit `.env` or real secrets):
   ```powershell
   Copy-Item .env.example .env
   ```
2. Update `DJANGO_SECRET_KEY`, `POSTGRES_PASSWORD`, and optional bootstrap admin values inside `.env` before running Docker in production mode.

---

## Docker & PostgreSQL Setup (Recommended)

Start the entire stack (**PostgreSQL + Django + React + Nginx**):

```powershell
docker compose up --build -d
```

Check running services and logs:

```powershell
docker compose ps
docker compose logs -f backend
```

Create an admin user (if not bootstrapped via `.env`) and optionally seed sample catalog data:

```powershell
docker compose exec backend python manage.py createsuperuser
docker compose exec backend python manage.py seed_demo --with-sample-catalog
```

Access the unified application through Nginx:
- **Web Dashboard:** `http://localhost`
- **API Docs (Swagger):** `http://localhost/api/docs/`
- **Health Check:** `http://localhost/api/health/`

Stop and remove containers:

```powershell
docker compose down
```

---

## Local Development Setup (Windows PowerShell)

### 1. Backend (Django + DRF)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:DJANGO_SETTINGS_MODULE="config.settings.local"
$env:USE_SQLITE="True"
python manage.py migrate
python manage.py seed_demo
python manage.py createsuperuser
python manage.py seed_demo --with-sample-catalog
python manage.py runserver
```

### 2. Frontend (React + Vite)

Open a second PowerShell terminal:

```powershell
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173` and proxies `/api/*` requests to `http://127.0.0.1:8000`.

---

## Running Automated Tests & Linters

### Backend (Ruff + Django Checks + Pytest + E2E)

```powershell
cd backend
.\.venv\Scripts\python.exe -m ruff check .
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py makemigrations --check --dry-run
.\.venv\Scripts\python.exe -m pytest
```

### Frontend (TypeScript + Vitest + Production Build)

```powershell
cd frontend
npm run typecheck
npm test
npm run build
```

---

## CI/CD Pipeline (GitHub Actions)

The workflow in [.github/workflows/ci.yml](.github/workflows/ci.yml) runs automatically on `push` (`main`, `develop`, `feature/**`) and `pull_request` (`main`, `develop`):

1. **`backend` job:** Spins up a `postgres:16-alpine` service container, installs Python 3.13 dependencies, runs `ruff check .`, `manage.py check`, `manage.py makemigrations --check --dry-run`, and executes the full `pytest` suite against PostgreSQL.
2. **`frontend` job:** Installs Node 24 dependencies via `npm ci`, runs TypeScript type-checking (`tsc --noEmit`), Vitest unit tests, and `vite build`.
3. **`docker` job:** Validates `docker compose config --quiet` and builds both `docker/backend.Dockerfile` and `docker/frontend.Dockerfile` after backend and frontend jobs succeed.

---

## Git Branching & Team Workflow

See [CONTRIBUTING.md](CONTRIBUTING.md) for full branch rules and Pull Request standards:

- `main` — stable, production-ready code (protected; merge only via approved PR)
- `develop` — team integration branch
- `feature/inventory` — products, categories, warehouses, stock transfers
- `feature/suppliers` — suppliers and purchase orders
- `feature/sales` — sales invoicing and atomic stock deduction
- `feature/reports` — analytics dashboard and reporting endpoints
- `feature/devops` — Docker, Nginx, GitHub Actions CI/CD, and documentation

---

## Final DevOps Project Demonstration Guide

1. **GitHub & CI/CD Walkthrough:** Show branches (`main`, `develop`, `feature/*`), an example Pull Request with review comments, and a green GitHub Actions run in `.github/workflows/ci.yml`.
2. **Container Stack Startup:** Run `docker compose up --build -d` and `docker compose ps` to prove PostgreSQL, Django, React, and Nginx containers are healthy.
3. **End-to-End Business Flow Demo:**
   - Sign in as Admin/Manager at `http://localhost`.
   - Create/view products and warehouses in **Inventory** and **Warehouses**.
   - Create and **Receive** a Purchase Order in **Suppliers** (observe stock increasing).
   - Transfer stock between warehouses and verify the audit trail in **Stock Movement History**.
   - Create a Sale in **Sales** (observe automatic stock deduction and total calculation).
   - Review real-time KPIs, monthly revenue chart, top products, and low-stock alerts in **Dashboard** and **Reports**.
4. **Live Swagger & Automated Tests:** Open `http://localhost/api/docs/` and run `pytest` and `npm test` to show automated verification.
