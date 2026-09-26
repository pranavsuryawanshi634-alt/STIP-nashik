import datetime
from sqlalchemy import (
    Column, Integer, String, Float, Text, Boolean, DateTime, ForeignKey, JSON
)
from sqlalchemy.orm import relationship
from app.database.session import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(String(50), default="user", nullable=False) # "user" or "admin"
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    preferences = Column(JSON, default=dict)

    itineraries = relationship("Itinerary", back_populates="user", cascade="all, delete-orphan")
    favorites = relationship("Favorite", back_populates="user", cascade="all, delete-orphan")

class Destination(Base):
    __tablename__ = "destinations"

    id = Column(String(100), primary_key=True, index=True) # e.g. "trimbakeshwar"
    name = Column(String(255), nullable=False, index=True)
    category = Column(String(100), nullable=False, index=True) # Religious, Nature, Heritage, Adventure, Culture, Wine
    subcategory = Column(String(100), nullable=True)
    description = Column(Text, nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    address = Column(String(255), nullable=False)
    locality = Column(String(150), nullable=False)
    opening_hours = Column(String(100), default="Check locally")
    entry_fee = Column(String(100), default="Free")
    estimated_visit_duration_mins = Column(Integer, default=60)
    best_time_to_visit = Column(String(255), default="Morning or late afternoon")
    accessibility_info = Column(String(255), default="Partially accessible")
    official_website = Column(String(255), nullable=True)
    image_url = Column(String(500), nullable=True)
    tags = Column(JSON, default=list)
    is_verified = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    favorites = relationship("Favorite", back_populates="destination", cascade="all, delete-orphan")

class Business(Base):
    __tablename__ = "businesses"

    id = Column(String(100), primary_key=True, index=True)
    name = Column(String(255), nullable=False, index=True)
    type = Column(String(50), nullable=False, index=True) # Hotel, Restaurant, Cafe, Street Food
    category = Column(String(100), nullable=False)
    cuisine = Column(String(150), nullable=True)
    price_range = Column(String(100), nullable=False) # Budget, Mid-range, Luxury
    area = Column(String(100), nullable=False, index=True)
    address = Column(String(255), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    contact_phone = Column(String(100), nullable=True)
    website = Column(String(255), nullable=True)
    rating = Column(Float, default=4.0)
    image_url = Column(String(500), nullable=True)
    description = Column(Text, nullable=True)
    is_verified = Column(Boolean, default=True)

class Itinerary(Base):
    __tablename__ = "itineraries"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True) # nullable for guest saves
    title = Column(String(255), nullable=False)
    starting_location = Column(String(255), default="Central Bus Stand (CBS), Nashik")
    start_date = Column(String(50), nullable=False)
    num_days = Column(Integer, default=1)
    total_budget = Column(Float, default=5000.0)
    num_travelers = Column(Integer, default=2)
    travel_mode = Column(String(50), default="Cab / Taxi")
    pace = Column(String(50), default="balanced")
    interests = Column(JSON, default=list)
    budget_breakdown = Column(JSON, default=dict)
    local_tips = Column(JSON, default=list)
    generated_by = Column(String(50), default="hybrid") # "gemini_ai" or "heuristic_engine"
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="itineraries")
    items = relationship("ItineraryItem", back_populates="itinerary", cascade="all, delete-orphan", order_by="ItineraryItem.day_number, ItineraryItem.sequence_order")

class ItineraryItem(Base):
    __tablename__ = "itinerary_items"

    id = Column(Integer, primary_key=True, index=True)
    itinerary_id = Column(Integer, ForeignKey("itineraries.id", ondelete="CASCADE"), nullable=False)
    day_number = Column(Integer, nullable=False)
    sequence_order = Column(Integer, nullable=False)
    destination_id = Column(String(100), ForeignKey("destinations.id", ondelete="SET NULL"), nullable=True)
    time_slot = Column(String(100), nullable=False) # e.g. "09:00 AM - 11:00 AM"
    activity_title = Column(String(255), nullable=False)
    duration_mins = Column(Integer, default=60)
    travel_time_mins = Column(Integer, default=20)
    notes = Column(Text, nullable=True)

    itinerary = relationship("Itinerary", back_populates="items")
    destination = relationship("Destination")

class Favorite(Base):
    __tablename__ = "favorites"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    destination_id = Column(String(100), ForeignKey("destinations.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="favorites")
    destination = relationship("Destination", back_populates="favorites")

class VisitorCount(Base):
    __tablename__ = "visitor_counts"

    id = Column(Integer, primary_key=True, index=True)
    destination_id = Column(String(100), ForeignKey("destinations.id", ondelete="CASCADE"), nullable=False)
    date = Column(String(50), nullable=False, index=True)
    weekday = Column(String(20), nullable=False)
    visitor_count = Column(Integer, nullable=False)
    festival_flag = Column(Integer, default=0)
    festival_name = Column(String(100), default="None")
    weather_condition = Column(String(50), default="Pleasant")
    data_source = Column(String(100), default="SIMULATED_HISTORICAL_NASHIK")

class CrowdPrediction(Base):
    __tablename__ = "crowd_predictions"

    id = Column(Integer, primary_key=True, index=True)
    destination_id = Column(String(100), nullable=False, index=True)
    target_date = Column(String(50), nullable=False)
    crowd_category = Column(String(20), nullable=False) # LOW, MEDIUM, HIGH
    crowd_score = Column(Integer, nullable=False) # 0 - 100
    confidence = Column(Float, default=0.88)
    recommended_time = Column(String(100), default="Morning 07:00 AM - 09:30 AM")
    data_source = Column(String(100), default="SIMULATED_MODEL")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
