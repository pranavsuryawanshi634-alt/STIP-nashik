from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database.session import get_db
from app.models.entities import Destination, Favorite, User
from app.schemas.domain import DestinationOut
from app.api.deps import get_current_user_optional, get_current_user

router = APIRouter(prefix="/destinations", tags=["Destinations"])

@router.get("", response_model=List[DestinationOut])
def list_destinations(
    category: Optional[str] = Query(None, description="Filter by category e.g. Religious, Nature, Heritage, Adventure, Culture"),
    search: Optional[str] = Query(None, description="Search keyword in name or description"),
    locality: Optional[str] = Query(None, description="Filter by area/locality"),
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    query = db.query(Destination)

    if category and category.lower() != "all":
        query = query.filter(Destination.category.ilike(f"%{category}%"))

    if locality:
        query = query.filter(Destination.locality.ilike(f"%{locality}%"))

    if search:
        s_term = f"%{search.strip()}%"
        query = query.filter(
            (Destination.name.ilike(s_term))
            | (Destination.description.ilike(s_term))
            | (Destination.locality.ilike(s_term))
            | (Destination.category.ilike(s_term))
            | (Destination.subcategory.ilike(s_term))
        )

    destinations = query.all()

    # Determine user favorites if logged in
    user_fav_ids = set()
    if current_user:
        favs = db.query(Favorite.destination_id).filter(Favorite.user_id == current_user.id).all()
        user_fav_ids = {f[0] for f in favs}

    result = []
    for d in destinations:
        d_out = DestinationOut.model_validate(d)
        d_out.is_favorite = d.id in user_fav_ids
        result.append(d_out)

    return result

@router.get("/user/favorites", response_model=List[DestinationOut])
def get_user_favorites(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    favs = db.query(Favorite).filter(Favorite.user_id == current_user.id).all()
    dest_ids = [f.destination_id for f in favs]
    destinations = db.query(Destination).filter(Destination.id.in_(dest_ids)).all()
    
    result = []
    for d in destinations:
        d_out = DestinationOut.model_validate(d)
        d_out.is_favorite = True
        result.append(d_out)
    return result

@router.get("/{id}", response_model=DestinationOut)
def get_destination(
    id: str,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    destination = db.query(Destination).filter(Destination.id == id).first()
    if not destination:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Destination '{id}' not found"
        )
    
    d_out = DestinationOut.model_validate(destination)
    if current_user:
        fav = db.query(Favorite).filter(Favorite.user_id == current_user.id, Favorite.destination_id == id).first()
        d_out.is_favorite = fav is not None
    else:
        d_out.is_favorite = False

    return d_out

@router.post("/{id}/favorite")
def toggle_favorite(
    id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    dest = db.query(Destination).filter(Destination.id == id).first()
    if not dest:
        raise HTTPException(status_code=404, detail="Destination not found")

    fav = db.query(Favorite).filter(Favorite.user_id == current_user.id, Favorite.destination_id == id).first()
    if fav:
        db.delete(fav)
        db.commit()
        return {"status": "removed", "is_favorite": False, "destination_id": id}
    else:
        new_fav = Favorite(user_id=current_user.id, destination_id=id)
        db.add(new_fav)
        db.commit()
        return {"status": "added", "is_favorite": True, "destination_id": id}
