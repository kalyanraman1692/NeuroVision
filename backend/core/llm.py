import logging
from groq import AsyncGroq
from backend.config import settings

logger = logging.getLogger(__name__)

def get_groq_client() -> AsyncGroq | None:
    if not settings.GROQ_API_KEY or "placeholder" in settings.GROQ_API_KEY:
        logger.warning("GROQ_API_KEY is not set or is a placeholder. LLM features will be disabled or return mock data.")
        return None
    return AsyncGroq(api_key=settings.GROQ_API_KEY)

async def generate_llm_response(messages: list[dict], model: str = "llama-3.1-8b-instant", max_tokens: int = 1024, temperature: float = 0.7) -> str:
    """Helper function to interact with Groq."""
    client = get_groq_client()
    if not client:
        return "[MOCK AI RESPONSE] Please configure GROQ_API_KEY in the backend .env file to enable true AI generation."
    
    try:
        completion = await client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
        )
        return completion.choices[0].message.content or ""
    except Exception as e:
        logger.error(f"LLM generation failed: {e}")
        return f"[AI ERROR] Request failed. Verify your API key and connection. Error: {e}"
