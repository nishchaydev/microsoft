from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any
import json
import asyncio
from loguru import logger
from app.core.config import get_settings

settings = get_settings()


@dataclass
class AgentResult:
    success: bool
    data: dict[str, Any] = field(default_factory=dict)
    error: str | None = None
    tokens_used: int = 0


class BaseAgent(ABC):
    name: str = "base_agent"

    def __init__(self):
        if settings.groq_api_key:
            self._provider = "groq"
            import groq
            self._client = groq.AsyncGroq(api_key=settings.groq_api_key)
        elif settings.anthropic_api_key:
            self._provider = "anthropic"
            import anthropic
            self._client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)
        elif settings.gemini_api_key:
            self._provider = "gemini"
            import google.generativeai as genai
            genai.configure(api_key=settings.gemini_api_key)
            self._client = genai.GenerativeModel(
                model_name=settings.gemini_model,
                system_instruction=self.system_prompt,
            )
        else:
            self._provider = "mock"
        logger.info(f"Agent [{self.name}] using provider: {self._provider}")

    @property
    @abstractmethod
    def system_prompt(self) -> str: ...

    @abstractmethod
    async def build_context(self, **kwargs) -> str: ...

    @abstractmethod
    def parse_output(self, raw: str) -> dict: ...

    async def run(self, **kwargs) -> AgentResult:
        logger.info(f"Agent [{self.name}] starting")
        try:
            context = await self.build_context(**kwargs)
            if self._provider == "anthropic":
                raw, tokens = await self._call_anthropic(context)
            elif self._provider == "groq":
                raw, tokens = await self._call_groq(context)
            else:
                raw, tokens = await self._call_gemini(context)
            data = self.parse_output(raw)
            logger.info(f"Agent [{self.name}] completed — {tokens} tokens")
            return AgentResult(success=True, data=data, tokens_used=tokens)
        except Exception as exc:
            logger.error(f"Agent [{self.name}] failed: {exc}")
            return AgentResult(success=False, error=str(exc))

    async def _call_anthropic(self, context: str) -> tuple[str, int]:
        response = await self._client.messages.create(
            model=settings.claude_model,
            max_tokens=8192,
            thinking={"type": "adaptive"},
            system=[
                {
                    "type": "text",
                    "text": self.system_prompt,
                    "cache_control": {"type": "ephemeral"},
                }
            ],
            messages=[{"role": "user", "content": context}],
        )
        raw = next(b.text for b in response.content if b.type == "text")
        tokens = response.usage.input_tokens + response.usage.output_tokens
        return raw, tokens

    async def _call_groq(self, context: str) -> tuple[str, int]:
        response = await self._client.chat.completions.create(
            model=settings.groq_model,
            messages=[
                {"role": "system", "content": self.system_prompt + "\n\nIMPORTANT: Respond with valid JSON only. No markdown, no prose outside the JSON."},
                {"role": "user", "content": context}
            ],
            response_format={"type": "json_object"}
        )
        raw = response.choices[0].message.content
        tokens = response.usage.total_tokens
        return raw, tokens

    async def _call_gemini(self, context: str) -> tuple[str, int]:
        prompt = f"{context}\n\nIMPORTANT: Respond with valid JSON only. No markdown, no code fences, no prose outside the JSON."
        # Retry up to 3 times on 429 rate limit, honouring the retry_delay hint
        for attempt in range(3):
            try:
                response = await self._client.generate_content_async(prompt)
                raw = response.text
                tokens = getattr(response.usage_metadata, "total_token_count", 0) or 0
                return raw, tokens
            except Exception as exc:
                msg = str(exc)
                if "429" in msg and attempt < 2:
                    # extract suggested wait from error or default to 60s
                    wait = 60
                    if "retry_delay" in msg:
                        import re
                        m = re.search(r"seconds:\s*(\d+)", msg)
                        if m:
                            wait = int(m.group(1)) + 5
                    logger.warning(f"Gemini rate limited, retrying in {wait}s...")
                    await asyncio.sleep(wait)
                else:
                    raise

    @staticmethod
    def _extract_json(text: str) -> dict:
        # Strip markdown code fences Gemini sometimes adds despite instructions
        text = text.strip()
        if text.startswith("```"):
            text = text.split("\n", 1)[-1]
            text = text.rsplit("```", 1)[0]

        start = text.find("{")
        if start == -1:
            start = text.find("[")
        if start == -1:
            raise ValueError("No JSON found in agent output")
        bracket_map = {"{": "}", "[": "]"}
        open_b = text[start]
        close_b = bracket_map[open_b]
        depth = 0
        for i, ch in enumerate(text[start:], start):
            if ch == open_b:
                depth += 1
            elif ch == close_b:
                depth -= 1
                if depth == 0:
                    return json.loads(text[start : i + 1])
        raise ValueError("Malformed JSON in agent output")
