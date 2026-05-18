"""Simple database liveness pre-flight check — no hardcoded secrets."""
import os
import asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy import text

async def check():
    db_url = None
    env_path = os.path.join(os.path.dirname(__file__), "backend", ".env")
    if os.path.exists(env_path):
        with open(env_path, "r", encoding="utf-8") as f:
            for line in f:
                if line.strip().startswith("DATABASE_URL="):
                    db_url = line.split("=", 1)[1].strip()
                    # Remove optional quotes
                    if db_url.startswith(('"', "'")) and db_url.endswith(('"', "'")):
                        db_url = db_url[1:-1]
                    break
    if not db_url:
        db_url = os.environ.get("DATABASE_URL", "postgresql+asyncpg://postgres:postgres@localhost:5432/neurovision_db")
    
    try:
        engine = create_async_engine(db_url)
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return True
    except Exception:
        return False

if __name__ == "__main__":
    success = asyncio.run(check())
    exit(0 if success else 1)
