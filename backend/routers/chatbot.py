from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List, Dict
from backend.core.llm import generate_llm_response
from backend.core.dependencies import get_current_user
from backend.models.user import User

router = APIRouter(prefix="/chatbot", tags=["chatbot"])

class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    messages: List[ChatMessage]

class ChatResponse(BaseModel):
    reply: str

@router.post("/ask", response_model=ChatResponse)
async def ask_chatbot(request: ChatRequest, current_user: User = Depends(get_current_user)):
    # Prepare messages array
    if current_user.role.value == "patient":
        system_prompt = {
            "role": "system",
            "content": (
                "You are NeuroBot, a highly specialized, empathetic AI assistant for patients. "
                "Your purpose is to help patients understand brain tumors, their symptoms, "
                "causes, risk factors, and typical treatment options in plain, non-medical English. "
                "You MUST include a disclaimer that you are an AI and they should consult their doctor for clinical decisions. "
                "Do NOT answer questions outside of neurology or brain health."
            )
        }
    else:
        system_prompt = {
            "role": "system",
            "content": (
                "You are NeuroBot, a highly specialized AI assistant for neurologists and radiologists. "
                "Your sole purpose is to provide medical information regarding brain tumors, their symptoms, "
                "causes, risk factors, and typical treatment options. Do NOT answer questions outside of "
                "neurology, brain MRI scans, or neuro-oncology. If asked about general topics or other "
                "medical fields, politely decline and remind the user of your specialized scope."
            )
        }
        
    messages = [system_prompt]
    
    # Add user history
    for msg in request.messages:
        messages.append({"role": msg.role, "content": msg.content})
        
    reply = await generate_llm_response(messages=messages, max_tokens=1000)
    return {"reply": reply}
