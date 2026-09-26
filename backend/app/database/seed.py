import os
import json
import csv
from app.database.session import engine, SessionLocal, Base
from app.models.entities import User, Destination, Business, VisitorCount, Itinerary, ItineraryItem
from app.utils.security import get_password_hash

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "..", "data")
DEST_JSON = os.path.join(DATA_DIR, "destinations.json")
BIZ_JSON = os.path.join(DATA_DIR, "businesses.json")
CSV_VISITORS = os.path.join(DATA_DIR, "sample_visitor_data.csv")

def seed():
    print("Initializing database tables...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    try:
        # 1. Seed Admin & Tourist demo accounts
        admin_email = "admin@stip-nashik.gov.in"
        existing_admin = db.query(User).filter(User.email == admin_email).first()
        if not existing_admin:
            print("Creating demo admin account...")
            admin_user = User(
                email=admin_email,
                hashed_password=get_password_hash("Admin@Nashik2026"),
                full_name="Nashik Tourism Administrator",
                role="admin",
                preferences={"theme": "dark", "notifications": True}
            )
            db.add(admin_user)

        tourist_email = "tourist@nashik.com"
        existing_tourist = db.query(User).filter(User.email == tourist_email).first()
        if not existing_tourist:
            print("Creating demo tourist account...")
            tourist_user = User(
                email=tourist_email,
                hashed_password=get_password_hash("Tourist@Nashik2026"),
                full_name="Pooja Sharma",
                role="user",
                preferences={"interests": ["temples", "wine", "nature"]}
            )
            db.add(tourist_user)

        # 2. Seed Destinations
        if os.path.exists(DEST_JSON):
            with open(DEST_JSON, "r", encoding="utf-8") as f:
                dest_list = json.load(f)
            
            for item in dest_list:
                existing = db.query(Destination).filter(Destination.id == item["id"]).first()
                if not existing:
                    dest = Destination(
                        id=item["id"],
                        name=item["name"],
                        category=item["category"],
                        subcategory=item.get("subcategory"),
                        description=item["description"],
                        latitude=item["latitude"],
                        longitude=item["longitude"],
                        address=item["address"],
                        locality=item["locality"],
                        opening_hours=item.get("opening_hours", "Check locally"),
                        entry_fee=item.get("entry_fee", "Free"),
                        estimated_visit_duration_mins=item.get("estimated_visit_duration_mins", 60),
                        best_time_to_visit=item.get("best_time_to_visit", "Morning"),
                        accessibility_info=item.get("accessibility_info", "Partially accessible"),
                        official_website=item.get("official_website"),
                        image_url=item.get("image_url"),
                        tags=item.get("tags", []),
                        is_verified=True
                    )
                    db.add(dest)
            print(f"Loaded destinations from {DEST_JSON}")

        # 3. Seed Businesses
        if os.path.exists(BIZ_JSON):
            with open(BIZ_JSON, "r", encoding="utf-8") as f:
                biz_list = json.load(f)

            for b in biz_list:
                existing = db.query(Business).filter(Business.id == b["id"]).first()
                if not existing:
                    biz = Business(
                        id=b["id"],
                        name=b["name"],
                        type=b["type"],
                        category=b["category"],
                        cuisine=b.get("cuisine"),
                        price_range=b["price_range"],
                        area=b["area"],
                        address=b["address"],
                        latitude=b["latitude"],
                        longitude=b["longitude"],
                        contact_phone=b.get("contact_phone"),
                        website=b.get("website"),
                        rating=b.get("rating", 4.2),
                        image_url=b.get("image_url"),
                        description=b.get("description"),
                        is_verified=True
                    )
                    db.add(biz)
            print(f"Loaded businesses from {BIZ_JSON}")

        db.commit()
        print("Database seed completed successfully!")

    except Exception as e:
        db.rollback()
        print(f"Error seeding database: {e}")
        raise e
    finally:
        db.close()

if __name__ == "__main__":
    seed()
