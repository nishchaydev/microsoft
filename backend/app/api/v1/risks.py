from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.services.risk_service import RiskService

router = APIRouter()


@router.get("")
async def list_risks(
    severity: str | None = Query(default=None, pattern="^(critical|high|medium|low)$"),
    risk_type: str | None = Query(default=None),
    is_resolved: bool = Query(default=False),
    limit: int = Query(default=20, le=100),
    offset: int = Query(default=0),
    db: AsyncSession = Depends(get_db),
):
    service = RiskService(db)
    total, risks = await service.get_risks(
        severity=severity,
        risk_type=risk_type,
        is_resolved=is_resolved,
        limit=limit,
        offset=offset,
    )
    return {
        "total": total,
        "risks": [
            {
                "id": str(r.id),
                "risk_type": r.risk_type,
                "severity": r.severity,
                "title": r.title,
                "description": r.description,
                "affected_area": r.affected_area,
                "bus_factor": r.bus_factor,
                "blast_radius_days": r.blast_radius_days,
                "estimated_cost_usd": r.estimated_cost_usd,
                "recommendation": r.recommendation,
                "is_resolved": r.is_resolved,
                "computed_at": r.computed_at.isoformat(),
                "intervention_payload": r.intervention_payload,
            }
            for r in risks
        ],
    }


@router.patch("/{risk_id}/resolve")
async def resolve_risk(
    risk_id: str,
    body: dict,
    db: AsyncSession = Depends(get_db),
):
    service = RiskService(db)
    resolved_by = body.get("resolved_by", "")
    risk = await service.resolve_risk(risk_id, resolved_by)
    if not risk:
        raise HTTPException(status_code=404, detail="Risk not found or already resolved")
    return {"id": str(risk.id), "is_resolved": True, "resolved_at": risk.resolved_at.isoformat()}
