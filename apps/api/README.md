# MeshHawk API

FastAPI service backing the MeshHawk app.

```bash
# install deps
uv sync

# run dev server
uv run uvicorn meshhawk.main:app --reload

# migrations
uv run alembic upgrade head
uv run alembic revision --autogenerate -m "message"

# tests
uv run pytest
```

See top-level [`Makefile`](../../Makefile) for the canonical commands.
