# Contributing Guidelines — Inventory Pro

Thank you for contributing to **Inventory Pro** (`payfast-<team-name>-devops`). Please follow these Git, Pull Request, and code quality standards across the team.

---

## 1. Branching Strategy

| Branch | Purpose | Rules |
| :--- | :--- | :--- |
| `main` | Production-ready stable code | **Never commit or push directly.** Merge only from `develop` or hotfix PRs after review & passing CI. |
| `develop` | Shared integration branch | All feature branches merge here via Pull Request. |
| `feature/inventory` | Products, categories, warehouses, stock & movements | Branch from `develop`. |
| `feature/suppliers` | Supplier profiles & purchase orders | Branch from `develop`. |
| `feature/sales` | Sales orders, stock deduction & cancellation | Branch from `develop`. |
| `feature/reports` | Analytics KPIs, charts, low-stock & top-product reports | Branch from `develop`. |
| `feature/devops` | Docker, Nginx, GitHub Actions CI/CD, documentation | Branch from `develop`. |

---

## 2. Standard Developer Workflow (Windows PowerShell)

1. Sync `develop` before starting work:
   ```powershell
   git checkout develop
   git pull origin develop
   ```
2. Switch to or create your feature branch:
   ```powershell
   git checkout -b feature/inventory
   ```
3. Implement changes with tests, verify locally, and stage files:
   ```powershell
   git status
   git add <changed-files>
   git commit -m "feat(inventory): add warehouse stock transfer endpoint"
   ```
4. Push your branch and open a Pull Request into `develop`:
   ```powershell
   git push -u origin feature/inventory
   ```

---

## 3. Commit Message Convention

Use clear, conventional commit messages:

- `feat(<scope>): ...` — new feature (e.g., `feat(sales): enforce atomic stock deduction`)
- `fix(<scope>): ...` — bug fix (e.g., `fix(reports): normalize decimal precision across DB backends`)
- `chore(<scope>): ...` — tooling, dependencies, config
- `ci(<scope>): ...` — GitHub Actions workflow updates
- `docs(<scope>): ...` — README, API docs, contributing guide
- `test(<scope>): ...` — unit or integration tests

---

## 4. Pull Request & Code Review Checklist

Before requesting a review from the Tech Lead or teammate:

- [ ] No secrets, `.env` files, personal access tokens, or passwords are committed.
- [ ] Backend checks pass:
  ```powershell
  cd backend
  .\.venv\Scripts\python.exe -m ruff check .
  .\.venv\Scripts\python.exe manage.py check
  .\.venv\Scripts\python.exe manage.py makemigrations --check --dry-run
  .\.venv\Scripts\python.exe -m pytest
  ```
- [ ] Frontend checks pass:
  ```powershell
  cd frontend
  npm run typecheck
  npm test
  npm run build
  ```
- [ ] Docker Compose validates cleanly (`docker compose config --quiet`).
- [ ] GitHub Actions CI workflow passes on the PR.
- [ ] At least one teammate / Tech Lead has reviewed and approved the PR before merging.

---

## 5. Security & Repository Hygiene

- Never share GitHub passwords or Personal Access Tokens (PATs).
- Use `gh auth login` (browser OAuth) or SSH keys for Git authentication.
- Do not modify repository permissions or invite collaborators without verified GitHub usernames and team confirmation.
- Keep `.venv/`, `node_modules/`, `dist/`, and `db.sqlite3` excluded via `.gitignore`.
