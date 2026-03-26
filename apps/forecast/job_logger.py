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


def log_to_job(job_run_id: Optional[str], level: str, message: str) -> None:
    """Write a single log entry to the job_logs table."""
    if not job_run_id:
        return
    try:
        conn = psycopg2.connect(DATABASE_URL)
        try:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO job_logs (job_run_id, "timestamp", level, message)
                    VALUES (%s, %s, %s, %s)
                    """,
                    (job_run_id, datetime.now(timezone.utc), level, message),
                )
            conn.commit()
        finally:
            conn.close()
    except Exception:
        logger.exception("Failed to write job log for run %s", job_run_id)
