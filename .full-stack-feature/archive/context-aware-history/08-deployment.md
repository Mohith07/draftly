# Deployment: Skipped per user request

Only action required before enabling in production:

1. Run the Alembic migration: `alembic upgrade head` (applies `0012_add_wamsg_conversation_index.py`)
2. Set `HISTORY_SHADOW_LOG_ENABLED=true` in staging only for the validation period
3. Disable shadow logs after stabilisation: `HISTORY_SHADOW_LOG_ENABLED=false` (default)
