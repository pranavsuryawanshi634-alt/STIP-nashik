from pydantic import BaseModel, ConfigDict, EmailStr, Field
from typing import List, Optional, Dict, Any
from datetime import datetime

# --- AUTH SCHEMAS ---
class UserBase(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)

class UserCreate(UserBase):
    password: str = Field(min_length=6, max_length=128)

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserOut(UserBase):
    id: int
    role: str
    created_at: datetime
    preferences: Optional[Dict[str, Any]] = None

    model_config = ConfigDict(from_attributes=True)

class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut

class TokenData(BaseModel):
    email: Optional[str] = None
    role: Optional[str] = None

# --- DESTINATION SCHEMAS ---
class DestinationBase(BaseModel):
    id: str = Field(min_length=2, max_length=100, pattern=r"^[a-z0-9][a-z0-9_-]*$")
    name: str = Field(min_length=2, max_length=255)
    category: str = Field(min_length=2, max_length=100)
    subcategory: Optional[str] = None
    description: str = Field(min_length=5)
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    address: str = Field(min_length=2, max_length=255)
    locality: str = Field(min_length=2, max_length=150)
    opening_hours: str = "Check locally"
    entry_fee: str = "Free"
    estimated_visit_duration_mins: int = Field(default=60, ge=10, le=720)
    best_time_to_visit: str = "Morning or late afternoon"
    accessibility_info: str = "Partially accessible"
    official_website: Optional[str] = None
    image_url: Optional[str] = None
    tags: List[str] = []
    is_verified: bool = True

class DestinationCreate(DestinationBase):
    pass

class DestinationUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    category: str = Field(min_length=2, max_length=100)
    subcategory: Optional[str] = None
    description: str = Field(min_length=5)
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    address: str = Field(min_length=2, max_length=255)
    locality: str = Field(min_length=2, max_length=150)
    opening_hours: str = "Check locally"
    entry_fee: str = "Free"
    estimated_visit_duration_mins: int = Field(default=60, ge=10, le=720)
    best_time_to_visit: str = "Morning or late afternoon"
    accessibility_info: str = "Partially accessible"
    official_website: Optional[str] = None
    image_url: Optional[str] = None
    tags: List[str] = []
    is_verified: bool = True

class DestinationOut(BaseModel):
    id: str
    name: str
    category: str
    subcategory: Optional[str] = None
    description: str
    latitude: float
    longitude: float
    address: str
    locality: str
    opening_hours: str = "Check locally"
    entry_fee: str = "Free"
    estimated_visit_duration_mins: int = 60
    best_time_to_visit: str = "Morning or late afternoon"
    accessibility_info: str = "Partially accessible"
    official_website: Optional[str] = None
    image_url: Optional[str] = None
    tags: List[str] = []
    is_verified: bool = True
    created_at: datetime
    is_favorite: Optional[bool] = False

    model_config = ConfigDict(from_attributes=True)

# --- BUSINESS SCHEMAS ---
class BusinessBase(BaseModel):
    id: str
    name: str
    type: str # Hotel, Restaurant, Cafe, Street Food
    category: str
    cuisine: Optional[str] = None
    price_range: str # Budget, Mid-range, Luxury
    area: str
    address: str
    latitude: float
    longitude: float
    contact_phone: Optional[str] = None
    website: Optional[str] = None
    rating: float = 4.0
    image_url: Optional[str] = None
    description: Optional[str] = None
    is_verified: bool = True

class BusinessOut(BusinessBase):
    distance_km: Optional[float] = None

    model_config = ConfigDict(from_attributes=True)

# --- ITINERARY SCHEMAS ---
class ItineraryGenerateRequest(BaseModel):
    starting_location: str = "Central Bus Stand (CBS), Nashik"
    travel_date: str # YYYY-MM-DD
    num_days: int = Field(default=1, ge=1, le=5)
    total_budget: float = Field(default=5000.0, ge=500.0)
    num_travelers: int = Field(default=2, ge=1, le=20)
    interests: List[str] = ["temples", "nature", "history", "food"]
    preferred_travel_mode: str = "Cab / Taxi" # Cab / Taxi, Public Bus, Two-Wheeler, Auto-rickshaw
    pace: str = "balanced" # relaxed, balanced, packed

class ItineraryItemOut(BaseModel):
    id: Optional[int] = None
    day_number: int
    sequence_order: int
    destination_id: Optional[str] = None
    destination_name: Optional[str] = None
    destination_image: Optional[str] = None
    destination_category: Optional[str] = None
    time_slot: str
    activity_title: str
    duration_mins: int
    travel_time_mins: int
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    notes: Optional[str] = None

class ItineraryOut(BaseModel):
    id: Optional[int] = None
    user_id: Optional[int] = None
    title: str
    starting_location: str
    start_date: str
    num_days: int
    total_budget: float
    num_travelers: int
    travel_mode: str
    pace: str
    interests: List[str]
    budget_breakdown: Dict[str, float]
    local_tips: List[str]
    generated_by: str
    created_at: Optional[datetime] = None
    items: List[ItineraryItemOut]

    model_config = ConfigDict(from_attributes=True)

# --- CROWD PREDICTION SCHEMAS ---
class CrowdPredictRequest(BaseModel):
    destination_id: str
    target_date: str # YYYY-MM-DD
    weather_condition: Optional[str] = "Pleasant"

class CrowdPredictResponse(BaseModel):
    destination_id: str
    destination_name: str
    target_date: str
    weekday: str
    crowd_category: str # LOW, MEDIUM, HIGH
    crowd_score: int # 0 - 100
    confidence: float
    recommended_time: str
    factors: Dict[str, Any]
    disclaimer: str = "DEMO ESTIMATE – Based on simulated historical patterns, not live visitor counts."
    data_source: str = "SIMULATED_MODEL"

class CrowdTrendItem(BaseModel):
    date: str
    weekday: str
    crowd_category: str
    crowd_score: int
    predicted_visitors: int

class CrowdDestinationStatus(BaseModel):
    destination_id: str
    destination_name: str
    category: str
    crowd_category: str
    crowd_score: int
    recommended_time: str

# --- CHATBOT SCHEMAS ---
class ChatMessage(BaseModel):
    role: str # "user" or "assistant"
    content: str

class ChatRequest(BaseModel):
    message: str
    history: List[ChatMessage] = []

class ChatResponse(BaseModel):
    reply: str
    suggested_places: List[str] = []
    weather_info: Optional[str] = None
    source: str = "AI_RAG_ASSISTANT"

# --- ADMIN SCHEMAS ---
class AdminDashboardStats(BaseModel):
    total_users: int
    total_destinations: int
    total_businesses: int
    total_itineraries: int
    most_visited_destinations: List[Dict[str, Any]]
    model_status: Dict[str, Any]
    system_health: Dict[str, str]

class RetrainResponse(BaseModel):
    status: str
    records_trained: int
    mae: float
    r2_score: float
    feature_importances: Dict[str, float]
    message: str
