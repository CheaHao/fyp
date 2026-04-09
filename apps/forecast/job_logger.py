"""
# ─── FORECAST PIPELINE — STRUCTURED JOB LOGGING ─────────────────────────────
#
# job_logger.py writes structured log entries to the job_logs table so the
# admin dashboard can display real-time progress logs for a running forecast job
# (via GET /api/v1/jobs/:jobRunId/logs).
#
# Called throughout worker.py at key pipeline milestones:
#   - Stage start/end
#   - Per-batch progress ("Trained 50/120 products")
#   - Skipped product warnings
#   - Stop request acknowledgement
#
# Connection strategy: A module-level psycopg2 connection is kept open and
# reused across all log_to_job() calls within a worker process. This avoids
# paying TCP + auth overhead (~30ms) on every log entry. If the connection is
# closed or broken, _get_conn() reconnects transparently on the next call.
#
# Failures are silently logged to the Python logger (not propagated) because
# a log-write failure should never abort a running forecast job. The connection
# is reset on failure so the next log attempt gets a fresh connection.
#
# Note: log_to_job() is a no-op when job_run_id is None (e.g. during dry runs
# or unit tests where no job_runs record has been created).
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
