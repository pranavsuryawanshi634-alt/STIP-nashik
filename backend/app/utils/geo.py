import math
from typing import Tuple, Dict, List

def haversine_distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """
    Calculate the great circle distance in kilometers between two points
    on the earth (specified in decimal degrees).
    """
    R = 6371.0 # Radius of earth in kilometers

    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (math.sin(dlat / 2) * math.sin(dlat / 2) +
         math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) *
         math.sin(dlon / 2) * math.sin(dlon / 2))
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    distance = R * c
    return round(distance, 2)

DESTINATION_ZONES = {
    "zone_trimbak": ["trimbakeshwar", "brahmagiri-hill", "anjaneri-hills", "coin-museum"],
    "zone_panchavati": ["panchavati", "ramkund", "kalaram-temple", "kapaleshwar"],
    "zone_gangapur": ["sula-vineyards", "york-winery", "gangapur-dam", "someshwar-waterfall"],
    "zone_south": ["pandav-leni", "muktidham", "gargoti-museum"]
}

def get_zone_for_destination(dest_id: str) -> str:
    for zone, dests in DESTINATION_ZONES.items():
        if dest_id in dests:
            return zone
    return "zone_central"
