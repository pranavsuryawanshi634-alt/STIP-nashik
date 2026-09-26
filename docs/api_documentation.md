# STIP Nashik REST API Documentation

Base URL: `http://localhost:8000/api`
Interactive Swagger Documentation: `http://localhost:8000/docs`

---

## 1. Authentication (`/api/auth`)

### `POST /api/auth/register`
Create a new tourist or administrator account.
- **Request Body:**
  ```json
  {
    "email": "tourist@example.com",
    "password": "SecurePassword123",
    "full_name": "Rohan Deshmukh"
  }
  ```
- **Response (201 Created):**
  ```json
  {
    "access_token": "eyJhbGciOi...",
    "token_type": "bearer",
    "user": {
      "id": 1,
      "email": "tourist@example.com",
      "full_name": "Rohan Deshmukh",
      "role": "user"
    }
  }
  ```

### `POST /api/auth/login`
Authenticate user and return JWT bearer token.
- **Request Body:**
  ```json
  {
    "email": "tourist@nashik.com",
    "password": "Tourist@Nashik2026"
  }
  ```

### `GET /api/auth/me`
Retrieve currently authenticated user profile.
- **Headers:** `Authorization: Bearer <token>`

---

## 2. Destinations (`/api/destinations`)

### `GET /api/destinations`
List all tourist attractions with optional category, search, or locality filters.
- **Query Parameters:**
  - `category` (optional): `Religious`, `Nature`, `Heritage`, `Adventure`, `Culture`
  - `search` (optional): Keyword search
  - `locality` (optional): Filter by locality (e.g. `Panchavati`, `Trimbak`)

### `GET /api/destinations/{id}`
Retrieve detailed information for a single attraction.

### `POST /api/destinations/{id}/favorite`
Toggle destination bookmark for current user.
- **Headers:** `Authorization: Bearer <token>`

---

## 3. AI Smart Trip Planner (`/api/itineraries`)

### `POST /api/itineraries/generate`
Generate an optimized day-by-day travel plan.
- **Request Body:**
  ```json
  {
    "starting_location": "Central Bus Stand (CBS), Nashik",
    "travel_date": "2026-10-15",
    "num_days": 2,
    "total_budget": 6000,
    "num_travelers": 2,
    "interests": ["temples", "wine", "food"],
    "preferred_travel_mode": "Cab / Taxi",
    "pace": "balanced"
  }
  ```
- **Response (200 OK):**
  Returns complete day-wise timeline with time slots, activities, transit times, budget breakdown, and verified local tips.

### `POST /api/itineraries/save`
Save an itinerary to the logged-in user profile.

### `GET /api/itineraries`
List all saved itineraries for the logged-in user.

### `DELETE /api/itineraries/{id}`
Delete a saved itinerary.

---

## 4. Crowd Prediction (`/api/crowd`)

### `POST /api/crowd/predict`
Predict crowd level and index for a destination.
- **Request Body:**
  ```json
  {
    "destination_id": "trimbakeshwar",
    "target_date": "2026-10-04",
    "weather_condition": "Pleasant"
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "destination_id": "trimbakeshwar",
    "destination_name": "Trimbakeshwar Jyotirlinga Temple",
    "target_date": "2026-10-04",
    "weekday": "Sunday",
    "crowd_category": "MEDIUM",
    "crowd_score": 44,
    "confidence": 0.88,
    "recommended_time": "Morning (08:30 AM - 11:00 AM) or Late Afternoon (04:00 PM - 06:00 PM)",
    "factors": {
      "is_weekend": true,
      "is_festival": false,
      "season": "Monsoon",
      "estimated_visitors": 15400
    },
    "disclaimer": "DEMO ESTIMATE – Based on simulated historical patterns, not live visitor counts."
  }
  ```

### `GET /api/crowd/trends`
Get 7-day crowd forecast for line charts.
- **Query Parameters:** `destination_id=trimbakeshwar&days=7`

### `GET /api/crowd/destinations`
Get crowd comparisons across all attractions for a given date.

---

## 5. Hotels & Dining (`/api/businesses`)

### `GET /api/businesses`
Discover verified hotels, vineyard stays, and restaurants.
- **Query Parameters:**
  - `type`: `Hotel` or `Restaurant`
  - `area`: Area filter (e.g. `Gangapur Road`, `Ambad`)
  - `price_range`: `Budget`, `Mid-range`, `Luxury`
  - `destination_id`: Calculates Haversine distance in km from this tourist attraction

---

## 6. AI Tourism Chatbot (`/api/chat`)

### `POST /api/chat`
Ask STIP Travel Assistant questions about Nashik tourism.
- **Request Body:**
  ```json
  {
    "message": "What places can I visit in Nashik in one day?",
    "history": []
  }
  ```

---

## 7. Admin Portal (`/api/admin`)
*(Requires Administrator Bearer Token)*

### `GET /api/admin/dashboard`
Returns total counts, most visited places, and system health status.

### `POST /api/admin/datasets/upload`
Upload a new visitor CSV file and automatically trigger scikit-learn model retraining.
