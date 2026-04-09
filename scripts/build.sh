#!/bin/bash

# Exit in case of error
set -euo pipefail

docker compose build backend frontend
docker compose up -d postgres redis
docker compose run --rm backend alembic upgrade head
docker compose up -d backend frontend
