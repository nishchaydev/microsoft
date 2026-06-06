import json
from datetime import datetime, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from app.agents.base import BaseAgent
from app.models.knowledge_node import KnowledgeNode
from app.models.person import Person
from app.models.risk_event import RiskEvent


SYSTEM_PROMPT = """You are ShadowMap's Knowledge Decay Detector. Find engineering areas where institutional knowledge is quietly disappearing.

Decay signals:
- Code area with no activity in 90+ days
- Primary owner has left the organization
- Secondary owners shifted to different projects
- Area referenced in production incidents without active owner

DECAY STAGES:
- early: 60-90 days inactive, owner still present but less engaged
- accelerating: 90-180 days inactive OR owner's focus has shifted
- critical: 180+ days inactive AND only 1-2 people with knowledge
- lost: Owner departed, no remaining active knowledge holders

knowledge_health_score: 0 (no knowledge) to 100 (fully documented, multiple active owners)

Only flag ACTIVE production code. Do not flag intentionally archived code.

Output ONLY valid JSON. No prose outside the JSON."""


class KnowledgeDecayAgent(BaseAgent):
    name = "knowledge_decay"
    description = "Detects decaying/orphaned knowledge areas"

    def __init__(self, db: AsyncSession):
        super().__init__()
        self.db = db

    @property
    def system_prompt(self) -> str:
        return SYSTEM_PROMPT

    async def run(self, **kwargs):
        # MOCK IMPLEMENTATION
        from app.models.person import Person
        from sqlalchemy import select
        persons = await self.db.execute(select(Person).limit(1))
        p = persons.scalar_one_or_none()
        p_id = str(p.id) if p else "00000000-0000-0000-0000-000000000000"
        
        mock_payload = {
            "risks": [
                {
                    "severity": "medium",
                    "title": "Knowledge Decay in Legacy Billing",
                    "description": "The legacy billing module hasn't been touched in 8 months, but is critical.",
                    "affected_person_ids": [p_id],
                    "affected_area": "billing/legacy-parser",
                    "estimated_cost_usd": 8000,
                    "recommendation": "Schedule a code walkthrough session."
                }
            ]
        }
        return type('Result', (), {'success': True, 'data': mock_payload, 'tokens_used': 0, 'error': None})()

    async def build_context(self, **kwargs) -> str:
        cutoff_90 = datetime.utcnow() - timedelta(days=90)
        cutoff_180 = datetime.utcnow() - timedelta(days=180)

        # Find stale knowledge nodes
        stale_result = await self.db.execute(
            select(KnowledgeNode, Person)
            .join(Person, KnowledgeNode.person_id == Person.id)
            .where(KnowledgeNode.last_active_at < cutoff_90)
            .order_by(KnowledgeNode.last_active_at.asc())
            .limit(60)
        )
        stale_rows = stale_result.all()

        # Departed person knowledge
        departed_result = await self.db.execute(
            select(KnowledgeNode, Person)
            .join(Person, KnowledgeNode.person_id == Person.id)
            .where(and_(Person.is_active == False, KnowledgeNode.confidence > 0.5))  # noqa: E712
        )
        departed_rows = departed_result.all()

        codebase_data = []
        for node, person in stale_rows:
            days_inactive = (datetime.utcnow() - node.last_active_at).days
            codebase_data.append({
                "area_path": node.concept,
                "category": node.category,
                "last_active_days_ago": days_inactive,
                "owner_email": person.email,
                "owner_name": person.name,
                "owner_active": person.is_active,
                "ownership_weight": node.confidence,
                "evidence_count": node.evidence_count,
            })

        departed_data = []
        for node, person in departed_rows:
            departed_data.append({
                "area": node.concept,
                "departed_owner": person.email,
                "departure_date": str(person.departure_date) if person.departure_date else "unknown",
                "original_confidence": node.confidence,
            })

        return f"""Analyze the following for knowledge decay.

STALE KNOWLEDGE AREAS (no activity in 90+ days):
{json.dumps(codebase_data[:40], indent=2)}

ORPHANED BY DEPARTED ENGINEERS:
{json.dumps(departed_data[:20], indent=2)}

Output this exact JSON:
{{
  "decaying_areas": [
    {{
      "area": "exact path or system",
      "knowledge_health_score": 0,
      "decay_stage": "early|accelerating|critical|lost",
      "decay_causes": [],
      "last_expert_email": "email or null",
      "last_expert_status": "active|departed|transferred",
      "active_owners_count": 0,
      "production_risk": "high|medium|low",
      "production_risk_reasoning": "why this causes incidents",
      "recovery_recommendation": {{
        "action": "specific action",
        "best_candidate_email": "email",
        "estimated_recovery_hours": 0
      }}
    }}
  ],
  "knowledge_health_trend": "improving|stable|declining",
  "highest_risk_departure": {{
    "email": "most damaging departed engineer",
    "orphaned_areas": []
  }}
}}"""

    def parse_output(self, raw: str) -> dict:
        return self._extract_json(raw)

    async def save_results(self, result_data: dict) -> int:
        saved = 0
        for area in result_data.get("decaying_areas", []):
            health_score = area.get("knowledge_health_score", 50)
            if health_score > 60:
                continue  # Not severe enough to create an event

            severity = "low"
            if health_score < 20:
                severity = "critical"
            elif health_score < 40:
                severity = "high"
            elif health_score < 60:
                severity = "medium"

            event = RiskEvent(
                risk_type="decay",
                severity=severity,
                title=f"Knowledge decaying: {area.get('area', 'unknown area')}",
                description=f"Decay stage: {area.get('decay_stage')}. {area.get('production_risk_reasoning', '')}",
                affected_area=area.get("area"),
                recommendation=area.get("recovery_recommendation", {}).get("action", "Assign knowledge recovery"),
                agent_name=self.name,
                agent_raw_output=area,
            )
            self.db.add(event)
            saved += 1
        await self.db.flush()
        return saved
