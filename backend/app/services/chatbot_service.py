import os
import httpx
from datetime import datetime, timezone
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from app.models.entities import Destination, Business
from app.ml.crowd_model import crowd_model_engine
from app.services.weather_service import get_nashik_weather

async def get_chatbot_response(message: str, history: List[Dict[str, str]], db: Session) -> Dict[str, Any]:
    msg_lower = message.lower().strip()
    dests = db.query(Destination).all()
    businesses = db.query(Business).all()
    api_key = os.getenv("GEMINI_API_KEY", "").strip()

    # Detect destination mentions
    mentioned_dests = []
    for d in dests:
        id_phrase = d.id.replace("-", " ")
        if id_phrase in msg_lower or d.name.lower() in msg_lower:
            mentioned_dests.append(d)

    # Intent detection
    is_weather_query = any(w in msg_lower for w in ["weather", "temperature", "rain", "climate", "forecast"])
    is_crowd_query = any(w in msg_lower for w in ["crowd", "rush", "queue", "busy", "footfall", "waiting time"])
    is_hotel_query = any(w in msg_lower for w in ["hotel", "stay", "resort", "accommodation", "room", "lodge"])
    is_food_query = any(w in msg_lower for w in ["food", "eat", "misal", "restaurant", "dining", "lunch", "dinner", "breakfast", "vada"])

    weather_info = None
    if is_weather_query:
        weather_data = await get_nashik_weather()
        label = "LIVE" if weather_data.get("is_live") else "SEASONAL ESTIMATE"
        weather_info = (
            f"Current weather in Nashik: {weather_data['temperature_c']}°C, "
            f"{weather_data['condition']} ({weather_data['description']}). "
            f"Humidity: {weather_data['humidity_percent']}%, Wind: {weather_data['wind_speed_kmh']} km/h. [{label}]"
        )

    crowd_context = []
    if is_crowd_query:
        today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        if mentioned_dests:
            for md in mentioned_dests:
                pred = crowd_model_engine.predict(md.id, today_str)
                crowd_context.append(
                    f"{md.name}: Predicted {pred['crowd_category']} (Score: {pred['crowd_score']}/100). "
                    f"Recommended visiting window: {pred['recommended_time']}."
                )
        else:
            for d_id in ["trimbakeshwar", "panchavati", "sula-vineyards"]:
                pred = crowd_model_engine.predict(d_id, today_str)
                crowd_context.append(
                    f"{pred['destination_name']}: {pred['crowd_category']} crowd ({pred['crowd_score']}/100)."
                )

    # If Gemini API key is available, execute RAG pipeline with full DB context & history
    if api_key:
        try:
            db_context_snippets = [
                f"- {d.name} ({d.category}): Timings: {d.opening_hours}, Fee: {d.entry_fee}, Locality: {d.locality}. {d.description[:120]}"
                for d in dests
            ]
            biz_snippets = [
                f"- {b.name} ({b.type}, {b.area}): {b.price_range}, Rating: {b.rating}/5"
                for b in businesses[:12]
            ]

            crowd_str = " ".join(crowd_context) if crowd_context else "No specific crowd inquiry."
            weather_str = weather_info if weather_info else "Weather not explicitly requested."

            system_instruction = f"""You are "STIP Travel Assistant", the AI guide for Nashik tourism in Maharashtra, India.
Always be polite, concise, and factually grounded.
DESTINATIONS DATABASE:
{chr(10).join(db_context_snippets)}

HOTELS & DINING DATABASE:
{chr(10).join(biz_snippets)}

CROWD PREDICTION DATA (SIMULATED): {crowd_str}
WEATHER STATUS: {weather_str}

RULES:
1. Only cite opening hours, entry fees, and hotel rates present in the context.
2. If unknown, say "Check locally".
3. If mentioning crowd levels, state clearly they are simulated estimates, not live counts.
4. Structure answers concisely with bullet points where helpful."""

            contents = []
            for h in history[-6:]:
                role = "model" if h.get("role") == "assistant" else "user"
                text = str(h.get("content", "")).strip()
                if text:
                    contents.append({"role": role, "parts": [{"text": text}]})
            contents.append({"role": "user", "parts": [{"text": message}]})

            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={api_key}"
            payload = {
                "system_instruction": {"parts": [{"text": system_instruction}]},
                "contents": contents
            }

            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(url, json=payload)
                if resp.status_code == 200:
                    data = resp.json()
                    reply = data["candidates"][0]["content"]["parts"][0]["text"]
                    return {
                        "reply": reply,
                        "suggested_places": [d.name for d in mentioned_dests[:4]],
                        "weather_info": weather_info,
                        "source": "GEMINI_RAG"
                    }
        except Exception as e:
            print(f"Gemini Chatbot RAG fallback triggered: {e}")

    # --- STRUCTURED DATABASE KNOWLEDGE BASE FALLBACK ---
    suggested_places = [d.name for d in mentioned_dests]

    if is_weather_query:
        reply = (
            f"Nashik Weather Update:\n{weather_info}\n\n"
            f"Travel Advice: If planning outdoor treks like Anjaneri Hills or Someshwar Waterfall, morning hours are typically most comfortable."
        )
    elif is_crowd_query:
        if crowd_context:
            reply = (
                "Nashik Crowd Prediction Report (Simulated Estimate):\n\n"
                + "\n".join([f"• {c}" for c in crowd_context])
                + "\n\nNote: DEMO ESTIMATE – Based on simulated historical patterns, not live visitor counts."
            )
        else:
            reply = "Crowd predictions are currently unavailable for that destination."
        if not suggested_places:
            suggested_places = ["Trimbakeshwar Jyotirlinga Temple", "Panchavati & Sita Gufa", "Sula Vineyards & Tasting Room"]
    elif is_hotel_query:
        hotels = [b for b in businesses if b.type.lower() == "hotel"]
        if hotels:
            lines = [f"• **{h.name}** ({h.area}) – {h.price_range} | Rating: {h.rating}/5" for h in hotels[:6]]
            reply = "Recommended Hotels & Stays in Nashik (from STIP database):\n\n" + "\n".join(lines) + "\n\nVisit the **Hotels & Dining** page to filter by price range and calculate distance from any attraction."
        else:
            reply = "No hotels are currently listed in the database. Please check back later."
    elif is_food_query:
        eateries = [b for b in businesses if b.type.lower() == "restaurant"]
        if eateries:
            lines = [f"• **{r.name}** ({r.area}) – {r.cuisine or r.category} | {r.price_range}" for r in eateries[:6]]
            reply = "Popular Nashik Dining & Misal Spots (from STIP database):\n\n" + "\n".join(lines) + "\n\nCheck the **Hotels & Dining** page for directions and contact numbers."
        else:
            reply = "No restaurants are currently listed in the database."
    elif "one day" in msg_lower or "1 day" in msg_lower:
        reply = """Perfect 1-Day Nashik Itinerary:

• **Morning (07:00 AM - 10:00 AM):** Visit Panchavati, Ramkund, and Kalaram Temple. Enjoy authentic Nashik Misal or Sabudana Vada at Sayantara.
• **Mid-day (11:00 AM - 01:30 PM):** Explore the rock-cut Buddhist caves at Pandav Leni.
• **Afternoon (02:30 PM - 05:00 PM):** Visit Sula Vineyards on Gangapur Road for a cellar tour and tasting.
• **Evening (05:30 PM - 07:30 PM):** Watch the sunset at Gangapur Dam or attend the Godavari Aarti at Ramkund.

Tip: Use the **AI Planner** page to customize this to your budget and pace."""
        suggested_places = ["Panchavati & Sita Gufa", "Pandav Leni Caves (Trirashmi Caves)", "Sula Vineyards & Tasting Room", "Ramkund & Godavari Ghats"]
    elif "two day" in msg_lower or "2 day" in msg_lower or "5000" in msg_lower or "budget" in msg_lower:
        reply = """Budget 2-Day Nashik Tour Outline (approx. ₹5,000):

**Day 1: Spiritual & Ancient Heritage**
• Start early at Trimbakeshwar Jyotirlinga (MSRTC buses run from CBS).
• Visit nearby Coin Museum if time permits.
• Return to Nashik for Ramkund, Kalaram Temple, and the 07:00 PM Godavari Aarti.

**Day 2: Culture, Caves & Waterfront**
• Morning visit to Pandav Leni Caves (Entry: ₹25 for Indian adults).
• Local Misal lunch at Sadhana Restaurant.
• Afternoon sunset at Gangapur Dam & MTDC Boat Club.

Tip: Rates vary by season—confirm locally or use the **AI Planner** for a custom breakdown."""
        suggested_places = ["Trimbakeshwar Jyotirlinga Temple", "Pandav Leni Caves (Trirashmi Caves)", "Gangapur Dam & MTDC Boat Club", "Ramkund & Godavari Ghats"]
    elif "panchavati" in msg_lower:
        reply = """Attractions In & Around Panchavati:

• **Ramkund:** Sacred Godavari bathing ghat; daily Ganga Godavari Aarti at 07:00 PM.
• **Kalaram Temple:** 1782 black basalt stone temple with deep historical significance.
• **Sita Gufa:** Cave sanctum in Panchavati.
• **Kapaleshwar Shiva Temple:** Rare Shiva temple without a Nandi statue across Ramkund.

All these landmarks sit close together and can be covered on foot."""
        suggested_places = ["Panchavati & Sita Gufa", "Ramkund & Godavari Ghats", "Kalaram Temple", "Kapaleshwar Shiva Temple"]
    elif "trimbakeshwar" in msg_lower:
        pred = crowd_model_engine.predict("trimbakeshwar", datetime.now(timezone.utc).strftime("%Y-%m-%d"))
        reply = (
            f"Trimbakeshwar Jyotirlinga Guide:\n\n"
            f"• **Significance:** One of the 12 sacred Jyotirlingas.\n"
            f"• **Location:** Trimbak town, ~28 km west of Nashik.\n"
            f"• **Simulated Crowd Estimate Today:** {pred['crowd_category']} (Score: {pred['crowd_score']}/100).\n"
            f"• **Recommended Window:** {pred['recommended_time']}.\n"
            f"• **Timings:** 05:30 AM - 09:00 PM.\n\n"
            f"Note: Crowd score is a DEMO ESTIMATE based on simulated patterns."
        )
        suggested_places = ["Trimbakeshwar Jyotirlinga Temple", "Brahmagiri Hill", "Anjaneri Hills & Fort"]
    elif "family" in msg_lower or "kids" in msg_lower or "children" in msg_lower:
        reply = """Family-Friendly Attractions in Nashik:

• **Gangapur Dam & MTDC Boat Club:** Boating, lakeside seating, and sunset views.
• **Pandav Leni Caves:** Historic rock-cut caves with panoramic city views.
• **Muktidham Temple Complex:** Spacious white marble complex with 12 Jyotirlinga replicas.
• **Someshwar Waterfall:** Scenic picnic point along the Godavari.
• **Gargoti Mineral Museum:** Fascinating crystals, zeolites, and fossils."""
        suggested_places = ["Gangapur Dam & MTDC Boat Club", "Pandav Leni Caves (Trirashmi Caves)", "Muktidham Temple Complex", "Someshwar Waterfall (Dudhsagar)", "Gargoti Mineral Museum"]
    elif mentioned_dests:
        lines = [
            f"• **{d.name}** ({d.category}, {d.locality}) – Timings: {d.opening_hours} | Entry: {d.entry_fee}\n  {d.description[:140]}..."
            for d in mentioned_dests[:3]
        ]
        reply = "Here is what I found in the Nashik tourism database:\n\n" + "\n\n".join(lines)
    else:
        reply = """Namaste! I am the **STIP Travel Assistant** for Nashik.

I can help you with:
• **Itineraries** (1 to 5 days, customized to your budget)
• **Simulated crowd estimates** for Trimbakeshwar, Panchavati, Sula Vineyards, and more
• **Attraction details** (timings, entry fees, accessibility)
• **Hotels & dining** pulled directly from our Nashik database
• **Weather updates** (live when OpenWeatherMap API key is configured, otherwise seasonal estimate)

Ask me about any Nashik attraction, trip plan, food spot, or crowd forecast!"""
        suggested_places = ["Trimbakeshwar Jyotirlinga Temple", "Panchavati & Sita Gufa", "Sula Vineyards & Tasting Room", "Pandav Leni Caves (Trirashmi Caves)"]

    return {
        "reply": reply,
        "suggested_places": suggested_places,
        "weather_info": weather_info,
        "source": "STRUCTURED_KNOWLEDGE_BASE"
    }
