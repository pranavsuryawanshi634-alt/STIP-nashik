import os
import json
import httpx
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from app.models.entities import Destination, Business, Itinerary, ItineraryItem
from app.schemas.domain import ItineraryGenerateRequest, ItineraryOut, ItineraryItemOut
from app.utils.geo import haversine_distance_km

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

LOCAL_FOOD_RECOMMENDATIONS = {
    "breakfast": [
        {"name": "Sadhana Restaurant (Chulivarchi Misal)", "note": "Famous earthen-cooked spicy Nashik Misal with jalebi and buttermilk"},
        {"name": "Sayantara Sabudana Vada, Bhadrakali", "note": "Legendary crispy Sabudana Vada and fresh ginger lemon tea"},
        {"name": "Hotel Samarth Juice & Poha, College Road", "note": "Traditional Maharashtrian Kanda Poha and freshly squeezed juices"}
    ],
    "lunch": [
        {"name": "Hotel Panchavati Yatri Thali", "note": "Authentic unlimited vegetarian Khandeshi & Gujarati Thali"},
        {"name": "Divtya Budhlya Wada, Gangapur Road", "note": "Rustic wada dining with authentic Maharashtrian Bhakri and curries"},
        {"name": "The Grapevine Restaurant at Sula", "note": "Vineyard dining with pasta, grilled skewers and wine pairing"}
    ],
    "dinner": [
        {"name": "York Winery Cellar Door Terrace", "note": "Scenic sunset dinner overlooking the waters of Gangapur lake"},
        {"name": "Barbeque Ville, College Road", "note": "Unlimited on-table grills and multi-cuisine buffet"},
        {"name": "The Gateway Hotel (Gordan)", "note": "Fine dining Indian specialties and kebabs"}
    ]
}

NASHIK_TRAVEL_TIPS = [
    "Dress modestly for Trimbakeshwar and Kalaram temples (traditional attire preferred; shoes must be deposited outside).",
    "Attend the 07:00 PM Godavari Ganga Aarti at Ramkund for an unforgettable spiritual experience.",
    "Book Sula Vineyards wine tasting tours in advance on weekends to skip lines.",
    "Climb Pandav Leni caves before 11:00 AM to avoid the midday sun and enjoy clear panoramic views of the city.",
    "Try Nashik's iconic 'Chulivarchi Misal' with jalebis to balance the spice.",
    "Shared autos and city buses connect Central Bus Stand (CBS) to Panchavati, Gangapur Road, and Nashik Road regularly."
]

def plan_heuristic_itinerary(
    req: ItineraryGenerateRequest,
    db: Session
) -> ItineraryOut:
    all_dests = db.query(Destination).all()
    dest_dict = {d.id: d for d in all_dests}

    # Match destinations based on user interests
    matched_ids = []
    interest_lower = [i.lower() for i in req.interests]

    # Priority mapping
    if any(k in interest_lower for k in ["temple", "temples", "religious", "spiritual", "pilgrimage"]):
        matched_ids.extend(["trimbakeshwar", "panchavati", "ramkund", "kalaram-temple", "kapaleshwar", "muktidham"])

    if any(k in interest_lower for k in ["nature", "scenic", "waterfall"]):
        matched_ids.extend(["gangapur-dam", "someshwar-waterfall", "brahmagiri-hill", "anjaneri-hills"])

    if any(k in interest_lower for k in ["history", "heritage", "culture"]):
        matched_ids.extend(["pandav-leni", "coin-museum", "gargoti-museum", "kalaram-temple"])

    if any(k in interest_lower for k in ["wine", "vineyard", "leisure", "food"]):
        matched_ids.extend(["sula-vineyards", "york-winery", "gangapur-dam"])

    if any(k in interest_lower for k in ["adventure", "trekking"]):
        matched_ids.extend(["anjaneri-hills", "brahmagiri-hill", "gangapur-dam"])

    # Fallback if no specific matched
    if not matched_ids:
        matched_ids = ["trimbakeshwar", "panchavati", "ramkund", "pandav-leni", "sula-vineyards", "gangapur-dam", "someshwar-waterfall"]

    # Remove duplicates preserving order
    ordered_matched = []
    for d_id in matched_ids:
        if d_id not in ordered_matched and d_id in dest_dict:
            ordered_matched.append(d_id)

    # Days allocation
    days = min(req.num_days, 5)
    places_per_day = 2 if req.pace == "relaxed" else (3 if req.pace == "balanced" else 4)

    # Specific curated itineraries per day based on geographic zones
    day_plans_catalog = [
        # Day 1: Central Heritage & Riverbanks (Panchavati zone)
        {
            "dests": ["panchavati", "ramkund", "kalaram-temple", "kapaleshwar"],
            "theme": "Sacred Heritage & Godavari Ghats"
        },
        # Day 2: Holy Jyotirlinga & Mountain (Trimbak zone)
        {
            "dests": ["trimbakeshwar", "brahmagiri-hill", "anjaneri-hills", "coin-museum"],
            "theme": "Trimbakeshwar Pilgrimage & Sahyadri Foothills"
        },
        # Day 3: Wine Capital & Waterfront (Gangapur zone)
        {
            "dests": ["gangapur-dam", "someshwar-waterfall", "sula-vineyards", "york-winery"],
            "theme": "Vineyard Trails & Waterfront Sunset"
        },
        # Day 4: Ancient Buddhist Caves & South Nashik
        {
            "dests": ["pandav-leni", "muktidham", "gargoti-museum"],
            "theme": "Ancient Rock Architecture & Wonders"
        },
        # Day 5: Sahyadri Trekking & Local Culture
        {
            "dests": ["anjaneri-hills", "someshwar-waterfall", "ramkund"],
            "theme": "Panoramic Treks & Local Immersion"
        }
    ]

    items: List[ItineraryItemOut] = []
    current_date = datetime.strptime(req.travel_date, "%Y-%m-%d").date() if req.travel_date else datetime.utcnow().date()

    for day_idx in range(days):
        day_num = day_idx + 1
        cat_plan = day_plans_catalog[day_idx % len(day_plans_catalog)]
        selected_dest_ids = cat_plan["dests"][:places_per_day]

        time_slots = [
            ("08:30 AM - 10:30 AM", "Morning Excursion"),
            ("11:00 AM - 01:00 PM", "Mid-day Exploration"),
            ("03:30 PM - 05:30 PM", "Afternoon Visit"),
            ("06:00 PM - 08:00 PM", "Evening Aarti & Leisure")
        ]

        seq = 1
        prev_coords = (19.9975, 73.7898) # CBS Nashik approx

        for slot_idx, d_id in enumerate(selected_dest_ids):
            dest = dest_dict.get(d_id)
            if not dest:
                continue

            # Calculate travel time from previous point
            dist = haversine_distance_km(prev_coords[0], prev_coords[1], dest.latitude, dest.longitude)
            # Approx 25 km/h in city traffic + 5 min buffer
            travel_mins = max(10, int((dist / 25.0) * 60))
            prev_coords = (dest.latitude, dest.longitude)

            slot_time, _ = time_slots[slot_idx % len(time_slots)]

            items.append(ItineraryItemOut(
                day_number=day_num,
                sequence_order=seq,
                destination_id=dest.id,
                destination_name=dest.name,
                destination_image=dest.image_url,
                destination_category=dest.category,
                time_slot=slot_time,
                activity_title=f"Visit {dest.name}",
                duration_mins=dest.estimated_visit_duration_mins,
                travel_time_mins=travel_mins,
                latitude=dest.latitude,
                longitude=dest.longitude,
                notes=f"{dest.subcategory or dest.category}. Best tip: {dest.best_time_to_visit}"
            ))
            seq += 1

        # Add curated food break
        meal_rec = LOCAL_FOOD_RECOMMENDATIONS["lunch"][day_idx % len(LOCAL_FOOD_RECOMMENDATIONS["lunch"])]
        items.append(ItineraryItemOut(
            day_number=day_num,
            sequence_order=seq,
            destination_id=None,
            destination_name=meal_rec["name"],
            destination_image=None,
            destination_category="Dining",
            time_slot="01:15 PM - 02:30 PM",
            activity_title=f"Lunch: {meal_rec['name']}",
            duration_mins=75,
            travel_time_mins=15,
            notes=meal_rec["note"]
        ))

    # Calculate budget breakdown
    total_b = float(req.total_budget)
    stay_budget = round(total_b * 0.35, 2)
    food_budget = round(total_b * 0.25, 2)
    travel_budget = round(total_b * 0.20, 2)
    entry_budget = round(total_b * 0.12, 2)
    misc_budget = round(total_b * 0.08, 2)

    breakdown = {
        "Accommodation": stay_budget,
        "Dining & Snacks": food_budget,
        "Local Transport": travel_budget,
        "Entry Tickets & Tastings": entry_budget,
        "Shopping & Contingency": misc_budget
    }

    return ItineraryOut(
        title=f"Custom {days}-Day Nashik Discovery ({req.pace.title()} Pace)",
        starting_location=req.starting_location,
        start_date=req.travel_date,
        num_days=days,
        total_budget=total_b,
        num_travelers=req.num_travelers,
        travel_mode=req.preferred_travel_mode,
        pace=req.pace,
        interests=req.interests,
        budget_breakdown=breakdown,
        local_tips=NASHIK_TRAVEL_TIPS[:4],
        generated_by="heuristic_engine",
        items=items
    )

async def generate_itinerary(req: ItineraryGenerateRequest, db: Session) -> ItineraryOut:
    """
    Dual-engine generator:
    1. If GEMINI_API_KEY is configured, uses LLM to generate personalized advice and validates against DB.
    2. Seamlessly falls back to heuristic engine if key is absent or on API failure.
    """
    if not GEMINI_API_KEY:
        return plan_heuristic_itinerary(req, db)

    try:
        # Prompt Gemini with real database context
        dests = db.query(Destination).all()
        dest_summary = [{"id": d.id, "name": d.name, "category": d.category, "duration": d.estimated_visit_duration_mins} for d in dests]

        prompt = f"""
You are an expert travel planner for Nashik, Maharashtra, India.
Generate a structured {req.num_days}-day travel itinerary for {req.num_travelers} travelers with budget Rs. {req.total_budget}.
Interests: {', '.join(req.interests)}. Travel mode: {req.preferred_travel_mode}. Pace: {req.pace}.
Available Nashik Destinations: {json.dumps(dest_summary)}

Return ONLY valid JSON matching this schema:
{{
  "title": "Title of trip",
  "local_tips": ["tip1", "tip2", "tip3"],
  "budget_breakdown": {{"Accommodation": 0, "Dining & Snacks": 0, "Local Transport": 0, "Entry Tickets & Tastings": 0, "Shopping & Contingency": 0}},
  "days": [
     {{
       "day_number": 1,
       "activities": [
         {{"destination_id": "valid_id_from_list", "activity_title": "string", "time_slot": "09:00 AM - 11:00 AM", "duration_mins": 60, "travel_time_mins": 20, "notes": "string"}}
       ]
     }}
  ]
}}
"""
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={GEMINI_API_KEY}"
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"response_mime_type": "application/json"}
        }

        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code == 200:
                result = resp.json()
                text_content = result["candidates"][0]["content"]["parts"][0]["text"]
                data = json.loads(text_content)

                # Validate and construct ItineraryOut
                dest_dict = {d.id: d for d in dests}
                items: List[ItineraryItemOut] = []
                seq = 1
                for day in data.get("days", []):
                    d_num = day.get("day_number", 1)
                    for act in day.get("activities", []):
                        d_id = act.get("destination_id")
                        dest = dest_dict.get(d_id)
                        items.append(ItineraryItemOut(
                            day_number=d_num,
                            sequence_order=seq,
                            destination_id=dest.id if dest else None,
                            destination_name=dest.name if dest else act.get("activity_title"),
                            destination_image=dest.image_url if dest else None,
                            destination_category=dest.category if dest else "Sightseeing",
                            time_slot=act.get("time_slot", "Morning"),
                            activity_title=act.get("activity_title", "Activity"),
                            duration_mins=act.get("duration_mins", 60),
                            travel_time_mins=act.get("travel_time_mins", 20),
                            latitude=dest.latitude if dest else None,
                            longitude=dest.longitude if dest else None,
                            notes=act.get("notes") or (dest.description[:100] if dest else None)
                        ))
                        seq += 1

                return ItineraryOut(
                    title=data.get("title", f"AI-Crafted {req.num_days}-Day Nashik Itinerary"),
                    starting_location=req.starting_location,
                    start_date=req.travel_date,
                    num_days=req.num_days,
                    total_budget=req.total_budget,
                    num_travelers=req.num_travelers,
                    travel_mode=req.preferred_travel_mode,
                    pace=req.pace,
                    interests=req.interests,
                    budget_breakdown=data.get("budget_breakdown", {}),
                    local_tips=data.get("local_tips", NASHIK_TRAVEL_TIPS[:3]),
                    generated_by="gemini_ai",
                    items=items
                )
    except Exception as e:
        print(f"Gemini API generation encountered error: {e}. Falling back to rule-based engine.")

    # Seamless fallback
    return plan_heuristic_itinerary(req, db)
