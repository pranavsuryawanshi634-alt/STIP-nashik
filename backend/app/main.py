import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session
from dotenv import load_dotenv

load_dotenv()

from app.database.session import engine, Base, get_db, DATABASE_URL
from app.database.seed import seed
from app.api import auth, destinations, itineraries, crowd, businesses, chat, weather, admin
from app.ml.crowd_model import crowd_model_engine

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize database tables and seed verified data on startup
    Base.metadata.create_all(bind=engine)
    try:
        seed()
    except Exception as e:
        print(f"Startup seeding notice: {e}")
    # Sync ML engine destination metadata with database
    try:
        from app.database.session import SessionLocal
        from app.models.entities import Destination
        db = SessionLocal()
        try:
            db_dests = db.query(Destination).all()
            crowd_model_engine.sync_destinations_from_db(db_dests)
        finally:
            db.close()
    except Exception as e:
        print(f"ML destination sync notice: {e}")
    yield

app = FastAPI(
    title="STIP Nashik API – Smart AI Tourism Platform",
    description="Intelligent Tourism Platform for Nashik, Maharashtra featuring AI Trip Planning, Crowd Prediction, Interactive Maps, and Hotel Discovery.",
    version="1.0.0",
    lifespan=lifespan
)

# Strict CORS configuration for React frontend (no wildcard with credentials)
default_origins = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000"
raw_origins = os.getenv("CORS_ORIGINS", default_origins)
origins = [o.strip() for o in raw_origins.split(",") if o.strip() and o.strip() != "*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)

# Include API routers
app.include_router(auth.router, prefix="/api")
app.include_router(destinations.router, prefix="/api")
app.include_router(itineraries.router, prefix="/api")
app.include_router(crowd.router, prefix="/api")
app.include_router(businesses.router, prefix="/api")
app.include_router(chat.router, prefix="/api")
app.include_router(weather.router, prefix="/api")
app.include_router(admin.router, prefix="/api")

@app.get("/")
def root():
    return {
        "platform": "STIP – Smart AI Tourism Platform for Nashik",
        "city": "Nashik, Maharashtra, India",
        "version": "1.0.0",
        "docs_url": "/docs",
        "status": "online"
    }

@app.get("/api/health")
def health_check(db: Session = Depends(get_db)):
    db_ok = False
    db_type = "sqlite" if DATABASE_URL.startswith("sqlite") else "postgresql"
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:
        db_ok = False

    ml_ok = crowd_model_engine.model is not None
    gemini_configured = bool(os.getenv("GEMINI_API_KEY", "").strip())
    weather_configured = bool(os.getenv("OPENWEATHERMAP_API_KEY", "").strip())

    overall = "healthy" if db_ok else "degraded"
    return {
        "status": overall,
        "services": {
            "database": f"{db_type} ({'connected' if db_ok else 'error'})",
            "crowd_ml": "operational (simulated model)" if ml_ok else "model unavailable",
            "trip_planner": "gemini_configured" if gemini_configured else "heuristic_fallback",
            "chatbot": "gemini_configured" if gemini_configured else "knowledge_base_fallback",
            "weather": "openweathermap_configured" if weather_configured else "seasonal_fallback"
        }
    }
