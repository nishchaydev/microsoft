import csv
import io
from datetime import datetime
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models.person import Person, Team
from app.models.activity_event import ActivityEvent
from app.models.risk_event import IngestJob
from app.agents.knowledge_mapper import KnowledgeMapperAgent
from app.graph.client import get_graph_client
from loguru import logger


class IngestService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.graph = get_graph_client()

    async def _get_or_create_person(self, email: str, name: str, team_name: str = "Unknown") -> Person:
        result = await self.db.execute(select(Person).where(Person.email == email))
        person = result.scalar_one_or_none()
        if person:
            return person

        team_result = await self.db.execute(select(Team).where(Team.slug == team_name.lower().replace(" ", "-")))
        team = team_result.scalar_one_or_none()
        if not team:
            team = Team(name=team_name, slug=team_name.lower().replace(" ", "-"))
            self.db.add(team)
            await self.db.flush()

        person = Person(name=name, email=email, team_id=team.id)
        self.db.add(person)
        await self.db.flush()
        return person

    async def ingest_csv(self, content: bytes, job_id: str) -> int:
        await self._update_job(job_id, "running")
        count = 0

        try:
            text = content.decode("utf-8")
            reader = csv.DictReader(io.StringIO(text))

            for row in reader:
                email = row.get("person_email", "").strip()
                if not email:
                    continue

                person = await self._get_or_create_person(
                    email=email,
                    name=row.get("person_name", email.split("@")[0]),
                    team_name=row.get("team", "Unknown"),
                )

                occurred_str = row.get("occurred_at", "")
                try:
                    occurred_at = datetime.fromisoformat(occurred_str)
                except ValueError:
                    occurred_at = datetime.utcnow()

                techs_raw = row.get("technologies", "")
                techs = [t.strip() for t in techs_raw.split(",") if t.strip()] if techs_raw else []

                event = ActivityEvent(
                    person_id=person.id,
                    event_type=row.get("event_type", "commit"),
                    source="csv",
                    payload={
                        "message": row.get("description", ""),
                        "title": row.get("title", ""),
                    },
                    code_area=row.get("code_area", "") or None,
                    technologies=techs,
                    occurred_at=occurred_at,
                )
                self.db.add(event)
                count += 1

                if count % 100 == 0:
                    await self.db.flush()
                    logger.info(f"Ingested {count} events...")

            await self.db.commit()
            await self._update_job(job_id, "completed", records_count=count)

            # Trigger knowledge mapping for all unique people
            await self._run_knowledge_mapping()

        except Exception as e:
            logger.error(f"CSV ingest failed: {e}")
            await self._update_job(job_id, "failed", error=str(e))
            raise

        return count

    async def _run_knowledge_mapping(self):
        result = await self.db.execute(select(Person).where(Person.is_active == True))  # noqa: E712
        people = result.scalars().all()

        for person in people:
            try:
                agent = KnowledgeMapperAgent(self.db)
                result = await agent.run(person_id=str(person.id))
                if result.success:
                    await agent.save_results(result.data)
                    # Sync to Neo4j
                    await self.graph.upsert_person(
                        str(person.id), person.name, person.email,
                        person.team.name if person.team else "Unknown",
                        person.role or "",
                    )
                    for area in result.data.get("knowledge_areas", []):
                        days_ago = area.get("last_active_days_ago", 0)
                        await self.graph.upsert_knowledge_edge(
                            str(person.id),
                            area["concept"],
                            area["category"],
                            area["confidence"],
                            days_ago,
                            area.get("is_unique_owner", False),
                        )
            except Exception as e:
                logger.warning(f"Knowledge mapping failed for {person.email}: {e}")

        await self.db.commit()
        logger.info(f"Knowledge mapping complete for {len(people)} people")

    async def _update_job(self, job_id: str, status: str, records_count: int = 0, error: str | None = None):
        result = await self.db.execute(select(IngestJob).where(IngestJob.id == job_id))
        job = result.scalar_one_or_none()
        if job:
            job.status = status
            job.records_count = records_count
            job.error_message = error
            if status == "running":
                job.started_at = datetime.utcnow()
            elif status in ("completed", "failed"):
                job.completed_at = datetime.utcnow()
            await self.db.commit()
