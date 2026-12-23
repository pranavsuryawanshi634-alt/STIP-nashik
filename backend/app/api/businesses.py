from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database.session import get_db
from app.models.entities import Business, Destination
from app.schemas.domain import BusinessOut
from app.utils.geo import haversine_distance_km

router = APIRouter(prefix="/businesses", tags=["Hotels & Restaurants"])

@router.get("", response_model=List[BusinessOut])
def list_businesses(
    type: Optional[str] = Query(None, description="Hotel, Restaurant, Cafe"),
    area: Optional[str] = Query(None, description="Filter by area e.g. Gangapur Road, Ambad, Old City"),
    price_range: Optional[str] = Query(None, description="Budget, Mid-range, Luxury"),
    destination_id: Optional[str] = Query(None, description="Calculate distance from this tourist destination"),
    search: Optional[str] = Query(None, description="Keyword search in name, cuisine, or description"),
    db: Session = Depends(get_db)
):
    query = db.query(Business)

    if type and type.lower() != "all":
        query = query.filter(Business.type.ilike(f"%{type}%"))

    if area and area.lower() != "all":
        query = query.filter(Business.area.ilike(f"%{area}%"))

    if price_range and price_range.lower() != "all":
        query = query.filter(Business.price_range.ilike(f"%{price_range}%"))

    if search:
        s = f"%{search.strip()}%"
        query = query.filter(
            (Business.name.ilike(s))
            | (Business.cuisine.ilike(s))
            | (Business.description.ilike(s))
            | (Business.area.ilike(s))
            | (Business.category.ilike(s))
        )

    businesses = query.all()

    # If destination_id provided, calculate distance from that destination
    ref_lat, ref_lon = None, None
    if destination_id:
        dest = db.query(Destination).filter(Destination.id == destination_id).first()
        if not dest:
            raise HTTPException(status_code=404, detail=f"Destination '{destination_id}' not found")
        ref_lat, ref_lon = dest.latitude, dest.longitude

    results = []
    for b in businesses:
        b_out = BusinessOut.model_validate(b)
        if ref_lat is not None and ref_lon is not None:
            dist = haversine_distance_km(ref_lat, ref_lon, b.latitude, b.longitude)
            b_out.distance_km = dist
        results.append(b_out)

    if ref_lat is not None:
        results.sort(key=lambda x: x.distance_km if x.distance_km is not None else 999)

    return results

@router.get("/{id}", response_model=BusinessOut)
def get_business(id: str, db: Session = Depends(get_db)):
    biz = db.query(Business).filter(Business.id == id).first()
    if not biz:
        raise HTTPException(status_code=404, detail="Business not found")
    return BusinessOut.model_validate(biz)
