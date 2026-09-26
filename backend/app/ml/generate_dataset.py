"""
Synthetic Visitor Dataset Generator for Nashik Destinations.
DISCLAIMER: This script generates simulated historical visitor data calibrated to known
Nashik tourism patterns (e.g., peak temple rush on Mondays/festivals, vineyard peaks in winter/harvest,
waterfall surges in monsoon).
Clearly labeled as DEMO/SIMULATED data as required by STIP architecture.
"""
import csv
import json
import os
import random
from datetime import date, datetime, timedelta

DESTINATIONS_FILE = os.path.join(os.path.dirname(__file__), "..", "..", "..", "data", "destinations.json")
OUTPUT_CSV = os.path.join(os.path.dirname(__file__), "..", "..", "..", "data", "sample_visitor_data.csv")

# Festivities and notable dates in Nashik region (month, day, multiplier, festival_name)
FESTIVALS = {
    (1, 14): ("Makar Sankranti", 1.8),
    (2, 26): ("Mahashivratri", 3.8), # Massive for Trimbakeshwar & Someshwar
    (3, 14): ("Holi / Dhulivandan", 1.6),
    (3, 30): ("Gudi Padwa", 2.2),
    (4, 6): ("Ram Navami", 3.5), # Massive for Kalaram Temple & Panchavati
    (4, 12): ("Hanuman Jayanti", 3.2), # Massive for Anjaneri Hills
    (8, 15): ("Independence Day / Long Weekend", 2.4),
    (8, 27): ("Ganesh Chaturthi", 2.0),
    (10, 2): ("Gandhi Jayanti", 1.8),
    (10, 20): ("Dussehra", 2.5),
    (11, 1): ("Diwali Vacation", 3.0),
    (11, 2): ("Diwali Padwa", 3.2),
    (12, 25): ("Christmas Week", 2.2),
    (12, 31): ("New Year's Eve", 2.8),
}

# Base characteristics per destination
DEST_CONFIG = {
    "trimbakeshwar": {
        "base_visitors": 9500,
        "monday_boost": 2.2,
        "weekend_boost": 1.7,
        "shravan_boost": 2.8, # August / Sept
        "monsoon_factor": 1.1,
    },
    "panchavati": {
        "base_visitors": 6000,
        "monday_boost": 1.3,
        "weekend_boost": 1.8,
        "shravan_boost": 1.5,
        "monsoon_factor": 1.0,
    },
    "ramkund": {
        "base_visitors": 5500,
        "monday_boost": 1.4,
        "weekend_boost": 1.7,
        "shravan_boost": 1.6,
        "monsoon_factor": 1.0,
    },
    "kalaram-temple": {
        "base_visitors": 4500,
        "monday_boost": 1.2,
        "weekend_boost": 1.6,
        "shravan_boost": 1.4,
        "monsoon_factor": 1.0,
    },
    "kapaleshwar": {
        "base_visitors": 2500,
        "monday_boost": 2.0,
        "weekend_boost": 1.5,
        "shravan_boost": 1.8,
        "monsoon_factor": 1.0,
    },
    "pandav-leni": {
        "base_visitors": 2000,
        "monday_boost": 0.8,
        "weekend_boost": 2.3,
        "shravan_boost": 1.2,
        "monsoon_factor": 1.2,
    },
    "anjaneri-hills": {
        "base_visitors": 1200,
        "monday_boost": 0.7,
        "weekend_boost": 3.0,
        "shravan_boost": 2.5,
        "monsoon_factor": 2.8, # High trekker surge in monsoon
    },
    "gangapur-dam": {
        "base_visitors": 3000,
        "monday_boost": 0.7,
        "weekend_boost": 2.6,
        "shravan_boost": 1.4,
        "monsoon_factor": 1.6,
    },
    "someshwar-waterfall": {
        "base_visitors": 1800,
        "monday_boost": 0.8,
        "weekend_boost": 2.5,
        "shravan_boost": 2.2,
        "monsoon_factor": 3.4, # Highest in monsoon
    },
    "sula-vineyards": {
        "base_visitors": 3200,
        "monday_boost": 0.6,
        "weekend_boost": 3.2,
        "shravan_boost": 1.0,
        "monsoon_factor": 1.3,
        "winter_harvest_boost": 2.2, # Dec - March
    },
    "brahmagiri-hill": {
        "base_visitors": 1500,
        "monday_boost": 1.5,
        "weekend_boost": 2.4,
        "shravan_boost": 2.6,
        "monsoon_factor": 2.1,
    },
    "muktidham": {
        "base_visitors": 3500,
        "monday_boost": 1.2,
        "weekend_boost": 1.9,
        "shravan_boost": 1.3,
        "monsoon_factor": 1.0,
    },
    "york-winery": {
        "base_visitors": 1100,
        "monday_boost": 0.6,
        "weekend_boost": 2.9,
        "shravan_boost": 1.0,
        "monsoon_factor": 1.2,
        "winter_harvest_boost": 2.0,
    },
    "coin-museum": {
        "base_visitors": 600,
        "monday_boost": 0.9,
        "weekend_boost": 1.8,
        "shravan_boost": 1.0,
        "monsoon_factor": 0.9,
    },
    "gargoti-museum": {
        "base_visitors": 800,
        "monday_boost": 0.3, # closed on Mondays
        "weekend_boost": 2.2,
        "shravan_boost": 1.0,
        "monsoon_factor": 1.0,
    }
}

WEATHER_CONDITIONS = ["Pleasant", "Sunny", "Hot", "Rainy", "Cloudy"]

def generate():
    random.seed(42)
    # Read destinations
    with open(DESTINATIONS_FILE, "r", encoding="utf-8") as f:
        destinations = json.load(f)

    start_date = date(2025, 1, 1)
    end_date = date(2026, 3, 31) # 15 months of daily synthetic data
    delta = timedelta(days=1)

    records = []

    curr_date = start_date
    while curr_date <= end_date:
        weekday = curr_date.weekday() # 0 = Monday, 6 = Sunday
        weekday_name = curr_date.strftime("%A")
        month = curr_date.month
        is_weekend = 1 if weekday in (5, 6) else 0
        is_monday = 1 if weekday == 0 else 0

        # Check festival
        fest_tuple = (month, curr_date.day)
        if fest_tuple in FESTIVALS:
            festival_flag = 1
            fest_name, fest_mult = FESTIVALS[fest_tuple]
        else:
            festival_flag = 0
            fest_name = "None"
            fest_mult = 1.0

        # Weather simulation for Nashik climate:
        # Monsoon: June - September (months 6, 7, 8, 9)
        # Winter: November - February (months 11, 12, 1, 2)
        # Summer: March - May (months 3, 4, 5)
        if month in [6, 7, 8, 9]:
            weather = random.choices(["Rainy", "Cloudy", "Pleasant"], weights=[0.55, 0.35, 0.10])[0]
        elif month in [11, 12, 1, 2]:
            weather = random.choices(["Pleasant", "Sunny", "Cloudy"], weights=[0.65, 0.30, 0.05])[0]
        else:
            weather = random.choices(["Hot", "Sunny", "Pleasant"], weights=[0.60, 0.35, 0.05])[0]

        is_shravan = 1 if month in [8, 9] else 0
        is_winter = 1 if month in [12, 1, 2, 3] else 0

        for dest in destinations:
            d_id = dest["id"]
            cfg = DEST_CONFIG.get(d_id, {
                "base_visitors": 2000,
                "monday_boost": 1.0,
                "weekend_boost": 1.5,
                "shravan_boost": 1.0,
                "monsoon_factor": 1.0,
            })

            base = cfg["base_visitors"]
            factor = 1.0

            if is_weekend:
                factor *= cfg.get("weekend_boost", 1.5)
            elif is_monday:
                factor *= cfg.get("monday_boost", 1.0)
            else:
                factor *= random.uniform(0.85, 1.05)

            if festival_flag:
                # Custom festival impacts
                if "trimbak" in d_id and fest_name == "Mahashivratri":
                    factor *= 4.2
                elif "kalaram" in d_id and fest_name == "Ram Navami":
                    factor *= 4.0
                elif "anjaneri" in d_id and fest_name == "Hanuman Jayanti":
                    factor *= 3.8
                elif "sula" in d_id and "New Year" in fest_name:
                    factor *= 3.0
                else:
                    factor *= fest_mult

            if is_shravan:
                factor *= cfg.get("shravan_boost", 1.0)

            if is_winter and "winter_harvest_boost" in cfg:
                factor *= cfg["winter_harvest_boost"]

            if weather == "Rainy":
                factor *= cfg.get("monsoon_factor", 1.0)
                if dest["category"] in ["Religious", "Heritage"] and "waterfall" not in d_id:
                    factor *= 0.9 # Slightly lower for standard walking
            elif weather == "Hot":
                if dest["category"] == "Adventure":
                    factor *= 0.65 # Treks drops during high heat
                else:
                    factor *= 0.85

            # Introduce realistic random noise (+/- 10%)
            noise = random.uniform(0.90, 1.10)
            visitor_count = max(50, int(base * factor * noise))

            # Determine crowd category based on relative percentile
            # Score 0 - 100 normalized against theoretical peak
            peak_ref = base * 3.5
            crowd_score = min(100, max(5, int((visitor_count / peak_ref) * 100)))

            if crowd_score >= 68:
                crowd_category = "HIGH"
            elif crowd_score >= 38:
                crowd_category = "MEDIUM"
            else:
                crowd_category = "LOW"

            records.append({
                "destination_id": d_id,
                "destination_name": dest["name"],
                "date": curr_date.isoformat(),
                "weekday": weekday_name,
                "day_of_week": weekday,
                "month": month,
                "is_weekend": is_weekend,
                "is_holiday": 1 if (is_weekend or festival_flag) else 0,
                "festival_flag": festival_flag,
                "festival_name": fest_name,
                "weather_condition": weather,
                "visitor_count": visitor_count,
                "crowd_score": crowd_score,
                "crowd_category": crowd_category,
                "data_source": "SIMULATED_HISTORICAL_NASHIK"
            })

        curr_date += delta

    # Write CSV
    os.makedirs(os.path.dirname(OUTPUT_CSV), exist_ok=True)
    with open(OUTPUT_CSV, "w", newline="", encoding="utf-8") as f:
        fieldnames = [
            "destination_id", "destination_name", "date", "weekday", "day_of_week",
            "month", "is_weekend", "is_holiday", "festival_flag", "festival_name",
            "weather_condition", "visitor_count", "crowd_score", "crowd_category", "data_source"
        ]
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(records)

    print(f"Generated {len(records)} simulated historical records to {OUTPUT_CSV}")

if __name__ == "__main__":
    generate()
