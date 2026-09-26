import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health_check():
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "crowd_ml" in data["services"]

def test_list_destinations():
    response = client.get("/api/destinations")
    assert response.status_code == 200
    destinations = response.json()
    assert len(destinations) >= 10
    # Verify Trimbakeshwar is present
    names = [d["id"] for d in destinations]
    assert "trimbakeshwar" in names
    assert "sula-vineyards" in names

def test_destination_filter():
    response = client.get("/api/destinations?category=Religious")
    assert response.status_code == 200
    destinations = response.json()
    assert len(destinations) > 0
    for d in destinations:
        assert "Religious" in d["category"]

def test_get_single_destination():
    response = client.get("/api/destinations/trimbakeshwar")
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "Trimbakeshwar Jyotirlinga Temple"
    assert data["latitude"] == 19.9322
    assert data["longitude"] == 73.5308

def test_crowd_prediction():
    payload = {
        "destination_id": "trimbakeshwar",
        "target_date": "2026-10-04",
        "weather_condition": "Pleasant"
    }
    response = client.post("/api/crowd/predict", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["destination_id"] == "trimbakeshwar"
    assert data["crowd_category"] in ["LOW", "MEDIUM", "HIGH"]
    assert 0 <= data["crowd_score"] <= 100
    assert "DEMO ESTIMATE" in data["disclaimer"]

def test_crowd_trends():
    response = client.get("/api/crowd/trends?destination_id=sula-vineyards&days=5")
    assert response.status_code == 200
    trends = response.json()
    assert len(trends) == 5
    assert "crowd_score" in trends[0]

def test_all_destinations_crowd():
    response = client.get("/api/crowd/destinations")
    assert response.status_code == 200
    statuses = response.json()
    assert len(statuses) >= 10

def test_itinerary_generation():
    payload = {
        "starting_location": "CBS Nashik",
        "travel_date": "2026-10-15",
        "num_days": 2,
        "total_budget": 6000,
        "num_travelers": 2,
        "interests": ["temples", "wine", "food"],
        "preferred_travel_mode": "Cab / Taxi",
        "pace": "balanced"
    }
    response = client.post("/api/itineraries/generate", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["num_days"] == 2
    assert len(data["items"]) >= 4
    assert "Accommodation" in data["budget_breakdown"]
    assert len(data["local_tips"]) > 0

def test_businesses_and_distance():
    response = client.get("/api/businesses?destination_id=trimbakeshwar")
    assert response.status_code == 200
    businesses = response.json()
    assert len(businesses) > 0
    # First business should have distance_km calculated
    assert businesses[0]["distance_km"] is not None

def test_chatbot_query():
    payload = {
        "message": "What places can I visit in Nashik in one day?",
        "history": []
    }
    response = client.post("/api/chat", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert len(data["reply"]) > 50
    assert len(data["suggested_places"]) > 0

def test_auth_login_tourist():
    payload = {
        "email": "tourist@nashik.com",
        "password": "Tourist@Nashik2026"
    }
    response = client.post("/api/auth/login", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["user"]["email"] == "tourist@nashik.com"

def test_auth_login_admin():
    payload = {
        "email": "admin@stip-nashik.gov.in",
        "password": "Admin@Nashik2026"
    }
    response = client.post("/api/auth/login", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["user"]["role"] == "admin"
