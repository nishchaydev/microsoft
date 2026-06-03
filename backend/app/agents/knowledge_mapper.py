import json
from datetime import datetime, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from app.agents.base import BaseAgent
from app.models.person import Person
from app.models.activity_event import ActivityEvent
from app.models.knowledge_node import KnowledgeNode


SYSTEM_PROMPT = """You are ShadowMap's Knowledge Extraction Engine. Analyze engineering work artifacts to map what a person genuinely understands.

RULES:
- Deep expertise requires: authoring production code + reviewing others' work + answering questions from others
- Surface familiarity: touched files once or reviewed without substantive comments
- Do NOT infer from job title — only from evidence
- Flag knowledge that appears UNIQUE (no one else shows similar signals)

CONFIDENCE SCALE:
- 0.90–1.00: Core author + frequent reviewer + primary answerer
- 0.70–0.89: Significant contributor (>5 commits) + some review
- 0.50–0.69: Moderate contributor OR sole reviewer
- 0.30–0.49: Minor contributor OR mentioned in discussion
Below 0.30: omit entirely

CATEGORIES: technology | codebase_area | system | domain | architecture

Output ONLY valid JSON. No prose outside the JSON."""


class KnowledgeMapperAgent(BaseAgent):
    name = "knowledge_mapper"
    description = "Extracts knowledge map from engineering activity"

    def __init__(self, db: AsyncSession):
        super().__init__()
        self.db = db

    @property
    def system_prompt(self) -> str:
        return SYSTEM_PROMPT

    async def build_context(self, person_id: str, days_back: int = 90) -> str:
        result = await self.db.execute(select(Person).where(Person.id == person_id))
        person = result.scalar_one_or_none()
        if not person:
            raise ValueError(f"Person {person_id} not found")

        cutoff = datetime.utcnow() - timedelta(days=days_back)

        events_result = await self.db.execute(
            select(ActivityEvent)
            .where(
                and_(
                    ActivityEvent.person_id == person_id,
                    ActivityEvent.occurred_at >= cutoff,
                )
            )
            .order_by(ActivityEvent.occurred_at.desc())
            .limit(500)
        )
        events = events_result.scalars().all()

        commits = [e for e in events if e.event_type == "commit"]
        reviews = [e for e in events if e.event_type in ("pr_review", "pr_author")]
        messages = [e for e in events if e.event_type in ("slack_message", "slack_answer")]

        file_paths = list({
            e.code_area for e in commits if e.code_area
        })

        return f"""Analyze work history for engineer {person.name} ({person.email}) over the last {days_back} days.

COMMITS ({len(commits)} total):
{json.dumps([{"message": e.payload.get("message", ""), "code_area": e.code_area, "technologies": e.technologies, "date": str(e.occurred_at.date())} for e in commits[:100]], indent=2)}

PR REVIEWS ({len(reviews)} total):
{json.dumps([{"title": e.payload.get("title", ""), "body": e.payload.get("body", ""), "code_area": e.code_area, "date": str(e.occurred_at.date())} for e in reviews[:50]], indent=2)}

SLACK MESSAGES ({len(messages)} total):
{json.dumps([{"text": e.payload.get("text", "")[:300], "channel": e.payload.get("channel", ""), "date": str(e.occurred_at.date())} for e in messages[:100]], indent=2)}

FILE PATHS TOUCHED:
{json.dumps(file_paths[:50], indent=2)}

Output this exact JSON structure:
{{
  "person_id": "{person_id}",
  "analyzed_at": "{datetime.utcnow().isoformat()}",
  "knowledge_areas": [
    {{
      "concept": "specific concept name",
      "category": "technology|codebase_area|system|domain|architecture",
      "confidence": 0.0,
      "evidence": ["evidence string 1", "evidence string 2"],
      "evidence_count": 0,
      "last_active_days_ago": 0,
      "is_unique_owner": false,
      "unique_owner_reasoning": null
    }}
  ],
  "knowledge_gaps": [],
  "collaboration_density": {{
    "primary_collaborators": [],
    "isolated_from": []
  }}
}}"""

    def parse_output(self, raw: str) -> dict:
        return self._extract_json(raw)

    async def save_results(self, result_data: dict) -> int:
        person_id = result_data["person_id"]
        saved = 0
        for area in result_data.get("knowledge_areas", []):
            days_ago = area.get("last_active_days_ago", 0)
            last_active = datetime.utcnow() - timedelta(days=days_ago)

            existing = await self.db.execute(
                select(KnowledgeNode).where(
                    and_(
                        KnowledgeNode.person_id == person_id,
                        KnowledgeNode.concept == area["concept"],
                    )
                )
            )
            node = existing.scalar_one_or_none()

            if node:
                node.confidence = area["confidence"]
                node.evidence_count = area.get("evidence_count", node.evidence_count)
                node.is_unique_owner = area.get("is_unique_owner", False)
                node.last_active_at = last_active
                node.raw_evidence = area.get("evidence", [])
                node.updated_at = datetime.utcnow()
            else:
                node = KnowledgeNode(
                    person_id=person_id,
                    concept=area["concept"],
                    category=area["category"],
                    confidence=area["confidence"],
                    evidence_count=area.get("evidence_count", 1),
                    is_unique_owner=area.get("is_unique_owner", False),
                    last_active_at=last_active,
                    raw_evidence=area.get("evidence", []),
                )
                self.db.add(node)
                saved += 1

        await self.db.flush()
        return saved
