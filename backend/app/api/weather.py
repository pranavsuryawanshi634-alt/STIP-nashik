from fastapi import APIRouter
from app.services.weather_service import get_nashik_weather

router = APIRouter(prefix="/weather", tags=["Weather"])

@router.get("/current")
async def current_weather():
    """
    Get live or calibrated seasonal weather for Nashik.
    """
    return await get_nashik_weather()
