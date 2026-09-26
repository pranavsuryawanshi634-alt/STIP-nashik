import os
import httpx
from datetime import datetime
from typing import Dict, Any

OPENWEATHERMAP_API_KEY = os.getenv("OPENWEATHERMAP_API_KEY", "")
NASHIK_LAT = 19.9975
NASHIK_LON = 73.7898

def get_seasonal_fallback_weather() -> Dict[str, Any]:
    month = datetime.utcnow().month
    if month in [6, 7, 8, 9]:
        temp = 25.5
        condition = "Rainy / Pleasant"
        humidity = 84
        wind = 14.5
        description = "Monsoon showers with cool Sahyadri mountain breeze"
    elif month in [11, 12, 1, 2]:
        temp = 22.0
        condition = "Pleasant & Clear"
        humidity = 48
        wind = 9.0
        description = "Crisp, sunny winter weather ideal for sightseeing and vineyard visits"
    elif month in [3, 4, 5]:
        temp = 34.0
        condition = "Sunny & Warm"
        humidity = 35
        wind = 12.0
        description = "Warm summer conditions; morning and evening excursions recommended"
    else:
        temp = 28.0
        condition = "Pleasant"
        humidity = 60
        wind = 10.0
        description = "Moderate weather with mild breezes"

    return {
        "city": "Nashik, Maharashtra",
        "temperature_c": temp,
        "condition": condition,
        "humidity_percent": humidity,
        "wind_speed_kmh": wind,
        "description": description,
        "source": "DEMO_ESTIMATE_SEASONAL",
        "is_live": False,
        "note": "OpenWeatherMap API key not configured. Displaying calibrated Nashik seasonal climate."
    }

async def get_nashik_weather() -> Dict[str, Any]:
    if not OPENWEATHERMAP_API_KEY:
        return get_seasonal_fallback_weather()

    try:
        url = f"https://api.openweathermap.org/data/2.5/weather?lat={NASHIK_LAT}&lon={NASHIK_LON}&appid={OPENWEATHERMAP_API_KEY}&units=metric"
        async with httpx.AsyncClient(timeout=4.0) as client:
            resp = await client.get(url)
            if resp.status_code == 200:
                data = resp.json()
                return {
                    "city": "Nashik, Maharashtra",
                    "temperature_c": data["main"]["temp"],
                    "condition": data["weather"][0]["main"],
                    "humidity_percent": data["main"]["humidity"],
                    "wind_speed_kmh": round(data["wind"]["speed"] * 3.6, 1),
                    "description": data["weather"][0]["description"].capitalize(),
                    "source": "LIVE_OPENWEATHERMAP",
                    "is_live": True,
                    "note": "Real-time live telemetry from OpenWeatherMap API."
                }
            else:
                return get_seasonal_fallback_weather()
    except Exception:
        return get_seasonal_fallback_weather()
