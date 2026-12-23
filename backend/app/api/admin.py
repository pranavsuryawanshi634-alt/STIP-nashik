import os
import shutil
import tempfile
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.models.entities import User, Destination, Itinerary, Business, ItineraryItem
from app.schemas.domain import (
    AdminDashboardStats, RetrainResponse, DestinationCreate, DestinationUpdate, DestinationOut
)
from app.api.deps import require_admin
from app.ml.crowd_model import crowd_model_engine, CSV_PATH

router = APIRouter(prefix="/admin", tags=["Admin Dashboard"])

MAX_CSV_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB

@router.get("/dashboard", response_model=AdminDashboardStats)
def get_admin_dashboard(
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin)
):
    total_users = db.query(User).count()
    total_destinations = db.query(Destination).count()
    total_businesses = db.query(Business).count()
    total_itineraries = db.query(Itinerary).count()

    # Calculate most selected destinations in actual saved itineraries (no fabricated fallback counts)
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

    gemini_set = bool(os.getenv("GEMINI_API_KEY", "").strip())
    weather_set = bool(os.getenv("OPENWEATHERMAP_API_KEY", "").strip())

    system_health = {
        "database": "Connected (SQLite)",
        "ml_engine": "Active (Simulated RandomForest)" if crowd_model_engine.model is not None else "Unavailable",
        "gemini_ai": "API Key Configured (Unverified)" if gemini_set else "Rule-based Fallback Active",
        "weather_service": "API Key Configured (Unverified)" if weather_set else "Seasonal Calibrated Fallback",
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

@router.post("/destinations", response_model=DestinationOut, status_code=201)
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
    crowd_model_engine.sync_destinations_from_db(db.query(Destination).all())
    return DestinationOut.model_validate(dest)

@router.put("/destinations/{id}", response_model=DestinationOut)
def update_destination(
    id: str,
    dest_in: DestinationUpdate,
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
    crowd_model_engine.sync_destinations_from_db(db.query(Destination).all())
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
    crowd_model_engine.sync_destinations_from_db(db.query(Destination).all())
    return {"status": "success", "message": f"Destination '{id}' removed successfully"}

@router.post("/datasets/upload", response_model=RetrainResponse)
async def upload_visitor_dataset(
    file: UploadFile = File(...),
    admin_user: User = Depends(require_admin)
):
    """
    Upload verified visitor count CSV and automatically trigger model retraining.
    Minimum required fields: destination_id, date, visitor_count.
    Optional fields (auto-derived if omitted): weekday, day_of_week, month, is_weekend,
    is_holiday, festival_flag, weather_condition.
    """
    filename = (file.filename or "").strip()
    if not filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only .csv files are accepted")

    content = await file.read(MAX_CSV_UPLOAD_BYTES + 1)
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded CSV file is empty")
    if len(content) > MAX_CSV_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="CSV file exceeds maximum allowed size of 5 MB")

    temp_fd, temp_path = tempfile.mkstemp(suffix=".csv", prefix="stip_upload_")
    try:
        with os.fdopen(temp_fd, "wb") as tmp_file:
            tmp_file.write(content)

        metrics = crowd_model_engine.train(temp_path)
        shutil.copyfile(temp_path, CSV_PATH)
        return RetrainResponse(
            status="success",
            records_trained=metrics["records_trained"],
            mae=metrics["mae"],
            r2_score=metrics["r2_score"],
            feature_importances=metrics["top_features"],
            message="Crowd prediction model successfully retrained and updated on uploaded dataset."
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to process CSV and train model: {str(e)}")
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)

@router.post("/datasets/retrain", response_model=RetrainResponse)
def trigger_retrain(admin_user: User = Depends(require_admin)):
    """
    Trigger retraining on current visitor dataset.
    """
    try:
        metrics = crowd_model_engine.train(CSV_PATH)
        return RetrainResponse(
            status="success",
            records_trained=metrics["records_trained"],
            mae=metrics["mae"],
            r2_score=metrics["r2_score"],
            feature_importances=metrics["top_features"],
            message="Model retrained successfully."
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to retrain model: {str(e)}")
