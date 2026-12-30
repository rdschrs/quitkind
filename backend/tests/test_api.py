from __future__ import annotations

import os
import uuid

import pytest

os.environ["APP_ENV"] = "test"
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///./test_puffless.db"
os.environ["SECRET_KEY"] = "test-secret"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app, rate_limit_windows  # noqa: E402


@pytest.fixture(autouse=True)
def reset_rate_limit_windows() -> None:
    rate_limit_windows.clear()
    yield
    rate_limit_windows.clear()


def register(client: TestClient, name: str) -> tuple[str, dict]:
    email = f"{name}-{uuid.uuid4().hex[:8]}@example.com"
    response = client.post(
        "/auth/register",
        json={
            "email": email,
            "password": "password123",
            "display_name": name.title(),
            "timezone": "America/Vancouver",
        },
    )
    assert response.status_code == 201, response.text
    body = response.json()
    return body["access_token"], body["user"]


def login(client: TestClient, email: str, password: str = "password123") -> str:
    response = client.post("/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200, response.text
    return response.json()["access_token"]


def auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def create_circle(client: TestClient, token: str, name: str = "Test Quit Crew") -> dict:
    response = client.post("/circles", headers=auth(token), json={"name": name})
    assert response.status_code == 201, response.text
    return response.json()


def update_profile(client: TestClient, token: str, character_type: str = "sprig") -> None:
    response = client.patch(
        "/me/profile",
        headers=auth(token),
        json={
            "habit_type": "both",
            "cigarettes_baseline_per_day": 5,
            "vape_sessions_baseline_per_day": 8,
            "reduction_style": "gradual",
            "has_breathing_concern": True,
            "triggers": ["stress", "after food"],
            "character_type": character_type,
        },
    )
    assert response.status_code == 200, response.text


def join_circle(client: TestClient, token: str, invite_code: str) -> dict:
    response = client.post("/circles/join", headers=auth(token), json={"invite_code": invite_code})
    assert response.status_code == 200, response.text
    return response.json()


def test_private_circle_core_loop() -> None:
    with TestClient(app) as client:
        alice_token, alice = register(client, "alice")
        update_profile(client, alice_token)

        quest_response = client.get("/quests/today", headers=auth(alice_token))
        assert quest_response.status_code == 200, quest_response.text
        assert quest_response.json()["status"] == "active"

        circle = create_circle(client, alice_token)
        assert circle["members"][0]["user_id"] == alice["id"]
        assert len(circle["invite_code"]) == 8

        bob_token, _ = register(client, "bob")
        join_response = join_circle(client, bob_token, circle["invite_code"])
        assert len(join_response["members"]) == 2

        log_response = client.post(
            "/logs",
            headers=auth(alice_token),
            json={"log_type": "resisted", "circle_id": circle["id"], "trigger": "stress"},
        )
        assert log_response.status_code == 201, log_response.text
        assert log_response.json()["gamification"]["health_score"] > 50

        craving_start = client.post(
            "/cravings/start",
            headers=auth(alice_token),
            json={"circle_id": circle["id"], "trigger": "stress"},
        )
        assert craving_start.status_code == 201, craving_start.text
        craving = craving_start.json()
        assert "suggested_action" in craving

        craving_resolve = client.patch(
            f"/cravings/{craving['id']}/resolve",
            headers=auth(alice_token),
            json={"outcome": "smoked"},
        )
        assert craving_resolve.status_code == 200, craving_resolve.text

        after_slip = client.get("/gamification/me", headers=auth(alice_token)).json()
        assert after_slip["streak_days"] >= 1
        assert after_slip["damage_level"] >= 1

        support_response = client.post(
            "/support-reactions",
            headers=auth(bob_token),
            json={
                "to_user_id": alice["id"],
                "circle_id": circle["id"],
                "reaction_type": "stay_strong",
            },
        )
        assert support_response.status_code == 201, support_response.text

        feed_response = client.get(f"/circles/{circle['id']}/feed", headers=auth(alice_token))
        assert feed_response.status_code == 200, feed_response.text
        assert len(feed_response.json()) >= 1

        summary_response = client.get("/logs/summary?range=week", headers=auth(alice_token))
        assert summary_response.status_code == 200, summary_response.text
        assert summary_response.json()["craving_count"] >= 1

        month_summary = client.get("/logs/summary?range=month", headers=auth(alice_token))
        assert month_summary.status_code == 200, month_summary.text
        assert month_summary.json()["range"] == "month"

        timeline_response = client.get("/logs/timeline?range=week", headers=auth(alice_token))
        assert timeline_response.status_code == 200, timeline_response.text
        assert len(timeline_response.json()) == 7


def test_login_session_restore_and_logout() -> None:
    with TestClient(app) as client:
        token, user = register(client, "restore")

        me_response = client.get("/me", headers=auth(token))
        assert me_response.status_code == 200, me_response.text
        assert me_response.json()["user"]["id"] == user["id"]
        assert me_response.json()["primary_circle_id"] is not None

        fresh_token = login(client, user["email"])
        assert fresh_token != token

        logout_response = client.post("/auth/logout", headers=auth(fresh_token))
        assert logout_response.status_code == 200, logout_response.text

        after_logout = client.get("/me", headers=auth(fresh_token))
        assert after_logout.status_code == 401, after_logout.text


def test_craving_resolution_is_single_use_and_scoped_to_owner() -> None:
    with TestClient(app) as client:
        alice_token, _ = register(client, "resolve-owner")
        bob_token, _ = register(client, "resolve-other")
        circle = create_circle(client, alice_token, name="Resolve Crew")
        join_circle(client, bob_token, circle["invite_code"])

        craving_start = client.post(
            "/cravings/start",
            headers=auth(alice_token),
            json={"circle_id": circle["id"], "trigger": "stress"},
        )
        assert craving_start.status_code == 201, craving_start.text
        craving_id = craving_start.json()["id"]

        cross_user = client.patch(
            f"/cravings/{craving_id}/resolve",
            headers=auth(bob_token),
            json={"outcome": "resisted"},
        )
        assert cross_user.status_code == 404, cross_user.text

        resolved = client.patch(
            f"/cravings/{craving_id}/resolve",
            headers=auth(alice_token),
            json={"outcome": "resisted"},
        )
        assert resolved.status_code == 200, resolved.text

        replay_same = client.patch(
            f"/cravings/{craving_id}/resolve",
            headers=auth(alice_token),
            json={"outcome": "resisted"},
        )
        assert replay_same.status_code == 200, replay_same.text

        replay_different = client.patch(
            f"/cravings/{craving_id}/resolve",
            headers=auth(alice_token),
            json={"outcome": "smoked"},
        )
        assert replay_different.status_code == 409, replay_different.text


def test_support_reactions_are_bounded() -> None:
    with TestClient(app) as client:
        alice_token, alice = register(client, "support-a")
        bob_token, _ = register(client, "support-b")
        circle = create_circle(client, alice_token, name="Support Crew")
        join_circle(client, bob_token, circle["invite_code"])

        first = client.post(
            "/support-reactions",
            headers=auth(bob_token),
            json={
                "to_user_id": alice["id"],
                "circle_id": circle["id"],
                "reaction_type": "stay_strong",
            },
        )
        assert first.status_code == 201, first.text

        duplicate = client.post(
            "/support-reactions",
            headers=auth(bob_token),
            json={
                "to_user_id": alice["id"],
                "circle_id": circle["id"],
                "reaction_type": "stay_strong",
            },
        )
        assert duplicate.status_code == 409, duplicate.text


def test_me_provisions_circle_for_existing_circleless_account() -> None:
    with TestClient(app) as client:
        token, user = register(client, "circleless")

        me_response = client.get("/me", headers=auth(token))
        assert me_response.status_code == 200, me_response.text
        primary_circle_id = me_response.json()["primary_circle_id"]
        assert primary_circle_id is not None

        circle_response = client.get(f"/circles/{primary_circle_id}", headers=auth(token))
        assert circle_response.status_code == 200, circle_response.text
        assert circle_response.json()["created_by"] == user["id"]


def test_public_signup_is_rate_limited_by_ip() -> None:
    with TestClient(app) as client:
        for index in range(5):
            response = client.post(
                "/auth/register",
                json={
                    "email": f"public-limit-{index}-{uuid.uuid4().hex[:6]}@example.com",
                    "password": "password123",
                    "display_name": f"Public {index}",
                    "timezone": "America/Vancouver",
                },
            )
            assert response.status_code == 201, response.text

        blocked = client.post(
            "/auth/register",
            json={
                "email": f"public-limit-blocked-{uuid.uuid4().hex[:6]}@example.com",
                "password": "password123",
                "display_name": "Blocked",
                "timezone": "America/Vancouver",
            },
        )
        assert blocked.status_code == 429, blocked.text
