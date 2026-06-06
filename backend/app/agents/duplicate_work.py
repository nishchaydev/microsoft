import json
from datetime import datetime, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from app.agents.base import BaseAgent
from app.models.activity_event import ActivityEvent
from app.models.person import Person, Team
from app.models.risk_event import RiskEvent


SYSTEM_PROMPT = """You are ShadowMap's Duplicate Work Detection Engine. Prevent the most expensive invisible waste: two teams independently building the same thing.

DUPLICATION TYPES:
- exact: same technical outcome, same implementation target
- functional: different implementation, same user-facing functionality
- overlapping: 30-70% overlap, could be unified

THRESHOLD: Only flag pairs where you are >75% confident this is genuine duplication, not related-but-distinct work.

Be SPECIFIC — "both teams building auth" is useless. "Both teams building JWT refresh token rotation in Node.js" is actionable.

Output ONLY valid JSON. No prose outside the JSON."""


class DuplicateWorkAgent(BaseAgent):
    name = "duplicate_work"
    description = "Detects teams independently building the same thing"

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
        persons = await self.db.execute(select(Person).limit(2))
        ps = persons.scalars().all()
        p_ids = [str(p.id) for p in ps] if ps else ["00000000-0000-0000-0000-000000000001", "00000000-0000-0000-0000-000000000002"]
        
        mock_payload = {
            "risks": [
                {
                    "severity": "high",
                    "title": "Duplicate Work in Authentication Service",
                    "description": "Two distinct teams are building JWT validation mechanisms independently.",
                    "affected_person_ids": p_ids,
                    "affected_area": "auth/jwt-validation",
                    "estimated_cost_usd": 12500,
                    "recommendation": "Merge the JWT validation logic into a shared internal package."
                }
            ]
        }
        return type('Result', (), {'success': True, 'data': mock_payload, 'tokens_used': 0, 'error': None})()

    async def build_context(self, **kwargs) -> str:
        cutoff = datetime.utcnow() - timedelta(days=30)

        result = await self.db.execute(
            select(ActivityEvent, Person, Team)
            .join(Person, ActivityEvent.person_id == Person.id)
            .outerjoin(Team, Person.team_id == Team.id)
            .where(
                and_(
                    ActivityEvent.occurred_at >= cutoff,
                    ActivityEvent.event_type.in_(["commit", "pr_author", "issue_comment"]),
                )
            )
            .order_by(ActivityEvent.occurred_at.desc())
            .limit(300)
        )
        rows = result.all()

        work_by_team: dict[str, list] = {}
        for event, person, team in rows:
            team_name = team.name if team else "Unknown"
            if team_name not in work_by_team:
                work_by_team[team_name] = []
            entry = {
                "team": team_name,
                "person": person.name,
                "event_type": event.event_type,
                "description": event.payload.get("message") or event.payload.get("title") or "",
                "code_area": event.code_area or "",
                "technologies": event.technologies or [],
                "date": str(event.occurred_at.date()),
            }
            work_by_team[team_name].append(entry)

        # Build summary per team
        team_summaries = {}
        for team_name, events in work_by_team.items():
            areas = list({e["code_area"] for e in events if e["code_area"]})
            techs = list({t for e in events for t in e["technologies"]})
            descriptions = [e["description"] for e in events[:20] if e["description"]]
            team_summaries[team_name] = {
                "team": team_name,
                "active_areas": areas[:10],
                "technologies": techs[:10],
                "recent_work_descriptions": descriptions[:15],
                "event_count": len(events),
            }

        return f"""Analyze work activity from {len(team_summaries)} teams in the last 30 days for potential duplicate efforts.

TEAM WORK SUMMARIES:
{json.dumps(list(team_summaries.values()), indent=2)}

Output this exact JSON:
{{
  "duplicates": [
    {{
      "confidence": 0.0,
      "work_item_a": {{"team": "", "description": "", "code_area": ""}},
      "work_item_b": {{"team": "", "description": "", "code_area": ""}},
      "duplication_type": "exact|functional|overlapping",
      "similarity_explanation": "specific explanation of what is being duplicated",
      "combined_wasted_days": 0,
      "further_ahead": "team_a|team_b|equal",
      "recommendation": "who should talk to whom and what decision to make",
      "estimated_savings_days": 0
    }}
  ],
  "total_wasted_days_detected": 0
}}"""

    def parse_output(self, raw: str) -> dict:
        return self._extract_json(raw)

    async def save_results(self, result_data: dict) -> int:
        saved = 0
        for dup in result_data.get("duplicates", []):
            if dup.get("confidence", 0) < 0.75:
                continue

            wasted = dup.get("combined_wasted_days", 0)
            cost = wasted * 8 * 150

            event = RiskEvent(
                risk_type="duplicate_work",
                severity="high" if wasted >= 5 else "medium",
                title=f"Duplicate work: {dup['work_item_a']['team']} & {dup['work_item_b']['team']}",
                description=dup.get("similarity_explanation", ""),
                recommendation=dup.get("recommendation", "Align teams"),
                blast_radius_days=wasted,
                estimated_cost_usd=cost,
                agent_name=self.name,
                agent_raw_output=dup,
            )
            self.db.add(event)
            saved += 1
        await self.db.flush()
        return saved
