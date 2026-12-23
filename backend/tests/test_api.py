import io
import os
import shutil
import uuid
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from app.main import app
from app.database.session import SessionLocal
from app.models.entities import User, Destination
from app.ml.crowd_model import CSV_PATH, MODEL_PATH, METRICS_PATH, crowd_model_engine

client = TestClient(app)


def _login(email: str, password: str) -> str:
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200
    return resp.json()["access_token"]


def test_health_check():
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "crowd_ml" in data["services"]
    assert "connected" in data["services"]["database"]


def test_sqlite_foreign_keys_enabled():
    db = SessionLocal()
    try:
        val = db.execute(text("PRAGMA foreign_keys")).scalar()
        assert val == 1
    finally:
        db.close()


def test_cors_does_not_allow_arbitrary_origin():
    resp = client.options(
        "/api/destinations",
        headers={
            "Origin": "https://evil.example.com",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert resp.headers.get("access-control-allow-origin") != "https://evil.example.com"
    assert resp.headers.get("access-control-allow-origin") != "*"


def test_list_destinations():
    response = client.get("/api/destinations")
    assert response.status_code == 200
    destinations = response.json()
    assert len(destinations) >= 10
    names = [d["id"] for d in destinations]
    assert "trimbakeshwar" in names
    assert "sula-vineyards" in names


def test_destination_filter_and_search():
    response = client.get("/api/destinations?category=Religious")
    assert response.status_code == 200
    destinations = response.json()
    assert len(destinations) > 0
    for d in destinations:
        assert "Religious" in d["category"]

    resp_loc = client.get("/api/destinations?search=Sinnar")
    assert resp_loc.status_code == 200
    assert any(d["id"] == "gargoti-museum" for d in resp_loc.json())


def test_get_single_destination_and_404():
    response = client.get("/api/destinations/trimbakeshwar")
    assert response.status_code == 200
    data = response.json()
    assert data["name"] == "Trimbakeshwar Jyotirlinga Temple"
    assert data["latitude"] == 19.9322
    assert data["longitude"] == 73.5308

    resp_404 = client.get("/api/destinations/does-not-exist-xyz")
    assert resp_404.status_code == 404


def test_crowd_prediction_and_invalid_date():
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

    bad_resp = client.post("/api/crowd/predict", json={
        "destination_id": "trimbakeshwar",
        "target_date": "not-a-date",
    })
    assert bad_resp.status_code == 400


def test_crowd_trends_and_metrics():
    response = client.get("/api/crowd/trends?destination_id=sula-vineyards&days=5&weather_condition=Rainy")
    assert response.status_code == 200
    trends = response.json()
    assert len(trends) == 5
    assert "crowd_score" in trends[0]

    metrics_resp = client.get("/api/crowd/metrics")
    assert metrics_resp.status_code == 200
    assert "r2_score" in metrics_resp.json()
    assert "records_trained" in metrics_resp.json()


def test_all_destinations_crowd():
    response = client.get("/api/crowd/destinations")
    assert response.status_code == 200
    statuses = response.json()
    assert len(statuses) >= 10


def test_itinerary_generation_respects_interests_and_validates_date():
    payload_wine = {
        "starting_location": "CBS Nashik",
        "travel_date": "2026-10-15",
        "num_days": 1,
        "total_budget": 6000,
        "num_travelers": 2,
        "interests": ["wine"],
        "preferred_travel_mode": "Cab / Taxi",
        "pace": "balanced"
    }
    response = client.post("/api/itineraries/generate", json=payload_wine)
    assert response.status_code == 200
    data = response.json()
    assert data["num_days"] == 1
    assert len(data["items"]) >= 3
    dest_ids = [i["destination_id"] for i in data["items"] if i["destination_id"]]
    assert "sula-vineyards" in dest_ids or "york-winery" in dest_ids
    assert "Accommodation" in data["budget_breakdown"]
    assert len(data["local_tips"]) > 0

    bad_resp = client.post("/api/itineraries/generate", json={**payload_wine, "travel_date": "15-10-2026"})
    assert bad_resp.status_code == 400


def test_businesses_distance_and_404():
    response = client.get("/api/businesses?destination_id=trimbakeshwar")
    assert response.status_code == 200
    businesses = response.json()
    assert len(businesses) > 0
    assert businesses[0]["distance_km"] is not None

    bad_resp = client.get("/api/businesses?destination_id=invalid-dest")
    assert bad_resp.status_code == 404


def test_weather_endpoint():
    resp = client.get("/api/weather/current")
    assert resp.status_code == 200
    data = resp.json()
    assert "temperature_c" in data
    assert "is_live" in data
    assert "source" in data


def test_chatbot_queries():
    for msg in [
        "What places can I visit in Nashik in one day?",
        "Recommend hotels in Nashik",
        "Famous Nashik misal spots",
        "What is the crowd at Trimbakeshwar today?",
        "What is the weather in Nashik?"
    ]:
        response = client.post("/api/chat", json={"message": msg, "history": []})
        assert response.status_code == 200
        data = response.json()
        assert len(data["reply"]) > 30


def test_auth_login_tourist_and_admin():
    t_token = _login("tourist@nashik.com", "Tourist@Nashik2026")
    a_token = _login("admin@stip-nashik.gov.in", "Admin@Nashik2026")

    me_resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {t_token}"})
    assert me_resp.status_code == 200
    assert me_resp.json()["role"] == "user"

    admin_me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {a_token}"})
    assert admin_me.status_code == 200
    assert admin_me.json()["role"] == "admin"

    bad_token = client.get("/api/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"})
    assert bad_token.status_code == 401


def test_register_favorites_itinerary_isolation_and_cleanup():
    uniq = uuid.uuid4().hex[:8]
    email_a = f"test_a_{uniq}@example.com"
    email_b = f"test_b_{uniq}@example.com"

    # Weak password rejected
    weak_resp = client.post("/api/auth/register", json={
        "email": email_a, "password": "123", "full_name": "Weak User"
    })
    assert weak_resp.status_code == 422

    # Register user A & B
    reg_a = client.post("/api/auth/register", json={
        "email": email_a, "password": "Password@123", "full_name": "User Alpha"
    })
    assert reg_a.status_code == 201
    token_a = reg_a.json()["access_token"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    dup_resp = client.post("/api/auth/register", json={
        "email": email_a, "password": "Password@123", "full_name": "User Alpha"
    })
    assert dup_resp.status_code == 400

    reg_b = client.post("/api/auth/register", json={
        "email": email_b, "password": "Password@123", "full_name": "User Beta"
    })
    assert reg_b.status_code == 201
    token_b = reg_b.json()["access_token"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    try:
        # Favorites isolation
        fav_add = client.post("/api/destinations/ramkund/favorite", headers=headers_a)
        assert fav_add.status_code == 200 and fav_add.json()["is_favorite"] is True

        favs_a = client.get("/api/destinations/user/favorites", headers=headers_a).json()
        favs_b = client.get("/api/destinations/user/favorites", headers=headers_b).json()
        assert any(d["id"] == "ramkund" for d in favs_a)
        assert len(favs_b) == 0

        # Itinerary save requires auth & is isolated
        plan = client.post("/api/itineraries/generate", json={
            "starting_location": "CBS Nashik",
            "travel_date": "2026-11-10",
            "num_days": 1,
            "total_budget": 4000,
            "num_travelers": 2,
            "interests": ["temples"],
            "preferred_travel_mode": "Cab / Taxi",
            "pace": "balanced"
        }).json()

        unauth_save = client.post("/api/itineraries/save", json=plan)
        assert unauth_save.status_code == 401

        saved = client.post("/api/itineraries/save", json=plan, headers=headers_a)
        assert saved.status_code == 200
        itin_id = saved.json()["id"]

        # IDOR protection on GET & DELETE
        assert client.get(f"/api/itineraries/{itin_id}").status_code == 401
        assert client.get(f"/api/itineraries/{itin_id}", headers=headers_b).status_code == 403
        assert client.get(f"/api/itineraries/{itin_id}", headers=headers_a).status_code == 200
        assert client.delete(f"/api/itineraries/{itin_id}", headers=headers_b).status_code == 403
        assert client.delete(f"/api/itineraries/{itin_id}", headers=headers_a).status_code == 200
    finally:
        # Clean up test users (CASCADE deletes favorites/itineraries)
        db = SessionLocal()
        try:
            for e in (email_a, email_b):
                u = db.query(User).filter(User.email == e).first()
                if u:
                    db.delete(u)
            db.commit()
        finally:
            db.close()


def test_admin_rbac_and_destination_crud():
    t_token = _login("tourist@nashik.com", "Tourist@Nashik2026")
    a_token = _login("admin@stip-nashik.gov.in", "Admin@Nashik2026")
    t_headers = {"Authorization": f"Bearer {t_token}"}
    a_headers = {"Authorization": f"Bearer {a_token}"}

    # Unauthorized / non-admin blocked
    assert client.get("/api/admin/dashboard").status_code == 401
    assert client.get("/api/admin/dashboard", headers=t_headers).status_code == 403

    dash = client.get("/api/admin/dashboard", headers=a_headers)
    assert dash.status_code == 200
    dash_data = dash.json()
    assert dash_data["total_destinations"] >= 15
    assert "system_health" in dash_data

    # Create -> Update -> Delete temporary test destination
    test_id = f"tmp-dest-{uuid.uuid4().hex[:6]}"
    dest_payload = {
        "id": test_id,
        "name": "Temp Test Attraction",
        "category": "Nature",
        "description": "Temporary test destination for automated API verification.",
        "latitude": 20.0,
        "longitude": 73.75,
        "address": "Nashik, Maharashtra",
        "locality": "Gangapur Road",
        "opening_hours": "09:00 AM - 05:00 PM",
        "entry_fee": "Free",
        "estimated_visit_duration_mins": 45,
        "best_time_to_visit": "Morning",
        "accessibility_info": "Accessible",
        "tags": ["test"]
    }
    try:
        assert client.post("/api/admin/destinations", json=dest_payload, headers=t_headers).status_code == 403
        created = client.post("/api/admin/destinations", json=dest_payload, headers=a_headers)
        assert created.status_code == 201

        update_body = {k: v for k, v in dest_payload.items() if k != "id"}
        update_body["name"] = "Temp Test Attraction Updated"
        updated = client.put(f"/api/admin/destinations/{test_id}", json=update_body, headers=a_headers)
        assert updated.status_code == 200
        assert updated.json()["name"] == "Temp Test Attraction Updated"

        deleted = client.delete(f"/api/admin/destinations/{test_id}", headers=a_headers)
        assert deleted.status_code == 200
    finally:
        db = SessionLocal()
        try:
            d = db.query(Destination).filter(Destination.id == test_id).first()
            if d:
                db.delete(d)
                db.commit()
        finally:
            db.close()


def test_admin_csv_upload_validation():
    a_token = _login("admin@stip-nashik.gov.in", "Admin@Nashik2026")
    t_token = _login("tourist@nashik.com", "Tourist@Nashik2026")
    a_headers = {"Authorization": f"Bearer {a_token}"}
    t_headers = {"Authorization": f"Bearer {t_token}"}

    # Non-admin rejected
    resp = client.post(
        "/api/admin/datasets/upload",
        files={"file": ("data.csv", b"destination_id,date,visitor_count\n", "text/csv")},
        headers=t_headers,
    )
    assert resp.status_code == 403

    # Non-CSV rejected
    resp = client.post(
        "/api/admin/datasets/upload",
        files={"file": ("bad.txt", b"hello", "text/plain")},
        headers=a_headers,
    )
    assert resp.status_code == 400

    # Empty CSV rejected
    resp = client.post(
        "/api/admin/datasets/upload",
        files={"file": ("empty.csv", b"", "text/csv")},
        headers=a_headers,
    )
    assert resp.status_code == 400

    # Missing required columns rejected
    resp = client.post(
        "/api/admin/datasets/upload",
        files={"file": ("bad_cols.csv", b"foo,bar\n1,2\n", "text/csv")},
        headers=a_headers,
    )
    assert resp.status_code == 400

    # Valid minimal CSV (without derived columns) accepted & then restored
    csv_backup = open(CSV_PATH, "rb").read() if os.path.exists(CSV_PATH) else None
    model_backup = open(MODEL_PATH, "rb").read() if os.path.exists(MODEL_PATH) else None
    metrics_backup = open(METRICS_PATH, "rb").read() if os.path.exists(METRICS_PATH) else None
    try:
        rows = ["destination_id,date,visitor_count,festival_flag,weather_condition"]
        for day in range(1, 16):
            rows.append(f"trimbakeshwar,2026-01-{day:02d},{5000 + day * 200},0,Pleasant")
        minimal_csv = "\n".join(rows).encode("utf-8")

        resp = client.post(
            "/api/admin/datasets/upload",
            files={"file": ("minimal.csv", minimal_csv, "text/csv")},
            headers=a_headers,
        )
        assert resp.status_code == 200
        assert resp.json()["records_trained"] == 15
    finally:
        if csv_backup is not None:
            with open(CSV_PATH, "wb") as f:
                f.write(csv_backup)
        if model_backup is not None:
            with open(MODEL_PATH, "wb") as f:
                f.write(model_backup)
        if metrics_backup is not None:
            with open(METRICS_PATH, "wb") as f:
                f.write(metrics_backup)
        crowd_model_engine.load_or_train()

