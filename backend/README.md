# QuitKind Backend

FastAPI backend for the Puffless private beta.

## Run Locally

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[dev]"
python -m alembic upgrade head
python -m uvicorn app.main:app --reload
```

Local development can still use SQLite for convenience.

For PostgreSQL:

1. Copy `.env.example` to `.env`
2. Set `DATABASE_URL`
3. Run `python -m alembic upgrade head`

## Useful Commands

```powershell
python -m pytest
python -m alembic current
python -m alembic upgrade head
```

## Production Notes

- `APP_ENV=production` rejects SQLite, wildcard CORS, and known development secrets.
- The deploy container runs `alembic upgrade head` before starting the API.
- Auth uses revocable server-side sessions backed by `user_sessions`.

## Product Safety Copy

- Never frame a slip as failure.
- Keep medical language conservative: Puffless is behavior support, not medical care.
- Treat craving and quitting data as sensitive.