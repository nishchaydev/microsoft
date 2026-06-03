from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from app.core.database import get_db
from app.models.person import Person, Team
from app.models.knowledge_node import KnowledgeNode
from app.services.graph_service import GraphService

router = APIRouter()


@router.get("")
async def list_people(
    team_id: str | None = Query(default=None),
    is_active: bool = Query(default=True),
    db: AsyncSession = Depends(get_db),
):
    conditions = [Person.is_active == is_active]
    if team_id:
        conditions.append(Person.team_id == team_id)

    result = await db.execute(
        select(Person).where(and_(*conditions)).order_by(Person.name)
    )
    people = result.scalars().all()

    # Get sole ownership counts per person
    sole_result = await db.execute(
        select(KnowledgeNode.person_id, KnowledgeNode.concept)
        .where(KnowledgeNode.is_unique_owner == True)  # noqa: E712
    )
    sole_by_person: dict[str, int] = {}
    for row in sole_result.all():
        pid = str(row[0])
        sole_by_person[pid] = sole_by_person.get(pid, 0) + 1

    return {
        "people": [
            {
                "id": str(p.id),
                "name": p.name,
                "email": p.email,
                "role": p.role,
                "team_id": str(p.team_id) if p.team_id else None,
                "is_active": p.is_active,
                "sole_ownership_count": sole_by_person.get(str(p.id), 0),
            }
            for p in people
        ]
    }


@router.get("/{person_id}")
async def get_person(
    person_id: str,
    db: AsyncSession = Depends(get_db),
):
    service = GraphService(db)
    profile = await service.get_person_profile(person_id)
    if not profile:
        raise HTTPException(status_code=404, detail="Person not found")
    return profile
