import logging
import sys

def setup_logging() -> None:
    """Sets up global logging configuration for the FastAPI backend application."""
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        handlers=[
            logging.StreamHandler(sys.stdout)
        ]
    )
