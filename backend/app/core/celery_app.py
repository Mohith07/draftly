from celery import Celery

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
)
