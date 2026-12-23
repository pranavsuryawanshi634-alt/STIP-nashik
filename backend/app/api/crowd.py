from fastapi import APIRouter, Query, HTTPException
from typing import List, Optional
from datetime import datetime, timezone
from app.schemas.domain import (
    CrowdPredictRequest, CrowdPredictResponse, CrowdTrendItem, CrowdDestinationStatus
)
from app.ml.crowd_model import crowd_model_engine

router = APIRouter(prefix="/crowd", tags=["Crowd Prediction"])

def _validate_iso_date(date_str: str) -> str:
    try:
        datetime.strptime(date_str, "%Y-%m-%d")
        return date_str
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid date format '{date_str}'. Expected YYYY-MM-DD.")

@router.post("/predict", response_model=CrowdPredictResponse)
def predict_crowd(req: CrowdPredictRequest):
    """
    Predict crowd level (LOW / MEDIUM / HIGH) and crowd score (0-100)
    for a given Nashik destination and target date.
    """
    valid_date = _validate_iso_date(req.target_date)
    prediction = crowd_model_engine.predict(
        destination_id=req.destination_id,
        target_date_str=valid_date,
        weather_condition=req.weather_condition or "Pleasant"
    )
    return CrowdPredictResponse(**prediction)

@router.get("/trends", response_model=List[CrowdTrendItem])
def get_crowd_trends(
    destination_id: str = Query(..., description="Destination identifier e.g. trimbakeshwar"),
    start_date: Optional[str] = Query(None, description="Start date YYYY-MM-DD (defaults to today)"),
    days: int = Query(7, ge=1, le=30, description="Number of days to forecast"),
    weather_condition: str = Query("Pleasant", description="Weather condition factor")
):
    """
    Get multi-day crowd forecast trend for a selected destination.
    """
    if not start_date:
        start_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    else:
        start_date = _validate_iso_date(start_date)

    trends = crowd_model_engine.predict_trends(
        destination_id=destination_id,
        start_date_str=start_date,
        days=days,
        weather_condition=weather_condition
    )
    return trends

@router.get("/destinations", response_model=List[CrowdDestinationStatus])
def get_all_destinations_crowd(
    date: Optional[str] = Query(None, description="Target date YYYY-MM-DD (defaults to today)")
):
    """
    Get current predicted crowd levels across all major Nashik destinations for comparison.
    """
    if not date:
        date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    else:
        date = _validate_iso_date(date)

    return crowd_model_engine.get_all_destinations_status(date)

@router.get("/metrics")
def get_model_metrics():
    """
    Return crowd prediction model performance metrics and top features.
    """
    return crowd_model_engine.metrics
