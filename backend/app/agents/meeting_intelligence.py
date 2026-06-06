from app.agents.base import BaseAgent
import json

class MeetingIntelligenceAgent(BaseAgent):
    name = "meeting_intelligence_agent"

    @property
    def system_prompt(self) -> str:
        return """You are the Meeting Intelligence Agent.
Your goal is to extract key architectural/technical decisions and assigned action items from a raw meeting transcript.

You will receive a raw meeting transcript.

Your task is to:
1. Extract any formal decisions made (e.g. choosing a specific framework, changing an API contract, deciding on an architecture).
2. Extract any action tasks assigned to specific people.

Output EXACTLY this JSON structure:
{
  "decisions": [
    {
      "title": "<String: Short summary of the decision>",
      "description": "<String: Detailed description of what was decided>",
      "context": "<String: Why it was decided, constraints, alternatives considered>",
      "owner": "<String: Who made or owns this decision>"
    }
  ],
  "tasks": [
    {
      "title": "<String: The action item>",
      "assignee": "<String: Who is supposed to do it>",
      "due_date": "<String: When is it due, if mentioned, else null>"
    }
  ]
}"""

    async def build_context(self, transcript: str, **kwargs) -> str:
        return f"Please extract decisions and tasks from the following meeting transcript:\n\n{transcript}"

    def parse_output(self, raw: str) -> dict:
        return self._extract_json(raw)
