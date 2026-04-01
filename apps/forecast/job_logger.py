"""
Job log writer — inserts structured log rows into the job_logs table.

Used by the forecast worker to write progress/error logs that the admin
dashboard can stream via GET /jobs/:id/logs.
"""

import logging
from datetime import datetime, timezone
from typing import Optional

import psycopg2

from config import DATABASE_URL

logger = logging.getLogger(__name__)

# Module-level persistent connection — reused across all log_to_job calls within a
# worker process to avoid paying TCP + auth overhead on every log entry.
_conn: Optional[psycopg2.extensions.connection] = None


def _get_conn() -> psycopg2.extensions.connection:
    global _conn
    if _conn is None or _conn.closed:
        _conn = psycopg2.connect(DATABASE_URL)
    return _conn


def log_to_job(job_run_id: Optional[str], level: str, message: str) -> None:
    """Write a single log entry to the job_logs table."""
    if not job_run_id:
        return
    try:
        conn = _get_conn()
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO job_logs (job_run_id, "timestamp", level, message)
                VALUES (%s, %s, %s, %s)
                """,
                (job_run_id, datetime.now(timezone.utc), level, message),
            )
        conn.commit()
    except Exception:
        logger.exception("Failed to write job log for run %s", job_run_id)
        # Reset so the next call gets a fresh connection
        global _conn
        _conn = None
