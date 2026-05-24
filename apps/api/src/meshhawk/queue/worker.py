from __future__ import annotations

from typing import Any

from meshhawk.core.logging import configure_logging, get_logger
from meshhawk.queue.connection import redis_settings
from meshhawk.tasks.analysis import analyze_capture

log = get_logger(__name__)


async def _startup(ctx: dict[str, Any]) -> None:
    configure_logging()
    log.info("worker_started")


async def _shutdown(ctx: dict[str, Any]) -> None:
    log.info("worker_stopped")


class WorkerSettings:
    functions = [analyze_capture]
    redis_settings = redis_settings()
    on_startup = _startup
    on_shutdown = _shutdown
    max_jobs = 4
    job_timeout = 600
    keep_result = 3600
    max_tries = 2
    health_check_interval = 30
