import os
import json
import httpx
from datetime import datetime
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from app.models.entities import Destination
from app.schemas.domain import ItineraryGenerateRequest, ItineraryOut, ItineraryItemOut
from app.utils.geo import haversine_distance_km, get_zone_for_destination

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

INTEREST_CATEGORY_WEIGHTS = {
    "temples": {"Religious": 3, "Heritage": 1},
    "temple": {"Religious": 3, "Heritage": 1},
    "religious": {"Religious": 3},
    "spiritual": {"Religious": 3},
    "pilgrimage": {"Religious": 3},
    "wine": {"Culture": 3},
    "vineyard": {"Culture": 3},
    "food": {"Culture": 2, "Nature": 1},
    "leisure": {"Culture": 2, "Nature": 2},
    "nature": {"Nature": 3, "Adventure": 1},
    "scenic": {"Nature": 3},
    "waterfall": {"Nature": 3},
    "history": {"Heritage": 3},
    "heritage": {"Heritage": 3},
    "culture": {"Culture": 2, "Heritage": 2},
    "adventure": {"Adventure": 3, "Nature": 1},
    "trekking": {"Adventure": 3},
    "family": {"Nature": 2, "Heritage": 2, "Religious": 1},
}

MODE_SPEED_KMH = {
    "Cab / Taxi": 28.0,
    "Two-Wheeler": 25.0,
    "Auto-rickshaw": 22.0,
    "Public Bus": 18.0,
}

def _score_destination(dest: Destination, interests: List[str]) -> int:
    score = 0
    lower_interests = [i.strip().lower() for i in interests]
    dest_text = f"{dest.id} {dest.name} {dest.category} {dest.subcategory or ''} {' '.join(dest.tags or [])}".lower()

    for interest in lower_interests:
        cat_weights = INTEREST_CATEGORY_WEIGHTS.get(interest, {})
        score += cat_weights.get(dest.category, 0)
        if interest in dest_text:
            score += 2
        if interest in ("wine", "vineyard") and ("sula" in dest.id or "york" in dest.id):
            score += 4
        if interest == "family" and dest.id in ("gangapur-dam", "pandav-leni", "muktidham", "gargoti-museum", "someshwar-waterfall"):
            score += 3
        if interest == "temples" and dest.id in ("trimbakeshwar", "panchavati", "ramkund", "kalaram-temple"):
            score += 2
    return score

def _validate_travel_date(date_str: str) -> str:
    try:
        datetime.strptime(date_str, "%Y-%m-%d")
        return date_str
    except ValueError:
        raise ValueError(f"Invalid travel_date '{date_str}'. Expected YYYY-MM-DD.")

def plan_heuristic_itinerary(
    req: ItineraryGenerateRequest,
    db: Session
) -> ItineraryOut:
    valid_date = _validate_travel_date(req.travel_date)
    all_dests = db.query(Destination).all()

    if not all_dests:
        raise ValueError("No destinations available in the database to generate an itinerary.")

    days = min(max(req.num_days, 1), 5)
    places_per_day = 2 if req.pace == "relaxed" else (3 if req.pace == "balanced" else 4)
    total_needed = days * places_per_day

    # Score destinations against user interests and cluster by geographic zone
    scored = sorted(
        all_dests,
        key=lambda d: (_score_destination(d, req.interests), d.id),
        reverse=True,
    )

    zone_buckets: Dict[str, List[Destination]] = {}
    for dest in scored:
        zone = get_zone_for_destination(dest.id)
        zone_buckets.setdefault(zone, []).append(dest)

    # Rank zones by top interest relevance so Day 1 matches the user's primary interests
    ordered_zones = sorted(
        zone_buckets.keys(),
        key=lambda z: sum(_score_destination(d, req.interests) for d in zone_buckets[z][:places_per_day]),
        reverse=True,
    )

    # Build day-by-day geographic clusters prioritizing matched destinations
    used_ids = set()
    day_dest_lists: List[List[Destination]] = []

    for day_idx in range(days):
        day_selected: List[Destination] = []
        primary_zone = ordered_zones[day_idx % len(ordered_zones)]

        for d in zone_buckets.get(primary_zone, []):
            if d.id not in used_ids and len(day_selected) < places_per_day:
                day_selected.append(d)
                used_ids.add(d.id)

        # Fill remaining slots with highest-scored unused destinations
        if len(day_selected) < places_per_day:
            for d in scored:
                if d.id not in used_ids and len(day_selected) < places_per_day:
                    day_selected.append(d)
                    used_ids.add(d.id)

        # If more requested slots than total destinations, allow revisiting top matches
        if len(day_selected) == 0 and scored:
            day_selected = scored[:min(places_per_day, len(scored))]

        day_dest_lists.append(day_selected)

    speed_kmh = MODE_SPEED_KMH.get(req.preferred_travel_mode, 25.0)
    time_slots = [
        "08:30 AM - 10:30 AM",
        "11:00 AM - 01:00 PM",
        "03:30 PM - 05:30 PM",
        "06:00 PM - 08:00 PM"
    ]

    items: List[ItineraryItemOut] = []
    for day_idx, selected_dests in enumerate(day_dest_lists):
        day_num = day_idx + 1
        seq = 1
        prev_coords = (19.9975, 73.7898)  # CBS Nashik approx

        # Insert morning stops, then lunch, then afternoon/evening stops
        for slot_idx, dest in enumerate(selected_dests):
            dist = haversine_distance_km(prev_coords[0], prev_coords[1], dest.latitude, dest.longitude)
            travel_mins = max(10, int((dist / speed_kmh) * 60) + 5)
            prev_coords = (dest.latitude, dest.longitude)

            items.append(ItineraryItemOut(
                day_number=day_num,
                sequence_order=seq,
                destination_id=dest.id,
                destination_name=dest.name,
                destination_image=dest.image_url,
                destination_category=dest.category,
                time_slot=time_slots[slot_idx % len(time_slots)],
                activity_title=f"Visit {dest.name}",
                duration_mins=dest.estimated_visit_duration_mins,
                travel_time_mins=travel_mins,
                latitude=dest.latitude,
                longitude=dest.longitude,
                notes=f"{dest.subcategory or dest.category}. Best tip: {dest.best_time_to_visit}"
            ))
            seq += 1

            # Place lunch right after the 2nd stop (or 1st if relaxed)
            lunch_after_idx = 0 if len(selected_dests) == 2 else 1
            if slot_idx == lunch_after_idx:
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
                seq += 1

        if len(selected_dests) < 2:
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
    breakdown = {
        "Accommodation": round(total_b * 0.35, 2),
        "Dining & Snacks": round(total_b * 0.25, 2),
        "Local Transport": round(total_b * 0.20, 2),
        "Entry Tickets & Tastings": round(total_b * 0.12, 2),
        "Shopping & Contingency": round(total_b * 0.08, 2),
    }

    interest_label = ", ".join([i.title() for i in req.interests[:3]]) if req.interests else "Highlights"
    return ItineraryOut(
        title=f"Custom {days}-Day Nashik {interest_label} Plan ({req.pace.title()} Pace)",
        starting_location=req.starting_location,
        start_date=valid_date,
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
    2. Seamlessly falls back to interest-scored heuristic clustering if key is absent or on API failure.
    """
    valid_date = _validate_travel_date(req.travel_date)
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return plan_heuristic_itinerary(req, db)

    try:
        dests = db.query(Destination).all()
        dest_summary = [{"id": d.id, "name": d.name, "category": d.category, "duration": d.estimated_visit_duration_mins} for d in dests]

        prompt = f"""
You are an expert travel planner for Nashik, Maharashtra, India.
Generate a structured {req.num_days}-day travel itinerary for {req.num_travelers} travelers starting {valid_date} with budget Rs. {req.total_budget}.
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
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={api_key}"
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"response_mime_type": "application/json"}
        }

        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code == 200:
                result = resp.json()
                text_content = result["candidates"][0]["content"]["parts"][0]["text"]
                data = json.loads(text_content)

                dest_dict = {d.id: d for d in dests}
                items: List[ItineraryItemOut] = []
                for day in data.get("days", []):
                    d_num = max(1, min(int(day.get("day_number", 1)), req.num_days))
                    seq = 1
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
                            time_slot=str(act.get("time_slot", "Morning")),
                            activity_title=str(act.get("activity_title", dest.name if dest else "Activity")),
                            duration_mins=max(15, int(act.get("duration_mins", 60))),
                            travel_time_mins=max(0, int(act.get("travel_time_mins", 20))),
                            latitude=dest.latitude if dest else None,
                            longitude=dest.longitude if dest else None,
                            notes=act.get("notes") or (dest.description[:120] if dest else None)
                        ))
                        seq += 1

                if not items:
                    raise ValueError("Gemini returned empty itinerary items")

                raw_breakdown = data.get("budget_breakdown") or {}
                safe_breakdown: Dict[str, float] = {}
                for k, v in raw_breakdown.items():
                    try:
                        safe_breakdown[str(k)] = round(float(v), 2)
                    except (TypeError, ValueError):
                        continue
                if not safe_breakdown:
                    total_b = float(req.total_budget)
                    safe_breakdown = {
                        "Accommodation": round(total_b * 0.35, 2),
                        "Dining & Snacks": round(total_b * 0.25, 2),
                        "Local Transport": round(total_b * 0.20, 2),
                        "Entry Tickets & Tastings": round(total_b * 0.12, 2),
                        "Shopping & Contingency": round(total_b * 0.08, 2),
                    }

                tips = [str(t) for t in (data.get("local_tips") or []) if str(t).strip()] or NASHIK_TRAVEL_TIPS[:3]

                return ItineraryOut(
                    title=str(data.get("title") or f"AI-Crafted {req.num_days}-Day Nashik Itinerary"),
                    starting_location=req.starting_location,
                    start_date=valid_date,
                    num_days=req.num_days,
                    total_budget=req.total_budget,
                    num_travelers=req.num_travelers,
                    travel_mode=req.preferred_travel_mode,
                    pace=req.pace,
                    interests=req.interests,
                    budget_breakdown=safe_breakdown,
                    local_tips=tips,
                    generated_by="gemini_ai",
                    items=items
                )
    except Exception as e:
        print(f"Gemini API generation encountered error: {e}. Falling back to heuristic engine.")

    return plan_heuristic_itinerary(req, db)
