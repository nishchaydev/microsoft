from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.services.risk_service import RiskService

router = APIRouter()


@router.post("/run")
async def run_all_agents(db: AsyncSession = Depends(get_db)):
    """Trigger all risk detection agents. Returns summary of results."""
    service = RiskService(db)
    results = await service.run_all_agents()
    interventions = await service.run_interventions()
    return {"status": "completed", "results": results, "interventions": interventions}
