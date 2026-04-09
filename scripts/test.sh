#! /usr/bin/env bash

# Exit in case of error
set -euo pipefail

(
  cd backend
  source .venv/bin/activate
  ./.venv/bin/pytest
)

(
  cd frontend
  npm test -- --runInBand
)
