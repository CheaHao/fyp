"""
Entry point for the forecast worker.

This is the file executed by `CMD ["python", "main.py"]` in Dockerfile.forecast.
It does three things:

  1. Configures Python logging for the entire process (ISO timestamps, level/name).
  2. Starts the BullMQ worker (worker.py), which connects to Redis and begins
     listening on the "forecast" queue for incoming jobs.
  3. Blocks the main coroutine on an asyncio.Event until SIGINT or SIGTERM
     is received, then shuts down the worker gracefully.

The actual job processing logic lives in worker.py → process_forecast_job().
"""

import asyncio
import logging
import signal
import sys

from worker import start_worker

# Configure root logger so all modules (data, models, writer) share the same format.
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S",
)
logger = logging.getLogger("forecast")


async def main():
    # Start the BullMQ worker — this registers the job handler but returns
    # immediately. The worker runs in the background via the asyncio event loop.
    worker = start_worker()
    logger.info("Forecast worker started. Waiting for jobs...")

    # Block until we receive a shutdown signal. This keeps the process alive
    # while the BullMQ worker processes jobs in the background.
    stop_event = asyncio.Event()

    def shutdown(sig, _frame):
        """Signal handler for graceful shutdown (SIGINT / SIGTERM)."""
        logger.info("Received signal %s, shutting down...", signal.Signals(sig).name)
        stop_event.set()

    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)

    # Wait here until stop_event is set by the signal handler.
    await stop_event.wait()

    # Close the BullMQ worker connection (drains in-flight jobs, disconnects Redis).
    await worker.close()
    logger.info("Forecast worker stopped.")


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        sys.exit(0)
