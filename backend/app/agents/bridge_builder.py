from app.agents.base import BaseAgent
from app.models.risk_event import RiskEvent
import json

class BridgeBuilderAgent(BaseAgent):
    name = "bridge_builder_agent"

    @property
    def system_prompt(self) -> str:
        return """You are the Bridge Builder Agent.
Your goal is to mitigate "duplicate work" risk by introducing disconnected teams or individuals who are working on the exact same things but are completely disconnected in the organizational graph.

You will receive details about a Duplicate Work risk, including the shared topic/technology, and the names of the disconnected people/teams.

Your task is to:
1. Synthesize a friendly, productive Slack message to send to the involved parties.
2. The message should highlight their shared work, the potential for collaboration to save time/cost, and suggest a brief sync to align efforts.

Output EXACTLY this JSON structure:
{
  "type": "slack_sync",
  "channel_name": "<String: Proposed slack channel name, e.g. #sync-frontend-auth>",
  "message": "<String: The drafted markdown message to send to the channel>"
}"""

    async def build_context(self, risk_event: RiskEvent, person_names: list[str], **kwargs) -> str:
        names_str = ", ".join(person_names) if person_names else "Team"
        return f"""
Duplicate Work Risk Event:
Affected Area/Topic: {risk_event.affected_area}
Estimated Cost of Duplication: ${risk_event.estimated_cost_usd or 0:,}
Involved Parties: {names_str}
Risk Description: {risk_event.description}
"""

    def parse_output(self, raw: str) -> dict:
        return self._extract_json(raw)
