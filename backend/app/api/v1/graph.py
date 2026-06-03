from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.services.graph_service import GraphService

router = APIRouter()


@router.get("/org")
async def get_org_graph(
    min_confidence: float = Query(default=0.5, ge=0.0, le=1.0),
    team_id: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
):
    service = GraphService(db)
    return await service.get_org_graph(min_confidence=min_confidence, team_id=team_id)


@router.get("/person/{person_id}")
async def get_person_graph(
    person_id: str,
    db: AsyncSession = Depends(get_db),
):
    service = GraphService(db)
    profile = await service.get_person_profile(person_id)
    if not profile:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Person not found")
    return profile
