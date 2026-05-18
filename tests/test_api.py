"""API smoke tests — health, root, model metadata."""
import pytest


@pytest.mark.asyncio
async def test_root(client):
    response = await client.get("/")
    assert response.status_code == 200
    assert "NeuroVision" in response.json()["message"]


@pytest.mark.asyncio
async def test_health_endpoint(client):
    response = await client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] in ("ok", "degraded")
    assert body["database"] in ("connected", "unavailable")
    assert "model_loaded" in body


@pytest.mark.asyncio
async def test_model_info(client):
    response = await client.get("/api/v1/model-info")
    assert response.status_code == 200
    data = response.json()
    assert data["architecture"] == "ResNet-18"
    assert len(data["classes"]) == 4
    assert data["confidence_threshold"] == pytest.approx(0.85, abs=0.01)


@pytest.mark.asyncio
async def test_analytics_overview_requires_auth(client):
    response = await client.get("/api/v1/analytics/overview")
    assert response.status_code == 401
