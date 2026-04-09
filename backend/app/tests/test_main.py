from fastapi.testclient import TestClient

from app.main import app


def test_read_main():
    with TestClient(app) as client:
        response = client.get("/api/v1")

    assert response.status_code == 200
    assert response.json() == {"message": "Draftly API"}
