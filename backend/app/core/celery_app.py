from celery import Celery
from celery.schedules import crontab

from app.core import config

celery_app = Celery("worker", broker=config.REDIS_URL)

celery_app.autodiscover_tasks(["app.tasks"])


celery_app.conf.update(
    task_default_retry_delay=5,
    task_retry_backoff=True,
    task_retry_backoff_max=300,
    task_retry_jitter=True,
    task_annotations={
        "app.tasks.*": {
            "autoretry_for": (Exception,),
            "max_retries": 3,
        }
    },
    # ── Beat schedule ────────────────────────────────────────────────────────
    beat_schedule={
        "generate-daily-summaries-hourly": {
            "task": "app.tasks.generate_daily_summaries_task",
            # Run at :05 past every hour to avoid top-of-hour congestion
            "schedule": crontab(minute="5"),
            "options": {"expires": 3300},  # drop if not consumed within 55 min
        },
    },
)
