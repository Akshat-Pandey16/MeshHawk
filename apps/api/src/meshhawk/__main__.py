from __future__ import annotations

import uvicorn

from meshhawk.config import settings


def main() -> None:
    uvicorn.run(
        "meshhawk.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.is_dev,
    )


if __name__ == "__main__":
    main()
