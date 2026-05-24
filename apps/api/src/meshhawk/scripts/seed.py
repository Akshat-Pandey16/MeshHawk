from __future__ import annotations

import asyncio

from meshhawk.config import settings
from meshhawk.core.logging import configure_logging, get_logger
from meshhawk.core.security import hash_password
from meshhawk.db import engine, session_scope
from meshhawk.repos import UserRepo

log = get_logger(__name__)


async def _seed() -> None:
    configure_logging()
    try:
        async with session_scope() as session:
            users = UserRepo(session=session)
            existing = await users.get_by_email(settings.demo_user_email)
            if existing:
                log.info("seed_user_exists", email=settings.demo_user_email)
                return
            user = await users.create(
                email=settings.demo_user_email,
                hashed_password=hash_password(settings.demo_user_password.get_secret_value()),
                display_name="Demo User",
                is_superuser=True,
            )
            log.info(
                "seed_user_created",
                email=user.email,
                password=settings.demo_user_password.get_secret_value(),
            )
    finally:
        await engine.dispose()


def main() -> None:
    asyncio.run(_seed())


if __name__ == "__main__":
    main()
