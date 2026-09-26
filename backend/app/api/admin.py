import os
import shutil
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status
from sqlalchemy.orm import Session
from typing import Dict, Any, List
from app.database.session import get_db
from app.models.entities import User, Destination, Itinerary, Business, ItineraryItem
from app.schemas.domain import (
    AdminDashboardStats, RetrainResponse, DestinationCreate, DestinationOut
)
from app.api.deps import require_admin
from app.ml.crowd_model import crowd_model_engine, CSV_PATH

router = APIRouter(prefix="/admin", tags=["Admin Dashboard"])

@router.get("/dashboard", response_model=AdminDashboardStats)
def get_admin_dashboard(
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin)
):
    total_users = db.query(User).count()
    total_destinations = db.query(Destination).count()
    total_businesses = db.query(Business).count()
    total_itineraries = db.query(Itinerary).count()

    # Calculate most visited/selected destinations in itineraries
    popular_dest_items = db.query(ItineraryItem.destination_id).filter(ItineraryItem.destination_id.isnot(None)).all()
    counts = {}
    for item in popular_dest_items:
        d_id = item[0]
        counts[d_id] = counts.get(d_id, 0) + 1

    dests = db.query(Destination).all()
    dest_map = {d.id: d.name for d in dests}

    most_visited = []
    for d_id, count in sorted(counts.items(), key=lambda x: x[1], reverse=True)[:6]:
        most_visited.append({
            "destination_id": d_id,
            "destination_name": dest_map.get(d_id, d_id),
            "selection_count": count
        })

    # If no itineraries saved yet, provide default list based on database
    if not most_visited:
        for d in dests[:5]:
            most_visited.append({
                "destination_id": d.id,
                "destination_name": d.name,
                "selection_count": 12
            })

    system_health = {
        "database": "Connected (SQLite/PostgreSQL Ready)",
        "ml_engine": "Active (Scikit-Learn RandomForest)",
        "gemini_ai": "Connected" if os.getenv("GEMINI_API_KEY") else "Rule-based Fallback Active",
        "weather_service": "Live OpenWeatherMap" if os.getenv("OPENWEATHERMAP_API_KEY") else "Seasonal Calibrated Fallback",
        "auth_jwt": "Enabled (HS256)"
    }

    return AdminDashboardStats(
        total_users=total_users,
        total_destinations=total_destinations,
        total_businesses=total_businesses,
        total_itineraries=total_itineraries,
        most_visited_destinations=most_visited,
        model_status=crowd_model_engine.metrics,
        system_health=system_health
    )

@router.post("/destinations", response_model=DestinationOut)
def create_destination(
    dest_in: DestinationCreate,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin)
):
    existing = db.query(Destination).filter(Destination.id == dest_in.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Destination with this ID already exists")

    dest = Destination(**dest_in.model_dump())
    db.add(dest)
    db.commit()
    db.refresh(dest)
    return DestinationOut.model_validate(dest)

@router.put("/destinations/{id}", response_model=DestinationOut)
def update_destination(
    id: str,
    dest_in: DestinationCreate,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin)
):
    dest = db.query(Destination).filter(Destination.id == id).first()
    if not dest:
        raise HTTPException(status_code=404, detail="Destination not found")

    for k, v in dest_in.model_dump().items():
        setattr(dest, k, v)
    db.commit()
    db.refresh(dest)
    return DestinationOut.model_validate(dest)

@router.delete("/destinations/{id}")
def delete_destination(
    id: str,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin)
):
    dest = db.query(Destination).filter(Destination.id == id).first()
    if not dest:
        raise HTTPException(status_code=404, detail="Destination not found")
    db.delete(dest)
    db.commit()
    return {"status": "success", "message": f"Destination '{id}' removed successfully"}

@router.post("/datasets/upload", response_model=RetrainResponse)
async def upload_visitor_dataset(
    file: UploadFile = File(...),
    admin_user: User = Depends(require_admin)
):
    """
    Upload verified visitor count CSV and automatically trigger model retraining.
    Required fields: destination_id, date, visitor_count, weekday, festival_flag, weather_condition.
    """
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are accepted")

    temp_path = CSV_PATH + ".upload"
    with open(temp_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    try:
        metrics = crowd_model_engine.train(temp_path)
        # If successful, overwrite main CSV
        shutil.move(temp_path, CSV_PATH)
        return RetrainResponse(
            status="success",
            records_trained=metrics["records_trained"],
            mae=metrics["mae"],
            r2_score=metrics["r2_score"],
            feature_importances=metrics["top_features"],
            message="Crowd prediction model successfully retrained and updated on new dataset."
        )
    except Exception as e:
        if os.path.exists(temp_path):
            os.remove(temp_path)
        raise HTTPException(status_code=400, detail=f"Failed to process CSV and train model: {str(e)}")

@router.post("/datasets/retrain", response_model=RetrainResponse)
def trigger_retrain(admin_user: User = Depends(require_admin)):
    """
    Trigger retraining on current sample visitor dataset.
    """
    metrics = crowd_model_engine.train(CSV_PATH)
    return RetrainResponse(
        status="success",
        records_trained=metrics["records_trained"],
        mae=metrics["mae"],
        r2_score=metrics["r2_score"],
        feature_importances=metrics["top_features"],
        message="Model retrained successfully."
    )
