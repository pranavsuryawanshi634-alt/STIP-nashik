import os
import json
import httpx
from datetime import datetime
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from app.models.entities import Destination, Business
from app.ml.crowd_model import crowd_model_engine
from app.services.weather_service import get_nashik_weather

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

async def get_chatbot_response(message: str, history: List[Dict[str, str]], db: Session) -> Dict[str, Any]:
    msg_lower = message.lower().strip()
    dests = db.query(Destination).all()
    businesses = db.query(Business).all()

    # Detect destination mentions
    mentioned_dests = []
    for d in dests:
        if d.id.replace("-", " ") in msg_lower or d.name.lower() in msg_lower:
            mentioned_dests.append(d)

    # Weather check
    is_weather_query = any(w in msg_lower for w in ["weather", "temperature", "rain", "climate", "forecast"])
    weather_info = None
    if is_weather_query:
        weather_data = await get_nashik_weather()
        weather_info = f"Current weather in Nashik: {weather_data['temperature_c']}°C, {weather_data['condition']} ({weather_data['description']}). Humidity: {weather_data['humidity_percent']}%, Wind: {weather_data['wind_speed_kmh']} km/h. [{weather_data['source']}]"

    # Crowd check
    is_crowd_query = any(w in msg_lower for w in ["crowd", "rush", "queue", "busy", "footfall", "waiting time"])
    crowd_context = []
    if is_crowd_query:
        today_str = datetime.utcnow().strftime("%Y-%m-%d")
        if mentioned_dests:
            for md in mentioned_dests:
                pred = crowd_model_engine.predict(md.id, today_str)
                crowd_context.append(f"{md.name}: Predicted {pred['crowd_category']} (Score: {pred['crowd_score']}/100). Recommended visiting window: {pred['recommended_time']}.")
        else:
            # Provide top highlights
            for d_id in ["trimbakeshwar", "panchavati", "sula-vineyards"]:
                pred = crowd_model_engine.predict(d_id, today_str)
                crowd_context.append(f"{pred['destination_name']}: {pred['crowd_category']} crowd ({pred['crowd_score']}/100).")

    # If Gemini API key is available, execute RAG pipeline
    if GEMINI_API_KEY:
        try:
            # Build grounded RAG prompt
            db_context_snippets = []
            for d in dests:
                db_context_snippets.append(f"- {d.name} ({d.category}): Timings: {d.opening_hours}, Fee: {d.entry_fee}, Locality: {d.locality}. Details: {d.description[:120]}")

            crowd_str = " ".join(crowd_context) if crowd_context else "No specific crowd inquiry."
            weather_str = weather_info if weather_info else "Weather not explicitly requested."

            system_instruction = f"""
You are "STIP Travel Assistant", the official AI guide for Nashik tourism in Maharashtra, India.
Always be polite, enthusiastic, concise, and factually accurate.
GROUNDED TRUTH DATA FROM NASHIK TOURISM DATABASE:
{chr(10).join(db_context_snippets[:12])}

CROWD PREDICTION DATA: {crowd_str}
WEATHER STATUS: {weather_str}

RULES:
1. Do not invent exact opening hours, entry fees, or hotel rates not verified in the context.
2. If unknown, say 'Check locally' or state that it is not verified.
3. If mentioning crowd levels, state that it is based on simulated predictive patterns.
4. Keep replies structured with bullet points where helpful.
"""
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={GEMINI_API_KEY}"
            payload = {
                "contents": [
                    {"role": "user", "parts": [{"text": system_instruction}]},
                    {"role": "user", "parts": [{"text": f"User question: {message}"}]}
                ]
            }

            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.post(url, json=payload)
                if resp.status_code == 200:
                    data = resp.json()
                    reply = data["candidates"][0]["content"]["parts"][0]["text"]
                    return {
                        "reply": reply,
                        "suggested_places": [d.name for d in mentioned_dests[:3]],
                        "weather_info": weather_info,
                        "source": "GEMINI_RAG"
                    }
        except Exception as e:
            print(f"Gemini Chatbot RAG fallback triggered: {e}")

    # --- RULE-BASED STRUCTURED RAG FALLBACK ---
    reply = ""
    suggested_places = [d.name for d in mentioned_dests]

    if is_weather_query:
        reply = f"🌤️ **Nashik Weather Update:**\n{weather_info}\n\n*Travel Advice:* Nashik's climate is generally pleasant. If planning outdoor treks like Anjaneri or Someshwar Waterfalls, morning hours are most enjoyable!"
    elif "one day" in msg_lower or "1 day" in msg_lower:
        reply = """🌟 **Perfect 1-Day Nashik Itinerary:**

• **Morning (07:00 AM - 10:00 AM):** Visit Panchavati, Ramkund, and Kalaram Temple. Enjoy a hearty breakfast of authentic Nashik Chulivarchi Misal or Sabudana Vada at Sayantara.
• **Mid-day (11:00 AM - 01:30 PM):** Explore the 2,000-year-old rock-cut Buddhist caves at Pandav Leni.
• **Afternoon (02:30 PM - 05:00 PM):** Head to Sula Vineyards on Gangapur Road for a guided winery cellar tour and wine tasting session.
• **Evening (05:30 PM - 07:30 PM):** Watch the sunset at Gangapur Dam Boat Club or attend the holy Godavari Aarti at Ramkund.

💡 *Tip:* Use our **AI Trip Planner** page to customize this with your budget and travel pace!"""
        suggested_places = ["Panchavati & Sita Gufa", "Pandav Leni Caves", "Sula Vineyards", "Ramkund"]

    elif "two day" in msg_lower or "2 day" in msg_lower or "5000" in msg_lower or "budget" in msg_lower:
        reply = """💰 **Budget 2-Day Nashik Tour (Within ₹5,000):**

**Day 1: Spiritual & Ancient Heritage (Est. ₹1,200)**
- Start early at Trimbakeshwar Jyotirlinga (take public MSRTC bus from CBS for ₹40).
- Explore Kushavarta Kund and walk to nearby Coin Museum.
- Lunch: Thali at Trimbak town (₹150).
- Return to city, visit Ramkund and Kalaram Temple (Free entry).
- Evening Aarti at Godavari Ghats.

**Day 2: Culture, Caves & Sunset (Est. ₹1,800)**
- Morning trek up Pandav Leni Buddhist Caves (Entry: ₹25).
- Relish spicy Nashik Misal at Sadhana Restaurant (₹180).
- Afternoon visit to Gangapur Dam promenade & MTDC Boat Club.
- Evening walk outside Sula Vineyards estate gardens.

🏨 *Stay Recommendation:* Hotel Panchavati Yatri or budget dharamshalas near CBS (₹1,500/night). Total cost stays comfortably within ₹4,500!"""
        suggested_places = ["Trimbakeshwar Jyotirlinga Temple", "Pandav Leni Caves", "Gangapur Dam", "Ramkund"]

    elif is_crowd_query:
        if crowd_context:
            reply = "📊 **Nashik Crowd Prediction Report:**\n\n" + "\n".join([f"• {c}" for c in crowd_context]) + "\n\n*Note:* DEMO ESTIMATE – Based on simulated historical patterns. Check local temple boards on festival days."
        else:
            reply = "📊 **Crowd Levels in Nashik Today:**\n\n• **Trimbakeshwar Temple:** Medium to High rush (especially on Mondays and weekends). Best time: Early morning 06:00 AM.\n• **Panchavati & Ramkund:** Moderate flow throughout the day; peaks during 07:00 PM evening aarti.\n• **Sula Vineyards:** Peak footfall during weekend afternoons (12:00 PM - 05:00 PM)."

    elif "panchavati" in msg_lower:
        reply = """📍 **Attractions In & Around Panchavati:**

1. **Ramkund:** Sacred Godavari bathing ghat where Ganga Godavari Aarti takes place daily at 07:00 PM.
2. **Kalaram Temple:** Stunning 1782 black basalt stone temple with historic significance.
3. **Sita Gufa:** Cave sanctum where Sita is said to have worshipped Lord Shiva.
4. **Kapaleshwar Temple:** Rare Shiva temple without a Nandi statue, located right across Ramkund.
5. **Naroshankar Temple:** Famous for the historic Naroshankar Bell captured from the Portuguese at Vasai Fort in 1739.

All these sacred spots are within 500 meters of each other and easily walkable!"""
        suggested_places = ["Panchavati & Sita Gufa", "Ramkund", "Kalaram Temple", "Kapaleshwar Shiva Temple"]

    elif "trimbakeshwar" in msg_lower:
        pred = crowd_model_engine.predict("trimbakeshwar", datetime.utcnow().strftime("%Y-%m-%d"))
        reply = f"""🔱 **Trimbakeshwar Jyotirlinga Guide:**

• **Significance:** One of the 12 sacred Jyotirlingas, where the lingam features three faces representing Brahma, Vishnu, and Shiva.
• **Location:** Trimbak town, 28 km west of Nashik City.
• **Predicted Crowd Today:** {pred['crowd_category']} (Crowd Score: {pred['crowd_score']}/100).
• **Recommended Visiting Time:** {pred['recommended_time']}.
• **Timings:** 05:30 AM to 09:00 PM.
• **Nearby:** Kushavarta holy pond, Brahmagiri Hill trek (Godavari source), and Coin Museum."""
        suggested_places = ["Trimbakeshwar Jyotirlinga Temple", "Brahmagiri Hill", "Anjaneri Hills"]

    elif "family" in msg_lower or "kids" in msg_lower or "children" in msg_lower:
        reply = """👨‍👩‍👧‍👦 **Best Family-Friendly Attractions in Nashik:**

1. **Gangapur Dam & MTDC Boat Club:** Jet ski, family banana rides, wide lawns, and sunset seating.
2. **Pandav Leni Caves:** Fascinating historic rock-cut caves with manageable stairs and sweeping city panoramas.
3. **Muktidham Temple:** Spacious pure white marble complex with depictions of the 12 Jyotirlingas.
4. **Someshwar Waterfall:** Scenic family picnic point with lush greenery along the river.
5. **Gargoti Mineral Museum:** Fascinating display of rare zeolites, sparkling crystals, and fossils that children adore."""
        suggested_places = ["Gangapur Dam", "Pandav Leni Caves", "Muktidham", "Someshwar Waterfall", "Gargoti Mineral Museum"]

    elif "food" in msg_lower or "eat" in msg_lower or "misal" in msg_lower:
        reply = """🌶️ **Nashik Foodie Trail & Specialties:**

• **Chulivarchi Misal:** Must try at *Sadhana Restaurant* (Gangapur Road) or *Shamsundar Misal* (Satpur MIDC). Served with tarri, pav, and crisp onions.
• **Sabudana Vada:** Legendary golden-crisp vadas at *Sayantara* in Bhadrakali.
• **Maharashtrian Wada Thali:** Authentic Khandeshi village feast at *Divtya Budhlya Wada*.
• **Winery Dining:** Fine dining with sunset views at *The Source at Sula* and *York Winery Cellar Door*.
• **Sweets & Jalebi:** Fresh hot jalebis paired with spicy misal or rabdi."""
        suggested_places = ["Sula Vineyards", "Someshwar Waterfall"]

    else:
        reply = f"""Namaste! I am the **STIP Travel Assistant** for Nashik. 

I can assist you with:
• 🗺️ **Personalized itineraries** (1 to 5 days, customized to your budget)
• 👥 **AI crowd predictions** for Trimbakeshwar, Panchavati, Sula Vineyards, and more
• 📍 **Attraction details** (timings, entry fees, accessibility, and location)
• 🍛 **Local dining & hotel recommendations** (from spicy Misal to luxury vineyard stays)
• 🌤️ **Live weather & best visiting seasons**

How can I help you plan your journey in Nashik today?"""
        suggested_places = ["Trimbakeshwar Jyotirlinga Temple", "Panchavati & Sita Gufa", "Sula Vineyards", "Pandav Leni Caves"]

    return {
        "reply": reply,
        "suggested_places": suggested_places,
        "weather_info": weather_info,
        "source": "STRUCTURED_KNOWLEDGE_BASE"
    }
