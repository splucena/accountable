"""`python -m backend.serve` (`npm start`): the built app the way Render runs it (R70).

Applying the migrations happens when the app starts, before it takes a request.
"""

import sys

import uvicorn

from backend import config
from backend.config import StartupError, check_settings


def main() -> None:
    try:
        check_settings()
    except StartupError as error:
        print(error, file=sys.stderr)
        raise SystemExit(1) from error
    host = "0.0.0.0" if config.on_render() else "127.0.0.1"
    uvicorn.run("backend.main:app", host=host, port=config.port())


if __name__ == "__main__":
    main()
