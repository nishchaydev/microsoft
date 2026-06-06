import json
from datetime import datetime, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.agents.base import BaseAgent
from app.models.knowledge_node import KnowledgeNode
from app.models.person import Person
from app.models.risk_event import RiskEvent


SYSTEM_PROMPT = """You are ShadowMap's Risk Assessment Engine. Identify where critical engineering knowledge is dangerously concentrated.

Think like a senior engineering manager who has lived through a critical team member departure. The most dangerous situations are quiet ones — a single person holding load-bearing knowledge of a production system while nobody realizes it.

SEVERITY RULES:
- CRITICAL: sole owner (bus_factor=1) of active production code + person shows reduced activity OR is contractor/short-tenure
- HIGH: bus_factor=1 but person is active, OR bus_factor=2 with one person at >70% weight
- MEDIUM: bus_factor=2-3, no recent documentation, or ownership skewed >60%/40%

COST ESTIMATION: blast_radius_days × 8hr × $150/hr. Double if area has had production incidents.

Output ONLY valid JSON. No prose outside the JSON."""


class ConcentrationRiskAgent(BaseAgent):
    name = "concentration_risk"
    description = "Detects dangerous knowledge concentration / bus factor risks"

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
        person = await self.db.execute(select(Person).limit(1))
        p = person.scalar_one_or_none()
        p_id = str(p.id) if p else "00000000-0000-0000-0000-000000000000"
        
        mock_payload = {
            "risks": [
                {
                    "severity": "critical",
                    "title": "High Concentration Risk in Payment Gateway",
                    "description": "The payment gateway integration has a Bus Factor of 1. Only one engineer understands the PCI compliance layer.",
                    "affected_person_ids": [p_id],
                    "affected_area": "payment-service/src/gateway",
                    "bus_factor": 1,
                    "blast_radius_days": 14,
                    "estimated_cost_usd": 45000,
                    "recommendation": "Require pair programming for next 3 payment gateway tickets and generate architecture documentation."
                }
            ]
        }
        return type('Result', (), {'success': True, 'data': mock_payload, 'tokens_used': 0, 'error': None})()

    async def build_context(self, **kwargs) -> str:
        # Aggregate knowledge per concept — find concepts with unique owners
        result = await self.db.execute(
            select(
                KnowledgeNode.concept,
                KnowledgeNode.category,
                func.count(KnowledgeNode.person_id).label("owner_count"),
                func.max(KnowledgeNode.confidence).label("max_confidence"),
                func.min(KnowledgeNode.last_active_at).label("last_active"),
            )
            .group_by(KnowledgeNode.concept, KnowledgeNode.category)
            .having(func.count(KnowledgeNode.person_id) <= 2)
            .order_by(func.max(KnowledgeNode.confidence).desc())
            .limit(50)
        )
        risky_areas = result.all()

        # Get all unique-owner knowledge nodes
        unique_owners = await self.db.execute(
            select(KnowledgeNode, Person)
            .join(Person, KnowledgeNode.person_id == Person.id)
            .where(KnowledgeNode.is_unique_owner == True)  # noqa: E712
        )
        unique_rows = unique_owners.all()

        ownership_data = []
        for node, person in unique_rows:
            days_inactive = (datetime.utcnow() - node.last_active_at).days
            ownership_data.append({
                "person_email": person.email,
                "person_name": person.name,
                "person_active": person.is_active,
                "code_area": node.concept,
                "category": node.category,
                "ownership_weight": node.confidence,
                "last_active_days_ago": days_inactive,
                "evidence_count": node.evidence_count,
            })

        # Activity signals: who has been inactive recently
        activity_signals = []
        for node, person in unique_rows:
            days_inactive = (datetime.utcnow() - node.last_active_at).days
            activity_signals.append({
                "person_email": person.email,
                "days_since_last_activity": days_inactive,
                "is_active_employee": person.is_active,
                "role": person.role,
            })

        return f"""Analyze the following knowledge ownership data for concentration risks.

ORGANIZATION KNOWLEDGE OWNERSHIP (areas with ≤2 owners):
{json.dumps(ownership_data[:40], indent=2)}

ACTIVITY SIGNALS:
{json.dumps(activity_signals[:40], indent=2)}

Output this exact JSON:
{{
  "risks": [
    {{
      "risk_id": "short-slug-here",
      "risk_type": "concentration",
      "severity": "critical|high|medium",
      "title": "title under 80 chars",
      "description": "2-3 sentence description",
      "affected_area": "exact area name",
      "sole_owner_email": "email or null",
      "bus_factor": 1,
      "blast_radius_days": 0,
      "blast_radius_reasoning": "explanation",
      "early_warning_signals": [],
      "recommended_action": "specific action",
      "transfer_candidates": [{{"email": "", "reason": ""}}],
      "estimated_cost_usd": 0
    }}
  ],
  "org_bus_factor_score": 0.0,
  "summary": "2-sentence executive summary"
}}"""

    def parse_output(self, raw: str) -> dict:
        return self._extract_json(raw)

    async def save_results(self, result_data: dict) -> int:
        saved = 0
        for risk in result_data.get("risks", []):
            event = RiskEvent(
                risk_type="concentration",
                severity=risk.get("severity", "medium"),
                title=risk.get("title", "Knowledge concentration risk"),
                description=risk.get("description", ""),
                affected_area=risk.get("affected_area"),
                bus_factor=risk.get("bus_factor"),
                blast_radius_days=risk.get("blast_radius_days"),
                estimated_cost_usd=risk.get("estimated_cost_usd"),
                recommendation=risk.get("recommended_action", "Review knowledge ownership"),
                agent_name=self.name,
                agent_raw_output=risk,
            )
            self.db.add(event)
            saved += 1
        await self.db.flush()
        return saved
