from fastapi import APIRouter, Depends, Query, HTTPException
from typing import List, Optional
from datetime import datetime
from app.schemas.domain import (
    CrowdPredictRequest, CrowdPredictResponse, CrowdTrendItem, CrowdDestinationStatus
)
from app.ml.crowd_model import crowd_model_engine

router = APIRouter(prefix="/crowd", tags=["Crowd Prediction"])

@router.post("/predict", response_model=CrowdPredictResponse)
def predict_crowd(req: CrowdPredictRequest):
    """
    Predict crowd level (LOW / MEDIUM / HIGH) and crowd score (0-100)
    for a given Nashik destination and target date.
    """
    prediction = crowd_model_engine.predict(
        destination_id=req.destination_id,
        target_date_str=req.target_date,
        weather_condition=req.weather_condition or "Pleasant"
    )
    return CrowdPredictResponse(**prediction)

@router.get("/trends", response_model=List[CrowdTrendItem])
def get_crowd_trends(
    destination_id: str = Query(..., description="Destination identifier e.g. trimbakeshwar"),
    start_date: Optional[str] = Query(None, description="Start date YYYY-MM-DD (defaults to today)"),
    days: int = Query(7, ge=1, le=30, description="Number of days to forecast")
):
    """
    Get 7-day crowd forecast trend for a selected destination.
    """
    if not start_date:
        start_date = datetime.utcnow().strftime("%Y-%m-%d")

    trends = crowd_model_engine.predict_trends(
        destination_id=destination_id,
        start_date_str=start_date,
        days=days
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
        date = datetime.utcnow().strftime("%Y-%m-%d")

    return crowd_model_engine.get_all_destinations_status(date)

@router.get("/metrics")
def get_model_metrics():
    """
    Return crowd prediction model performance metrics and top features.
    """
    return crowd_model_engine.metrics
