import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

from app.database.session import engine, Base
from app.database.seed import seed
from app.api import auth, destinations, itineraries, crowd, businesses, chat, weather, admin

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize database tables and seed verified data on startup
    Base.metadata.create_all(bind=engine)
    try:
        seed()
    except Exception as e:
        print(f"Startup seeding notice: {e}")
    yield

app = FastAPI(
    title="STIP Nashik API – Smart AI Tourism Platform",
    description="Intelligent Tourism Platform for Nashik, Maharashtra featuring AI Trip Planning, Crowd Prediction, Interactive Maps, and Hotel Discovery.",
    version="1.0.0",
    lifespan=lifespan
)

# CORS configuration for React frontend
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "*"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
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
def health_check():
    return {
        "status": "healthy",
        "services": {
            "database": "sqlite/postgresql",
            "crowd_ml": "operational",
            "trip_planner": "operational",
            "chatbot": "operational"
        }
    }
