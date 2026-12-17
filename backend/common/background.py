import logging
import threading

from django.conf import settings
from django.db import close_old_connections, transaction

logger = logging.getLogger("agrimika")


def run_later(work) -> None:
    """Run `work` once the current transaction is saved, without holding up the response."""

    def safe():
        try:
            work()
        except Exception:
            logger.exception("Background work failed")

    def threaded():
        close_old_connections()
        safe()
        close_old_connections()

    if settings.RUN_INLINE:
        safe()
    else:
        transaction.on_commit(lambda: threading.Thread(target=threaded, daemon=True).start())
