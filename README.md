# MeshHawk

MeshHawk finds Wi-Fi mesh networks in 802.11 packet captures. It is a local web app: upload a
`.pcap` or `.pcapng` file, or capture live from a card in monitor mode. It builds a graph of which
devices (MAC addresses) send data to each other, splits the graph into connected groups, and marks
each group as mesh or not mesh.

MeshHawk won KAVACH 2023, the Government of India's national cybersecurity hackathon, as a team
project (the six team members are listed under [Authors](#authors)). This repository holds the 2026
rewrite.

## Features

- Upload `.pcap`, `.pcapng` or `.cap` files (200 MB limit by default), optionally with an
  airodump-ng CSV.
- Live capture for 1 to 300 seconds from a monitor-mode interface. A switch in the navbar turns
  monitor mode on and off.
- For each connected group of devices: density, diameter, BSSIDs, the device list with vendor
  names, and a yes/no mesh flag.
- Interactive network graph (React Flow) and a signal-power chart from the airodump CSV.
- PDF report per capture.
- User accounts. Each user sees only their own captures.

## How it works

1. The API saves the file to `MESHHAWK_UPLOAD_DIR`, creates a capture row with status `pending`,
   and queues an `analyze_capture` job in Redis.
2. An ARQ worker (`apps/api/src/meshhawk/queue/worker.py`) reads the file with scapy. It keeps
   802.11 data frames that have a QoS header, resolves source and destination from the To DS and
   From DS flags, and drops broadcast, multicast and null addresses. Beacons and probe responses
   give the network names (ESSIDs).
3. Each unique (source, destination) pair becomes an edge in a NetworkX directed graph, and the
   graph is split into weakly connected components. Density is computed on each directed
   component, diameter on its undirected version.
4. Vendor names are looked up by MAC prefix and cached in the `mac_vendors` table (see
   [Privacy](#privacy)).
5. The result is stored as JSONB in `analyses.result`. The capture status becomes `ready`, or
   `failed` with an error message. The web app polls until then.

The mesh rule is `_is_mesh` in `apps/api/src/meshhawk/services/graph_analyzer.py`. It is a yes/no
test, not a score. A component is a mesh when both are true:

- it has at least 3 devices;
- in the undirected version of the component, every device has `degree >= 0.7 * (n - 1)`, where
  `n` is the number of devices and degree is the number of distinct neighbours.

Example: with 5 devices, every device needs at least 3 neighbours (0.7 * 4 = 2.8). The 0.7
threshold is the `GraphAnalyzer` default and is not exposed as a setting.

## Privacy

Capture files, parsing and analysis stay on your machine: files in `MESHHAWK_UPLOAD_DIR`, results
in your local PostgreSQL. Two things go over the internet:

- Vendor lookup. For each MAC prefix (OUI, the first 3 bytes of the address) not yet in the cache,
  the worker requests `https://api.macvendors.com/<oui>`. Full MAC addresses and capture contents
  are not sent.
- Fonts. The web UI loads Inter from rsms.me and Geist from fonts.bunny.net.

## Stack

- API and worker: Python 3.13, FastAPI, SQLAlchemy (async, asyncpg), Alembic, ARQ, scapy,
  NetworkX, and WeasyPrint with Jinja2 and matplotlib for the report. Managed with uv.
- Services: PostgreSQL 18 and Redis 8 in Docker Compose.
- Web: React 19, Vite, TypeScript, Tailwind CSS 4, shadcn/ui (Radix), TanStack Query, Zustand,
  React Router 7, React Flow, Recharts, Motion. Biome for lint and format.

## Requirements

- Docker with Compose
- Python 3.13 and [uv](https://docs.astral.sh/uv/)
- Node.js, plus bun, pnpm or npm (the Makefile uses the first one it finds, in that order)
- Pango, for the PDF report. On Debian or Ubuntu: `sudo apt install libpango-1.0-0 libpangoft2-1.0-0`
- Linux, for live capture only

`make doctor` checks for uv, Docker, the package manager and Pango.

## Quick start

```bash
make setup   # .env, dependencies, PostgreSQL and Redis, migrations, demo user
make dev     # API on :8000, worker, web app on :5173
```

`make dev` starts the API with `sudo -E` because live capture needs root, so sudo may ask for your
password.

Open http://localhost:5173 and sign in with the demo account `demo@meshhawk.dev` / `meshhawk`. The
OpenAPI docs are at http://localhost:8000/docs.

## Make targets

`make help` lists every target. The common ones:

| Target | What it does |
|---|---|
| `make setup` | First run: `.env`, dependencies, services, migrations, seed |
| `make dev` | API, worker and web app together |
| `make api.dev`, `make worker.dev`, `make web.dev` | One part only |
| `make services.up`, `make services.down` | Start or stop PostgreSQL and Redis |
| `make services.reset` | Wipe the PostgreSQL and Redis volumes, then migrate and seed again |
| `make db.migrate` | `alembic upgrade head` |
| `make db.revision m="..."` | New Alembic migration (autogenerate) |
| `make db.seed` | Create the demo user if it does not exist |
| `make db.shell` | psql into the running database |
| `make test` | pytest |
| `make lint`, `make fmt` | ruff and Biome |
| `make build` | Build the API package and the web bundle |

## Live capture

Live capture works only on Linux. `GET /api/v1/live/capabilities` tells the UI whether it is
available and, if not, why. It needs:

- `ip` or `iw` on `PATH`
- a wireless interface in monitor mode (detected with `iw dev <iface> info` or
  `/sys/class/net/<iface>/type`)
- the API running as root

To switch a card to monitor mode, use the navbar toggle or run `sudo airmon-ng start wlan0`. The
toggle runs `airmon-ng check kill` and `airmon-ng start` when airmon-ng is installed, and falls
back to `ip` and `iw` otherwise. Monitor mode disconnects the card from any Wi-Fi network.
Turning it off restarts NetworkManager when `systemctl` is present.

## Configuration

Settings come from environment variables with the `MESHHAWK_` prefix, or from `.env` (`make env`
copies `.env.example`). The defaults work for local development.

| Variable | Default | Purpose |
|---|---|---|
| `MESHHAWK_ENV` | `development` | `development`, `production` or `test` |
| `MESHHAWK_HOST`, `MESHHAWK_PORT` | `127.0.0.1`, `8000` | API address |
| `MESHHAWK_DATABASE_URL` | `postgresql+asyncpg://meshhawk:meshhawk@localhost:5432/meshhawk` | PostgreSQL |
| `MESHHAWK_REDIS_URL` | `redis://localhost:6379/0` | Redis for the job queue |
| `MESHHAWK_JWT_SECRET` | placeholder | JWT signing key. Set your own. |
| `MESHHAWK_JWT_ALGORITHM` | `HS256` | JWT algorithm |
| `MESHHAWK_ACCESS_TOKEN_TTL_MIN` | `60` | Access token lifetime, minutes |
| `MESHHAWK_REFRESH_TOKEN_TTL_DAYS` | `14` | Refresh token lifetime, days |
| `MESHHAWK_CORS_ORIGINS` | `http://localhost:5173` | Comma-separated list |
| `MESHHAWK_UPLOAD_DIR` | `./.data/uploads` | Where capture files are stored |
| `MESHHAWK_MAX_UPLOAD_MB` | `200` | Upload size limit |
| `MESHHAWK_DEMO_USER_EMAIL` | `demo@meshhawk.dev` | Account created by `make db.seed` |
| `MESHHAWK_DEMO_USER_PASSWORD` | `meshhawk` | Password for that account |
| `VITE_API_BASE_URL` | `http://localhost:8000` | API address used by the web app |

`.env.example` also sets `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT` and
`REDIS_PORT` for Docker Compose.

## API

All routes are under `/api/v1`. Every route needs a Bearer access token except `/auth/signup`,
`/auth/login`, `/auth/token`, `/auth/refresh`, `/live/capabilities` and `/system/health`.

App errors and validation errors use the shape `{"error": {"code": "...", "message": "..."}}`.
Errors raised by FastAPI itself, such as a missing token, keep its default `{"detail": ...}` body.

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/signup` | Create an account |
| POST | `/auth/login` | JSON login; returns access and refresh tokens |
| POST | `/auth/token` | OAuth2 password form, used by Authorize in `/docs` |
| POST | `/auth/refresh` | New token pair from a refresh token |
| GET | `/auth/me` | Current user |
| GET | `/captures` | Your captures, newest first (`limit`, `offset`) |
| POST | `/captures` | Multipart upload: `pcap` required, `csv` optional; queues analysis |
| GET | `/captures/{id}` | One capture, with its status |
| PATCH | `/captures/{id}` | Rename (`original_filename`) |
| DELETE | `/captures/{id}` | Delete the capture, its files and its analysis |
| GET | `/captures/{id}/file` | Download the original capture |
| GET | `/captures/{id}/csv` | Download the attached CSV |
| GET | `/analyses/by-capture/{id}` | Analysis result (`404` until ready) |
| POST | `/analyses/by-capture/{id}/rerun` | Queue the analysis again (`202`) |
| GET | `/analyses/by-capture/{id}/report.pdf` | PDF report |
| GET | `/live/capabilities` | Whether live capture is available, and why not |
| POST | `/live/monitor-mode/enable` | Put `interface` into monitor mode |
| POST | `/live/monitor-mode/disable` | Take `interface` out of monitor mode |
| POST | `/live/captures` | Sniff `interface` for `duration_seconds` (1 to 300), then queue analysis |
| GET | `/system/health` | Version and database status |

## Database

Migrations are in `apps/api/alembic/`. Four tables:

| Table | Contents |
|---|---|
| `users` | Email (`CITEXT`, unique), Argon2id password hash, `last_login_at` |
| `captures` | File metadata per user, `source` (`upload` or `live`), `status` (`pending`, `analyzing`, `ready`, `failed`) |
| `analyses` | One row per capture: counts, plus the full result as JSONB with a GIN index |
| `mac_vendors` | Vendor cache keyed by OUI (6 lowercase hex digits) |

`users`, `captures` and `analyses` use UUID primary keys generated by `gen_random_uuid()`.

## Project layout

```
apps/api/
  alembic/                  migrations
  src/meshhawk/api/         routers and dependencies
  src/meshhawk/services/    pcap_parser, csv_parser, graph_analyzer, mac_vendor,
                            live_capture, report, storage, analysis_pipeline
  src/meshhawk/queue/       ARQ worker settings and Redis pool
  src/meshhawk/tasks/       the analyze_capture job
  src/meshhawk/models/      SQLAlchemy models
  src/meshhawk/templates/   report.html.j2 for the PDF report
  tests/
apps/web/src/
  features/                 one folder per page (captures, analysis, live, auth, ...)
  components/               shadcn/ui primitives, layout, network graph, charts
  hooks/, lib/, stores/     TanStack Query hooks, API client, Zustand stores
docker/postgres/init.sql    enables pgcrypto and citext
docker-compose.yml          PostgreSQL and Redis
```

## Tests

```bash
make test   # pytest in apps/api
```

The unit tests cover the graph analyzer (components, mesh flag, threshold check), the airodump CSV
parser, and password hashing and JWT handling.

## Limitations

- The mesh flag uses only the shape of the graph (the degree rule above), and only QoS data frames
  create edges.
- A vendor lookup that fails (network error or any non-200 response) is cached as unknown and is
  not retried.
- There are no tests for the pcap parser, the API routes or the web app.

## License

MIT. See [LICENSE](LICENSE).

## Authors

Akshat Pandey, Sanskar Dwivedi, Yash Sakre, Ranjit Ranjan, Jayash Tripathi, Poorva Diwan.
