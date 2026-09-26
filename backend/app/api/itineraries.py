from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database.session import get_db
from app.models.entities import Itinerary, ItineraryItem, Destination, User
from app.schemas.domain import ItineraryGenerateRequest, ItineraryOut, ItineraryItemOut
from app.services.itinerary_service import generate_itinerary
from app.api.deps import get_current_user_optional, get_current_user

router = APIRouter(prefix="/itineraries", tags=["Itineraries"])

@router.post("/generate", response_model=ItineraryOut)
async def api_generate_itinerary(
    req: ItineraryGenerateRequest,
    db: Session = Depends(get_db)
):
    """
    Generate an AI-powered personalized itinerary for Nashik.
    Falls back gracefully to intelligent clustering if AI API is offline.
    """
    return await generate_itinerary(req, db)

@router.post("/save", response_model=ItineraryOut)
def save_itinerary(
    plan: ItineraryOut,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    user_id = current_user.id if current_user else None

    new_itin = Itinerary(
        user_id=user_id,
        title=plan.title,
        starting_location=plan.starting_location,
        start_date=plan.start_date,
        num_days=plan.num_days,
        total_budget=plan.total_budget,
        num_travelers=plan.num_travelers,
        travel_mode=plan.travel_mode,
        pace=plan.pace,
        interests=plan.interests,
        budget_breakdown=plan.budget_breakdown,
        local_tips=plan.local_tips,
        generated_by=plan.generated_by
    )
    db.add(new_itin)
    db.commit()
    db.refresh(new_itin)

    # Save items
    for item in plan.items:
        db_item = ItineraryItem(
            itinerary_id=new_itin.id,
            day_number=item.day_number,
            sequence_order=item.sequence_order,
            destination_id=item.destination_id,
            time_slot=item.time_slot,
            activity_title=item.activity_title,
            duration_mins=item.duration_mins,
            travel_time_mins=item.travel_time_mins,
            notes=item.notes
        )
        db.add(db_item)
    db.commit()

    return get_itinerary_by_id(new_itin.id, db)

@router.get("", response_model=List[ItineraryOut])
def get_user_itineraries(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    itineraries = db.query(Itinerary).filter(Itinerary.user_id == current_user.id).order_by(Itinerary.created_at.desc()).all()
    results = []
    for itin in itineraries:
        results.append(get_itinerary_by_id(itin.id, db))
    return results

@router.get("/{id}", response_model=ItineraryOut)
def get_itinerary_by_id(
    id: int,
    db: Session = Depends(get_db)
):
    itin = db.query(Itinerary).filter(Itinerary.id == id).first()
    if not itin:
        raise HTTPException(status_code=404, detail="Itinerary not found")

    items = db.query(ItineraryItem).filter(ItineraryItem.itinerary_id == itin.id).order_by(ItineraryItem.day_number, ItineraryItem.sequence_order).all()
    
    item_outs = []
    for item in items:
        dest_name = item.activity_title
        dest_img = None
        dest_cat = "Activity"
        lat = None
        lon = None
        if item.destination:
            dest_name = item.destination.name
            dest_img = item.destination.image_url
            dest_cat = item.destination.category
            lat = item.destination.latitude
            lon = item.destination.longitude

        item_outs.append(ItineraryItemOut(
            id=item.id,
            day_number=item.day_number,
            sequence_order=item.sequence_order,
            destination_id=item.destination_id,
            destination_name=dest_name,
            destination_image=dest_img,
            destination_category=dest_cat,
            time_slot=item.time_slot,
            activity_title=item.activity_title,
            duration_mins=item.duration_mins,
            travel_time_mins=item.travel_time_mins,
            latitude=lat,
            longitude=lon,
            notes=item.notes
        ))

    return ItineraryOut(
        id=itin.id,
        user_id=itin.user_id,
        title=itin.title,
        starting_location=itin.starting_location,
        start_date=itin.start_date,
        num_days=itin.num_days,
        total_budget=itin.total_budget,
        num_travelers=itin.num_travelers,
        travel_mode=itin.travel_mode,
        pace=itin.pace,
        interests=itin.interests or [],
        budget_breakdown=itin.budget_breakdown or {},
        local_tips=itin.local_tips or [],
        generated_by=itin.generated_by,
        created_at=itin.created_at,
        items=item_outs
    )

@router.delete("/{id}")
def delete_itinerary(
    id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    itin = db.query(Itinerary).filter(Itinerary.id == id).first()
    if not itin:
        raise HTTPException(status_code=404, detail="Itinerary not found")
    if itin.user_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Unauthorized to delete this itinerary")

    db.delete(itin)
    db.commit()
    return {"status": "success", "message": f"Itinerary {id} deleted successfully"}
