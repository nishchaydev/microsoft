from datetime import datetime
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func
from app.models.person import Person, Team
from app.models.knowledge_node import KnowledgeNode
from app.models.risk_event import RiskEvent
from app.graph.client import get_graph_client


class GraphService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.graph = get_graph_client()

    async def sync_person_to_graph(self, person: Person):
        team_name = person.team.name if person.team else "Unknown"
        await self.graph.upsert_person(
            str(person.id), person.name, person.email, team_name, person.role or ""
        )
        for node in person.knowledge_nodes:
            days_ago = (datetime.utcnow() - node.last_active_at).days
            await self.graph.upsert_knowledge_edge(
                str(person.id),
                node.concept,
                node.category,
                node.confidence,
                days_ago,
                node.is_unique_owner,
            )

    async def get_org_graph(self, min_confidence: float = 0.5, team_id: str | None = None) -> dict:
        graph_data = await self.graph.get_org_graph(min_confidence=min_confidence)

        # Enrich person nodes with risk level from DB
        risk_result = await self.db.execute(
            select(RiskEvent.affected_person_ids, RiskEvent.severity)
            .where(RiskEvent.is_resolved == False)  # noqa: E712
        )
        person_risks: dict[str, str] = {}
        severity_order = {"critical": 0, "high": 1, "medium": 2, "low": 3}
        for row in risk_result.all():
            if row[0]:
                for pid in row[0]:
                    pid_str = str(pid)
                    current = person_risks.get(pid_str)
                    if current is None or severity_order.get(row[1], 99) < severity_order.get(current, 99):
                        person_risks[pid_str] = row[1]

        # Get bus factor concentrations
        unique_owners = await self.db.execute(
            select(KnowledgeNode.person_id, func.count().label("sole_count"))
            .where(KnowledgeNode.is_unique_owner == True)  # noqa: E712
            .group_by(KnowledgeNode.person_id)
        )
        sole_counts = {str(row[0]): row[1] for row in unique_owners.all()}

        for node in graph_data["nodes"]:
            if node["type"] == "person":
                pid = node["id"]
                node["risk_level"] = person_risks.get(pid)
                node["sole_ownership_count"] = sole_counts.get(pid, 0)

        # Compute stats
        critical_count = sum(
            1 for n in graph_data["nodes"]
            if n.get("risk_level") == "critical"
        )
        graph_data["stats"]["critical_singletons"] = critical_count

        return graph_data

    async def get_person_profile(self, person_id: str) -> dict | None:
        result = await self.db.execute(
            select(Person).where(Person.id == person_id)
        )
        person = result.scalar_one_or_none()
        if not person:
            return None

        knowledge_result = await self.db.execute(
            select(KnowledgeNode)
            .where(KnowledgeNode.person_id == person_id)
            .order_by(KnowledgeNode.confidence.desc())
        )
        nodes = knowledge_result.scalars().all()

        risk_result = await self.db.execute(
            select(RiskEvent)
            .where(
                and_(
                    RiskEvent.affected_person_ids.any(str(person_id)),
                    RiskEvent.is_resolved == False,  # noqa: E712
                )
            )
        )
        risks = risk_result.scalars().all()

        severity_order = {"critical": 0, "high": 1, "medium": 2, "low": 3}
        risk_level = None
        if risks:
            risk_level = min(risks, key=lambda r: severity_order.get(r.severity, 99)).severity

        return {
            "person": {
                "id": str(person.id),
                "name": person.name,
                "email": person.email,
                "role": person.role,
                "team": person.team.name if person.team else None,
                "is_active": person.is_active,
            },
            "knowledge_areas": [
                {
                    "concept": n.concept,
                    "category": n.category,
                    "confidence": n.confidence,
                    "is_unique_owner": n.is_unique_owner,
                    "last_active_days_ago": (datetime.utcnow() - n.last_active_at).days,
                    "evidence_count": n.evidence_count,
                }
                for n in nodes
            ],
            "bus_factor_responsibilities": [
                {"area": n.concept, "is_sole_owner": n.is_unique_owner}
                for n in nodes if n.is_unique_owner
            ],
            "risk_level": risk_level,
            "active_risks": [
                {
                    "id": str(r.id),
                    "severity": r.severity,
                    "title": r.title,
                    "recommendation": r.recommendation,
                }
                for r in risks
            ],
        }
