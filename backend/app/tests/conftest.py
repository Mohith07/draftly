"""
Local conftest for app/tests/.

Overrides the root-level session-scoped `create_test_db` fixture with a no-op
so that pure-logic unit tests (e.g. test_history_selector.py) do not attempt
to create or connect to a PostgreSQL database.
"""
import pytest


@pytest.fixture(scope="session", autouse=True)
def create_test_db():
    """No-op override: pure-logic tests in this package need no real database."""
    yield
