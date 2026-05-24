<div align="center">

# MeshHawk

**Local-first WiFi mesh-network detector and analyzer.**

[![Python](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.118-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Tailwind](https://img.shields.io/badge/Tailwind-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Postgres](https://img.shields.io/badge/Postgres-18-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-8-DC382D?logo=redis&logoColor=white)](https://redis.io/)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](#license)

Drop in any `.pcap` / `.pcapng`. MeshHawk reconstructs the 802.11 topology,
scores every connected component for "mesh-ness", and gives you a live,
animated map of who's really talking to whom — without a single byte leaving
your machine.

</div>

---

## Why

The original MeshHawk (2023) was a hackathon-era prototype: hard-coded
Firebase keys, SSH-into-a-Pi scanning, bash + ettercap attack scripts, three
lockfiles, no tests, dead code on every page. v2 is a from-scratch rewrite
focused on running **completely locally** on a single machine with
production-grade tooling.

| Concern | v1 (2023) | v2 (2026) |
|---|---|---|
| Backend | FastAPI + pyrebase + leaked Firebase keys | FastAPI 0.118 + SQLAlchemy 2 (async) + JWT + Argon2id |
| Packet parsing | pyshark (tshark subprocess) | scapy (pure Python, no subprocess) |
| Queue | `BackgroundTasks` | **ARQ on Redis** (durable, retries, observable) |
| Database | None (lost on restart) | **Postgres 18** with proper indexes & check constraints |
| Frontend | React 18 + Vite 4 + Highcharts + jotai | React 19 + Vite 8 + Tailwind 4 + shadcn/ui + React Flow + Recharts |
| Live capture | SSH to a Pi at `192.168.1.1` with hardcoded password | Local scapy with capability auto-detection |
| Attack mode | Stubs around `ettercap`/`airgeddon`/`aireplay-ng` | Removed (purely defensive now) |
| Auth | Decorative (routes commented out) | Real (JWT access + refresh, OAuth2 password flow) |
| Tests | None | pytest + 12 unit tests + manual E2E smoke |
| Tooling | Three lockfiles, no Makefile | uv, biome, ruff, single Makefile |

---

## Architecture

```
                  ┌─────────────────────────┐
                  │   React 19 + Vite 8     │
                  │   (apps/web, :5173)     │
                  └────────────┬────────────┘
                               │  JWT (Bearer)
                               ▼
                  ┌─────────────────────────┐
                  │   FastAPI 0.118         │
                  │   (apps/api, :8000)     │
                  │                         │
                  │  /auth  /captures       │
                  │  /analyses  /live       │
                  │  /system                │
                  └─────┬──────────────┬────┘
                        │              │
       SQLAlchemy async │              │ ARQ enqueue
                        ▼              ▼
                  ┌──────────┐   ┌──────────┐
                  │ Postgres │   │  Redis   │
                  │   :5432  │   │   :6379  │
                  └──────────┘   └────┬─────┘
                                      │ pop job
                                      ▼
                  ┌─────────────────────────┐
                  │   ARQ worker            │
                  │   (analyze_capture)     │
                  │                         │
                  │   scapy  → networkx     │
                  │   → vendor cache        │
                  │   → Postgres            │
                  └─────────────────────────┘
```

**Analysis pipeline (per capture):**

1. **Upload** — multipart `pcap` (+ optional airodump `csv`) lands in
   `MESHHAWK_UPLOAD_DIR`. The API returns `201` with status `pending` and
   enqueues `analyze_capture(capture_id)` to Redis.
2. **Parse** — scapy walks the pcap, keeps only QoS-data frames
   (`type == 2 && Dot11QoS present`), resolves source/dest/BSSID per the
   `to_ds` / `from_ds` flags, filters broadcast/null/multicast MACs.
3. **Graph** — every unique `(src, dst)` becomes a directed edge in a
   `networkx.DiGraph`. Components are extracted via
   `weakly_connected_components`.
4. **Score** — per component: density, undirected diameter, and the
   mesh heuristic (`every node has degree ≥ 0.7 × (n − 1)`).
5. **Enrich** — first 3 MAC octets (OUI) → vendor via `api.macvendors.com`,
   cached on disk in the `mac_vendors` table.
6. **Persist** — full result lands in `analyses.result` (JSONB, GIN-indexed),
   capture status flips to `ready`, frontend's React Query auto-refetches.

---

## Quickstart

### Prerequisites

| Tool | Version | Install |
|---|---|---|
| Docker | 27+ | https://docs.docker.com/engine/install/ |
| Python | 3.13 | system / [pyenv](https://github.com/pyenv/pyenv) |
| uv | 0.5+ | `curl -LsSf https://astral.sh/uv/install.sh \| sh` |
| Node | 22+ LTS (24 tested) | [nvm](https://github.com/nvm-sh/nvm) recommended |
| Bun **or** pnpm **or** npm | latest | `npm i -g bun pnpm` (Makefile auto-detects) |

Verify with:

```bash
make doctor
```

### First run

```bash
make setup            # .env, deps, postgres+redis, migrations, demo user
make dev              # API (:8000) + worker + web (:5173)
```

Then open **http://localhost:5173** and sign in:

```
demo@meshhawk.dev / meshhawk
```

That's it. Drop in a `.pcap` and watch the topology render.

---

## Makefile reference

```
make help                   # show all targets (color-coded)

# Setup
make setup                  # one-shot first-run (env + deps + db + seed)
make env                    # copy .env.example → .env if missing
make doctor                 # verify toolchain (uv, docker, node/bun)

# Dev
make dev                    # api + worker + web concurrently
make api.dev                # uvicorn only
make worker.dev             # ARQ worker only (auto-reload)
make web.dev                # Vite only

# Install / Upgrade
make install                # api + web deps
make upgrade                # bump everything to latest allowed
make api.upgrade            # uv lock --upgrade + sync
make web.upgrade            # bun/pnpm/npm update
make web.upgrade.latest     # rewrites package.json to absolute latest
make web.outdated           # what's behind

# Services / DB
make services.up            # postgres + redis (docker compose)
make services.down
make services.reset         # wipe volumes, migrate, seed
make db.migrate             # alembic upgrade head
make db.revision m="..."    # generate a new migration
make db.seed                # demo user
make db.shell               # psql

# Quality
make lint                   # ruff + biome
make fmt                    # ruff format + biome write
make test                   # pytest

# Build
make build                  # api wheel + web dist
```

---

## Repo layout

```
meshhawk/
├── apps/
│   ├── api/                              # FastAPI service
│   │   ├── alembic/
│   │   │   ├── env.py
│   │   │   └── versions/0001_initial.py
│   │   ├── src/meshhawk/
│   │   │   ├── main.py                   # app factory + lifespan + exc handlers
│   │   │   ├── config.py                 # pydantic-settings (MESHHAWK_ env vars)
│   │   │   ├── db.py                     # async engine, sessionmaker, deps
│   │   │   ├── core/
│   │   │   │   ├── security.py           # argon2id + JWT access/refresh
│   │   │   │   ├── exceptions.py         # domain errors → HTTP envelopes
│   │   │   │   └── logging.py            # structlog
│   │   │   ├── models/                   # SQLAlchemy ORM (User, Capture, Analysis, MacVendor)
│   │   │   ├── schemas/                  # Pydantic request/response DTOs
│   │   │   ├── repos/                    # repository pattern (DRY query layer)
│   │   │   ├── services/
│   │   │   │   ├── pcap_parser.py        # scapy → PcapStats
│   │   │   │   ├── csv_parser.py         # airodump CSV → two sections
│   │   │   │   ├── graph_analyzer.py     # networkx → GraphMetrics
│   │   │   │   ├── mac_vendor.py         # OUI lookup w/ on-disk cache
│   │   │   │   ├── live_capture.py       # scapy live + capability detection
│   │   │   │   ├── storage.py            # safe file uploads
│   │   │   │   └── analysis_pipeline.py  # orchestrates parser → graph → vendor
│   │   │   ├── queue/                    # ARQ worker settings + Redis pool
│   │   │   ├── tasks/                    # ARQ task functions
│   │   │   ├── api/
│   │   │   │   ├── deps.py               # Annotated deps for FastAPI
│   │   │   │   ├── router.py             # /api/v1 root
│   │   │   │   └── routes/               # auth, captures, analyses, live, system
│   │   │   └── scripts/seed.py
│   │   ├── tests/                        # pytest (unit + async)
│   │   ├── alembic.ini
│   │   └── pyproject.toml                # uv-managed
│   │
│   └── web/                              # Vite + React 19
│       ├── src/
│       │   ├── main.tsx, router.tsx
│       │   ├── index.css                 # Tailwind 4 + Mesh Aurora tokens
│       │   ├── lib/                      # api client, queryClient, types, utils
│       │   ├── stores/                   # zustand (auth, theme)
│       │   ├── hooks/                    # TanStack Query hooks
│       │   ├── components/
│       │   │   ├── ui/                   # shadcn primitives (button, card, …)
│       │   │   ├── layout/               # AuroraBackground, Navbar, ThemeToggle, …
│       │   │   ├── network/              # NetworkGraph (React Flow), ComponentCard
│       │   │   ├── viz/                  # PowerChart (Recharts)
│       │   │   └── common/               # StatCard, StatusPill, EmptyState
│       │   └── features/                 # one folder per page-flow
│       │       ├── auth/   home/  captures/  analysis/  live/  system/
│       ├── package.json
│       ├── vite.config.ts, tsconfig*.json, biome.json, components.json
│
├── docker/postgres/init.sql              # citext + pgcrypto extensions
├── docker-compose.yml                    # postgres:18-alpine + redis:8-alpine
├── Makefile
├── .env.example
└── README.md
```

---

## Database

Migrations are managed by Alembic (`apps/api/alembic/`). Four tables:

| Table | Notes |
|---|---|
| `users` | `CITEXT` email (case-insensitive unique), Argon2id hash, `last_login_at`, composite index on `(is_active, created_at)` |
| `captures` | Per-user pcap metadata; composite indexes on `(user_id, created_at DESC)` and `(user_id, status)`; FK cascade |
| `analyses` | One-to-one with `captures` (unique `capture_id`), aggregate stats + `JSONB result` with **GIN index**, check-constraint `mesh_component_count ≤ component_count` |
| `mac_vendors` | OUI → vendor cache, primary key `oui CHAR(6)` with regex check `^[0-9a-f]{6}$` |

Every table uses UUID PKs (`gen_random_uuid()` via `pgcrypto`), timezone-aware
timestamps with `server_default now()`, and predictable constraint names via
`MetaData(naming_convention=…)` so Alembic autogen stays clean.

---

## API surface

Base path: `/api/v1`. OpenAPI docs at `http://localhost:8000/docs`.

### Auth

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/auth/signup` | Create user |
| `POST` | `/auth/login` | JSON body → `{ access_token, refresh_token }` |
| `POST` | `/auth/token` | OAuth2 password-flow (for /docs "Authorize") |
| `POST` | `/auth/refresh` | Refresh access token |
| `GET` | `/auth/me` | Current user |

### Captures

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/captures` | Paginated list (most recent first) |
| `POST` | `/captures` | Multipart upload (`pcap` required, `csv` optional) — enqueues analysis |
| `GET` | `/captures/{id}` | Single capture (incl. status) |
| `DELETE` | `/captures/{id}` | Removes capture + files + analysis |
| `GET` | `/captures/{id}/file` | Download original pcap |
| `GET` | `/captures/{id}/csv` | Download attached CSV (if any) |

### Analyses

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/analyses/by-capture/{id}` | Full graph result (`404` until ready) |
| `POST` | `/analyses/by-capture/{id}/rerun` | Re-queue analysis (`202`) |

### Live capture

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/live/capabilities` | Tells the UI whether to show the live-scan toggle, and why not if not |
| `POST` | `/live/captures` | Sniff `{ interface, duration_seconds }` and queue analysis |

### System

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/system/health` | Returns version + DB connectivity |

All errors return a consistent envelope:

```json
{ "error": { "code": "invalid_credentials", "message": "Invalid email or password." } }
```

---

## Environment

Defaults in `.env.example` work as-is for local dev. Override anything via
process env or `.env`:

```env
MESHHAWK_ENV=development                                    # development | production | test
MESHHAWK_DATABASE_URL=postgresql+asyncpg://…/meshhawk
MESHHAWK_REDIS_URL=redis://localhost:6379/0
MESHHAWK_JWT_SECRET=...long-random...
MESHHAWK_ACCESS_TOKEN_TTL_MIN=60
MESHHAWK_REFRESH_TOKEN_TTL_DAYS=14
MESHHAWK_CORS_ORIGINS=http://localhost:5173                 # comma-separated
MESHHAWK_UPLOAD_DIR=./.data/uploads
MESHHAWK_MAX_UPLOAD_MB=200
MESHHAWK_DEMO_USER_EMAIL=demo@meshhawk.dev
MESHHAWK_DEMO_USER_PASSWORD=meshhawk

VITE_API_BASE_URL=http://localhost:8000
```

---

## Frontend

- **Vite 8 + React 19 + TypeScript 6** with strict mode
- **Tailwind v4** (CSS-first config, no `tailwind.config.js`) — see
  [src/index.css](apps/web/src/index.css) for the **Mesh Aurora** design tokens
  (midnight base, electric cyan primary, violet secondary, lime "mesh" accent,
  full light + dark variants)
- **shadcn/ui** primitives, Radix under the hood
- **TanStack Query v5** for server state (smart polling: rows refresh every
  1.2 s while `analyzing`, then back off to 30 s)
- **Zustand** for the bits of client state (auth + theme), both `persist`-ed
- **React Router v7**
- **React Flow** (`@xyflow/react`) for the network graph; **Recharts** for
  power bars
- **Motion** (formerly Framer Motion) for page transitions, hero, status
  ripples
- **Biome** for lint + format

The whole UI is responsive (mobile-first breakpoints throughout) and supports
**Light / Dark / System** via the navbar toggle.

---

## Live capture

The `/live/capabilities` route does runtime detection:

- POSIX check
- `ip` or `iw` in `PATH`
- At least one interface with `/sys/class/net/<iface>/type == 803` (monitor)
- `geteuid() == 0`

When all pass, the UI lights up `LiveScanPage` with the detected interfaces
and a duration slider. Otherwise we render the reason inline ("No interface in
monitor mode…", "Live capture requires root…").

To enable, put your card in monitor mode and run the API with sudo:

```bash
sudo airmon-ng start wlan0
sudo -E uv run uvicorn meshhawk.main:app --reload
```

---

## Testing

```bash
make test                            # apps/api: pytest -q
```

Currently 12 unit tests covering:

- `graph_analyzer` — empty graph, multi-component, triangle is mesh,
  single-edge is not, threshold validation
- `csv_parser` — both airodump sections, empty input, single-section
- `core.security` — password roundtrip, access/refresh roundtrip, type
  validation, tampered token rejection

E2E smoke (manual): the full upload→worker→analyze→result loop is validated
with a synthetic 4-MAC mesh pcap — see the bottom of the
[development notes](#development-notes).

---

## Demo data

`make db.seed` (idempotent) creates:

- `demo@meshhawk.dev` / `meshhawk` (superuser)

Wipe and re-seed:

```bash
make services.reset    # nukes Postgres + Redis volumes, re-runs migrations + seed
```

---

## Tech choices, in one sentence each

- **uv** over pip/poetry: ~10× faster, single binary, native lockfile.
- **scapy** over pyshark: pure Python, no tshark subprocess, identical accuracy.
- **ARQ** over Celery: async-native (matches FastAPI mental model),
  Redis-backed, durable, observable, light.
- **Postgres 18** with `CITEXT` + `JSONB` + `GIN`: case-insensitive emails for
  free, queryable analysis results.
- **Argon2id** over bcrypt: winner of the 2015 PHC, memory-hard.
- **React 19 + Tailwind v4** with **shadcn/ui**: industry-recognized, you own
  the component code, zero runtime UI library bloat.
- **React Flow** over Highcharts: MIT-licensed (Highcharts is commercial),
  purpose-built for node-edge layouts, beautiful out of the box.
- **TanStack Query** over Redux/SWR: server-state is the bulk of the
  complexity, this kills it without ceremony.

---

## Development notes

A fast-loop dev session looks like:

```bash
make services.up                          # postgres + redis (background)
make -j 3 api.dev worker.dev web.dev      # all three, auto-reload
```

API auto-reloads on edits via uvicorn `--reload`. The ARQ worker auto-reloads
via `arq --watch src`. Vite is HMR.

`make db.revision m="add foo column"` autogenerates a migration. Always
inspect the diff before committing.

To verify the full pipeline locally without a real capture, generate a
synthetic one:

```python
# tests/gen_synth.py
from scapy.all import wrpcap
from scapy.layers.dot11 import Dot11, Dot11QoS, RadioTap

bssid = "00:11:22:33:44:55"
macs = ["aa:bb:cc:dd:ee:01", "aa:bb:cc:dd:ee:02",
        "aa:bb:cc:dd:ee:03", "aa:bb:cc:dd:ee:04"]
packets = []
for i, a in enumerate(macs):
    for b in macs[i + 1:]:
        for src, dst in ((a, b), (b, a)):
            packets.append(
                RadioTap() / Dot11(type=2, subtype=8, addr1=dst, addr2=src, addr3=bssid)
                / Dot11QoS() / b"x"
            )
wrpcap("/tmp/full-mesh.pcap", packets)
```

Upload through the UI; analysis should return `is_mesh: true` with density
1.0.

---

## License

MIT. See `pyproject.toml`. Original v1 contributors are credited in
`AUTHORS` (Akshat Pandey, Sanskar Dwivedi, Yash Sakre, Ranjit Ranjan,
Jayash Tripathi, Poorva Diwan).
