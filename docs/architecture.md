# STIP Architecture Documentation
## Smart AI Tourism Platform for Nashik, Maharashtra

### 1. Architectural Overview
STIP is designed with a modern decoupled full-stack architecture tailored for real-world reliability, sub-second responses, and offline fallback resiliency.

```mermaid
graph TD
    Client["React 19 + TypeScript + Tailwind Frontend"]
    FastAPI["FastAPI High-Performance Async Gateway"]
    ML["Scikit-Learn Crowd Intelligence Engine"]
    LLM["Google Gemini API 1.5 Flash (with RAG Context)"]
    RulePlanner["Heuristic Geographic Clustering Engine"]
    DB[("SQLAlchemy Database (SQLite / PostgreSQL)")]
    Weather["OpenWeatherMap API / Calibrated Climate Model"]
    OSM["Leaflet & OpenStreetMap Engine"]

    Client -->|REST & JWT| FastAPI
    Client -->|Interactive Tiles| OSM
    FastAPI --> DB
    FastAPI --> ML
    FastAPI -->|Online RAG| LLM
    FastAPI -->|Offline Fallback| RulePlanner
    FastAPI --> Weather
    ML -->|Trained On| Dataset["Simulated Visitor Historical Data (6,825 Samples)"]
```

---

### 2. Subsystem Breakdown

#### 2.1 Frontend Subsystem
- **Framework:** React 19 with Vite bundler.
- **Language:** TypeScript 5.x.
- **Styling:** Tailwind CSS v4, custom glassmorphism design tokens, Indian tourism cultural palette (navy blue `#0f172a`, deep teal `#0d9488`, saffron accent `#f59e0b`).
- **Mapping:** Direct Leaflet integration with OpenStreetMap tiles, custom SVG category icons, and client-side Haversine route visualizer.
- **Data Visualization:** Chart.js with responsive line forecasts and comparative bar charts.
- **Printing:** Dedicated CSS print stylesheets for exporting itineraries to PDF.

#### 2.2 Backend Subsystem
- **Gateway:** Python FastAPI (async REST framework).
- **Validation:** Pydantic v2 schemas for all request/response models.
- **ORM & Persistence:** SQLAlchemy 2.0 with connection pooling.
- **Authentication:** JWT Bearer tokens with SHA-256 / HS256 encryption and bcrypt password hashing.
- **Role-Based Access Control (RBAC):** `user` and `admin` roles, guarding dataset uploads and destination management.

#### 2.3 Machine Learning Crowd Prediction Subsystem
- **Model:** `RandomForestRegressor` (50 estimators, max depth 10, single-threaded execution for Windows stability).
- **Input Features:**
  - `destination_id` (one-hot encoded for all 15 Nashik destinations)
  - `day_of_week` (0 to 6)
  - `month` (1 to 12)
  - `is_weekend` (binary flag)
  - `is_holiday` (binary flag)
  - `festival_flag` (binary flag calibrated to Nashik festival calendar: Mahashivratri, Ram Navami, Hanuman Jayanti, Shravan)
  - `weather_condition` (categorical encoding: Pleasant, Sunny, Cloudy, Rainy, Hot)
- **Evaluation Metrics:**
  - **R² Accuracy Score:** `0.8883` (~88.8% variance explained)
  - **Mean Absolute Error (MAE):** `~1,026` visitors
- **Classification Output:**
  - `LOW` (< 38 score)
  - `MEDIUM` (38 - 67 score)
  - `HIGH` (>= 68 score)
- **Retraining Pipeline:** Live CSV upload endpoint `/api/admin/datasets/upload` allows continuous updates from physical sensors or tourist counts.

#### 2.4 AI Smart Trip Planner Subsystem
- **Hybrid Architecture:**
  - **LLM Pipeline:** If `GEMINI_API_KEY` is present, formats system instructions grounded strictly by the active database items and issues structured JSON requests to Gemini 1.5 Flash.
  - **Heuristic Graph Engine:** If the Gemini API key is absent or network unreachable, an intelligent clustering engine takes over. Destinations are grouped into 4 distinct geographic zones:
    1. *Trimbak Zone:* Trimbakeshwar, Brahmagiri, Anjaneri, Coin Museum
    2. *Panchavati Zone:* Ramkund, Kalaram, Sita Gufa, Kapaleshwar
    3. *Gangapur Zone:* Sula Vineyards, York Winery, Gangapur Dam, Someshwar Waterfall
    4. *South Highway Zone:* Pandav Leni, Muktidham, Gargoti Museum
  - Prevents crisscrossing the city, ensures accurate transit times, and adds authentic Nashik culinary recommendations (Chulivarchi Misal, Sabudana Vada, Khandeshi Thali).

---

### 3. Database Schema

| Table Name | Primary Key | Foreign Keys | Key Columns |
|---|---|---|---|
| `users` | `id` (Integer) | None | `email`, `hashed_password`, `role`, `preferences` |
| `destinations` | `id` (String) | None | `name`, `category`, `latitude`, `longitude`, `opening_hours`, `entry_fee`, `tags` |
| `businesses` | `id` (String) | None | `name`, `type`, `price_range`, `area`, `latitude`, `longitude`, `cuisine` |
| `itineraries` | `id` (Integer) | `user_id -> users.id` | `title`, `start_date`, `num_days`, `total_budget`, `budget_breakdown` |
| `itinerary_items` | `id` (Integer) | `itinerary_id`, `destination_id` | `day_number`, `sequence_order`, `time_slot`, `travel_time_mins` |
| `favorites` | `id` (Integer) | `user_id`, `destination_id` | `created_at` |
| `visitor_counts` | `id` (Integer) | `destination_id` | `date`, `visitor_count`, `festival_flag`, `data_source` |
