SHELL := /bin/bash
.ONESHELL:
.SHELLFLAGS := -eu -o pipefail -c
.DEFAULT_GOAL := help

ROOT_DIR := $(shell pwd)
API_DIR  := $(ROOT_DIR)/apps/api
WEB_DIR  := $(ROOT_DIR)/apps/web
DATA_DIR := $(ROOT_DIR)/.data
ENV_FILE := $(ROOT_DIR)/.env

ifneq (,$(wildcard $(ENV_FILE)))
include $(ENV_FILE)
export
endif

WEB_PM := $(shell command -v bun >/dev/null 2>&1 && echo bun || (command -v pnpm >/dev/null 2>&1 && echo pnpm || echo npm))
UV     := $(shell command -v uv 2>/dev/null)

help:
	@awk 'BEGIN {FS = ":.*##"; printf "\n\033[1;36mMeshHawk\033[0m — make targets\n\n"} \
	      /^[a-zA-Z_.-]+:.*?##/ { printf "  \033[1;32m%-22s\033[0m %s\n", $$1, $$2 } \
	      /^##@/ { printf "\n\033[1;33m%s\033[0m\n", substr($$0, 5) }' $(MAKEFILE_LIST)
	@echo ""
	@printf "Web package manager: \033[36m%s\033[0m\n\n" "$(WEB_PM)"

##@ Setup

setup: env api.install web.install services.up db.migrate db.seed ## one-shot first-run setup
	@echo ""
	@echo "✅  MeshHawk is ready. Run 'make dev' to start the stack."

env: ## copy .env.example -> .env if missing
	@if [ ! -f $(ENV_FILE) ]; then cp $(ROOT_DIR)/.env.example $(ENV_FILE); echo "Created .env"; fi

doctor: ## verify required toolchain (uv, docker, node/bun, weasyprint libs)
	@printf "uv:        "; command -v uv      >/dev/null && uv --version           || echo "MISSING"
	@printf "docker:    "; command -v docker  >/dev/null && docker --version       || echo "MISSING"
	@printf "%s:       " "$(WEB_PM)"; command -v $(WEB_PM) >/dev/null && $(WEB_PM) --version || echo "MISSING"
	@printf "psql:      "; command -v psql    >/dev/null && psql --version         || echo "(optional)"
	@printf "pango:     "; ldconfig -p 2>/dev/null | grep -q libpango-1.0 && echo "found (WeasyPrint PDF reports)" || echo "MISSING — sudo apt install libpango-1.0-0 libpangoft2-1.0-0"

##@ Dev

dev: services.up ## start api + worker + web concurrently
	$(MAKE) -j 3 api.dev worker.dev web.dev

api.dev: ## run the API with auto-reload (sudo: required for live capture)
	cd $(API_DIR) && sudo -E $(UV) run --no-sync uvicorn meshhawk.main:app --reload --host $${MESHHAWK_HOST:-127.0.0.1} --port $${MESHHAWK_PORT:-8000}

worker.dev: ## run the ARQ worker
	cd $(API_DIR) && uv run arq meshhawk.queue.worker.WorkerSettings --watch src

web.dev: ## run the web app (Vite)
	cd $(WEB_DIR) && $(WEB_PM) run dev

##@ Install

install: api.install web.install ## install all dependencies
api.install: ## install API dependencies with uv
	cd $(API_DIR) && uv sync
web.install: ## install web dependencies (auto-detects bun/pnpm/npm)
	cd $(WEB_DIR) && $(WEB_PM) install

##@ Upgrade

upgrade: api.upgrade web.upgrade.latest ## upgrade all dependencies to latest allowed
api.upgrade: ## upgrade Python deps to latest within pyproject constraints
	cd $(API_DIR) && uv lock --upgrade && uv sync

api.outdated: ## list outdated Python deps
	cd $(API_DIR) && uv tree --outdated --depth 1

web.upgrade: ## upgrade web deps to latest within package.json ranges
	cd $(WEB_DIR) && \
	if [ "$(WEB_PM)" = "bun" ]; then bun update; \
	elif [ "$(WEB_PM)" = "pnpm" ]; then pnpm update; \
	else npm update; fi

web.upgrade.latest: ## bump web deps to latest (rewrites package.json via npm-check-updates)
	cd $(WEB_DIR) && npx --yes npm-check-updates -u
	$(MAKE) -C $(ROOT_DIR) web.install

web.outdated: ## list outdated web deps
	cd $(WEB_DIR) && \
	if [ "$(WEB_PM)" = "bun" ]; then bun outdated; \
	elif [ "$(WEB_PM)" = "pnpm" ]; then pnpm outdated; \
	else npm outdated || true; fi

##@ Services (Postgres + Redis)

services.up: ## start postgres + redis (docker compose)
	docker compose up -d postgres redis
	printf "Waiting for Postgres "
	until docker compose exec -T postgres pg_isready -U $${POSTGRES_USER:-meshhawk} >/dev/null 2>&1; do printf "."; sleep 1; done
	echo " ready."
	printf "Waiting for Redis "
	until docker compose exec -T redis redis-cli ping >/dev/null 2>&1; do printf "."; sleep 1; done
	echo " ready."

services.down: ## stop postgres + redis
	docker compose stop postgres redis

services.reset: ## wipe volumes and re-run migrations + seed
	docker compose down -v
	$(MAKE) services.up db.migrate db.seed

db.up:    ; $(MAKE) services.up
db.down:  ; $(MAKE) services.down
db.reset: ; $(MAKE) services.reset

db.migrate: ## apply Alembic migrations
	cd $(API_DIR) && uv run alembic upgrade head

db.revision: ## generate a new Alembic revision; usage: make db.revision m="add foo"
	cd $(API_DIR) && uv run alembic revision --autogenerate -m "$(m)"

db.seed: ## seed demo data
	cd $(API_DIR) && uv run python -m meshhawk.scripts.seed

db.shell: ## psql shell into the running Postgres
	docker compose exec postgres psql -U $${POSTGRES_USER:-meshhawk} -d $${POSTGRES_DB:-meshhawk}

##@ Quality

lint: api.lint web.lint ## lint everything
fmt:  api.fmt  web.fmt  ## format everything
test: api.test           ## run tests

api.lint: ; cd $(API_DIR) && uv run ruff check .
api.fmt:  ; cd $(API_DIR) && uv run ruff format . && uv run ruff check --fix .
api.test: ; cd $(API_DIR) && uv run pytest

web.lint: ; cd $(WEB_DIR) && $(WEB_PM) run lint
web.fmt:  ; cd $(WEB_DIR) && $(WEB_PM) run fmt

##@ Build

build: api.build web.build ## build everything
api.build: ; cd $(API_DIR) && uv build
web.build: ; cd $(WEB_DIR) && $(WEB_PM) run build

##@ Clean

clean: ## remove generated artifacts
	rm -rf $(API_DIR)/dist $(API_DIR)/build $(API_DIR)/.pytest_cache $(API_DIR)/.ruff_cache
	rm -rf $(WEB_DIR)/dist $(WEB_DIR)/node_modules/.vite
	find . -type d -name __pycache__ -prune -exec rm -rf {} +

.PHONY: help setup env doctor dev services.up services.down services.reset \
        db.up db.down db.reset db.migrate db.revision db.seed db.shell \
        install api.install web.install \
        upgrade api.upgrade api.outdated web.upgrade web.upgrade.latest web.outdated \
        api.dev worker.dev web.dev \
        api.lint api.fmt api.test api.build \
        web.lint web.fmt web.build \
        lint fmt test build clean
