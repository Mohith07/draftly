from app.core import security
from app.db import crud


# Monkey patch function we can use to shave a second off our tests by skipping the password hashing check
def verify_password_mock(first: str, second: str):
    return True


def create_user_via_signup(
    client,
    monkeypatch,
    email="some@email.com",
    password="randompassword",
):
    monkeypatch.setattr(crud, "get_password_hash", lambda password: "hashed-password")
    response = client.post(
        "/api/signup",
        data={"username": email, "password": password},
    )
    assert response.status_code == 200
    return response


def test_login(client, monkeypatch):
    create_user_via_signup(client, monkeypatch, email="login@email.com", password="login-pass")
    monkeypatch.setattr(security, "verify_password", verify_password_mock)

    response = client.post(
        "/api/token",
        data={"username": "login@email.com", "password": "nottheactualpass"},
    )

    assert response.status_code == 200
    assert response.json()["token_type"] == "bearer"
    assert response.json()["access_token"]
    assert response.cookies.get("refresh_token")


def test_signup(client, monkeypatch):
    response = create_user_via_signup(client, monkeypatch)
    assert response.status_code == 200
    assert response.json()["token_type"] == "bearer"
    assert response.json()["access_token"]
    assert response.cookies.get("refresh_token")


def test_resignup(client, monkeypatch):
    create_user_via_signup(client, monkeypatch, email="repeat@email.com", password="pass")

    response = client.post(
        "/api/signup",
        data={"username": "repeat@email.com", "password": "password_hashing_is_skipped_via_monkey_patch"},
    )
    assert response.status_code == 409


def test_wrong_password(client, monkeypatch):
    create_user_via_signup(client, monkeypatch, email="wrongpass@email.com", password="pass")

    def verify_password_failed_mock(first: str, second: str):
        return False

    monkeypatch.setattr(
        security, "verify_password", verify_password_failed_mock
    )

    response = client.post(
        "/api/token", data={"username": "wrongpass@email.com", "password": "wrong"}
    )
    assert response.status_code == 401


def test_wrong_login(client):
    response = client.post(
        "/api/token", data={"username": "fakeuser", "password": "securepassword"}
    )
    assert response.status_code == 401


def test_refresh(client, monkeypatch):
    create_user_via_signup(client, monkeypatch, email="refresh@email.com", password="pass")
    monkeypatch.setattr(security, "verify_password", verify_password_mock)

    login_response = client.post(
        "/api/token",
        data={"username": "refresh@email.com", "password": "pass"},
    )
    assert login_response.cookies.get("refresh_token")

    refresh_response = client.post("/api/refresh")

    assert refresh_response.status_code == 200
    assert refresh_response.json()["token_type"] == "bearer"
    assert refresh_response.json()["access_token"]


def test_refresh_requires_cookie(client):
    response = client.post("/api/refresh")
    assert response.status_code == 401


def test_logout_clears_refresh_cookie(client, monkeypatch):
    create_user_via_signup(client, monkeypatch, email="logout@email.com", password="pass")
    monkeypatch.setattr(security, "verify_password", verify_password_mock)

    login_response = client.post(
        "/api/token",
        data={"username": "logout@email.com", "password": "pass"},
    )
    assert login_response.cookies.get("refresh_token")

    response = client.post("/api/logout")

    assert response.status_code == 200
    set_cookie = response.headers.get("set-cookie", "")
    assert "refresh_token=" in set_cookie
    assert "Max-Age=0" in set_cookie or "expires=" in set_cookie.lower()


def test_refresh_token_cannot_access_protected_routes(client, monkeypatch):
    create_user_via_signup(client, monkeypatch, email="route@email.com", password="pass")
    monkeypatch.setattr(security, "verify_password", verify_password_mock)

    login_response = client.post(
        "/api/token",
        data={"username": "route@email.com", "password": "pass"},
    )
    refresh_token = login_response.cookies.get("refresh_token")

    response = client.get(
        "/api/v1/users/me",
        headers={"Authorization": f"Bearer {refresh_token}"},
    )

    assert response.status_code == 401
