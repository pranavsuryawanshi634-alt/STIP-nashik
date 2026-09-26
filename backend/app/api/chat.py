from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.schemas.domain import ChatRequest, ChatResponse
from app.services.chatbot_service import get_chatbot_response

router = APIRouter(prefix="/chat", tags=["AI Chatbot"])

@router.post("", response_model=ChatResponse)
async def chat(req: ChatRequest, db: Session = Depends(get_db)):
    """
    STIP Travel Assistant Chatbot endpoint with RAG context from the Nashik database.
    """
    history_dicts = [{"role": m.role, "content": m.content} for m in req.history]
    res = await get_chatbot_response(req.message, history_dicts, db)
    return ChatResponse(**res)
