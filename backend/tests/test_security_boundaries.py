"""Local functional checks using synthetic accounts, never live user data."""
import uuid
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from app.main import app
from app.config import Settings
from test_api import register, auth, create_circle


@pytest.mark.parametrize('path', ['/me','/logs/summary','/logs/timeline','/quests/today','/gamification/me','/circles/not-a-circle','/circles/not-a-circle/feed'])
def test_private_routes_require_session(path):
    with TestClient(app) as client:
        assert client.get(path).status_code == 401
        assert client.get(path,headers=auth('synthetic-invalid-session')).status_code == 401


def test_circle_and_craving_isolation():
    with TestClient(app) as client:
        owner,_=register(client,'owner'+uuid.uuid4().hex[:6])
        outsider,_=register(client,'outsider'+uuid.uuid4().hex[:6])
        circle=create_circle(client,owner)
        for suffix in ['', '/feed']:
            assert client.get('/circles/'+circle['id']+suffix,headers=auth(outsider)).status_code == 403
        for path,data in [('/logs',{'circle_id':circle['id'],'log_type':'resisted'}),('/cravings/start',{'circle_id':circle['id'],'trigger':'stress'})]:
            assert client.post(path,headers=auth(outsider),json=data).status_code == 403
        craving=client.post('/cravings/start',headers=auth(owner),json={'circle_id':circle['id'],'trigger':'stress'}).json()
        assert client.patch('/cravings/'+craving['id']+'/resolve',headers=auth(outsider),json={'outcome':'resisted'}).status_code == 404


def test_untrusted_cors_origin_not_authorized():
    with TestClient(app) as client:
        response=client.options('/me',headers={'Origin':'https://untrusted.example','Access-Control-Request-Method':'GET'})
        assert response.status_code == 400
        assert 'access-control-allow-origin' not in response.headers


def test_logout_revokes_the_session():
    with TestClient(app) as client:
        token,_=register(client,'logout'+uuid.uuid4().hex[:6])
        assert client.get('/me',headers=auth(token)).status_code == 200
        assert client.post('/auth/logout',headers=auth(token)).status_code == 200
        assert client.get('/me',headers=auth(token)).status_code == 401


@pytest.mark.parametrize('values', [
    {'app_env':'production'},
    {'app_env':'production','database_url':'sqlite+aiosqlite:///./example.db','secret_key':'not-a-real-secret','backend_cors_origins':'https://example.com'},
    {'app_env':'production','database_url':'postgresql+asyncpg://example:placeholder@localhost/example','secret_key':'test-secret','backend_cors_origins':'https://example.com'},
    {'app_env':'production','database_url':'postgresql+asyncpg://example:placeholder@localhost/example','secret_key':'not-a-real-secret','backend_cors_origins':'*'},
])
def test_deployment_configuration_rejects_unsafe_defaults(values,monkeypatch):
    for name in ['APP_ENV','DATABASE_URL','SECRET_KEY','BACKEND_CORS_ORIGINS']:
        monkeypatch.delenv(name,raising=False)
    with pytest.raises(ValidationError):
        Settings(_env_file=None,**values)
