import asyncio
from app.core.database import engine, Base
from app.models.decision_intelligence import Meeting, Decision, ActionTask

async def init_db():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("Created database tables successfully.")

if __name__ == "__main__":
    asyncio.run(init_db())
