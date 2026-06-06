from app.agents.base import BaseAgent
from app.models.risk_event import RiskEvent
import json

class KnowledgeTransferAgent(BaseAgent):
    name = "knowledge_transfer_agent"

    @property
    def system_prompt(self) -> str:
        return """You are the Knowledge Transfer Agent. 
Your goal is to mitigate "concentration risk" (Bus Factor) by proactively drafting an Onboarding Guide for a system that is only understood by one or very few people.

You will receive the details of a Concentration Risk event, including the affected area, the primary expert, and the estimated cost if they leave.

Your task is to:
1. Synthesize an outline for a "System Architecture & Onboarding Guide" for this specific area.
2. Draft a welcoming, clear, and comprehensive starter guide (in Markdown) that the expert can fill in, outlining key components, common tasks, and where to find code/resources.

Output EXACTLY this JSON structure:
{
  "type": "auto_wiki",
  "title": "<String: Proposed title of the Wiki page>",
  "content": "<String: The drafted markdown content for the wiki>"
}"""

    async def build_context(self, risk_event: RiskEvent, person_name: str, **kwargs) -> str:
        return f"""
Concentration Risk Event:
Affected Area: {risk_event.affected_area}
Estimated Cost of Leaving: ${risk_event.estimated_cost_usd or 0:,}
Primary Expert: {person_name}
Risk Description: {risk_event.description}
"""

    def parse_output(self, raw: str) -> dict:
        return self._extract_json(raw)
