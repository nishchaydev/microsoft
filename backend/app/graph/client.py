from functools import lru_cache
from neo4j import AsyncGraphDatabase, AsyncDriver
from loguru import logger
from app.core.config import get_settings

settings = get_settings()


class GraphClient:
    def __init__(self):
        self._driver: AsyncDriver | None = None

    def _get_driver(self) -> AsyncDriver:
        if self._driver is None:
            self._driver = AsyncGraphDatabase.driver(
                settings.neo4j_uri,
                auth=(settings.neo4j_user, settings.neo4j_password),
            )
        return self._driver

    async def initialize_schema(self):
        try:
            async with self._get_driver().session() as session:
                constraints = [
                    "CREATE CONSTRAINT person_id IF NOT EXISTS FOR (p:Person) REQUIRE p.id IS UNIQUE",
                    "CREATE CONSTRAINT codearea_id IF NOT EXISTS FOR (c:CodeArea) REQUIRE c.id IS UNIQUE",
                    "CREATE CONSTRAINT technology_id IF NOT EXISTS FOR (t:Technology) REQUIRE t.id IS UNIQUE",
                ]
                for constraint in constraints:
                    await session.run(constraint)
            logger.info("Neo4j schema initialized")
        except Exception as e:
            logger.warning(f"Neo4j schema init failed (may already exist): {e}")

    async def close(self):
        if self._driver:
            await self._driver.close()

    async def upsert_person(self, person_id: str, name: str, email: str, team: str, role: str):
        async with self._get_driver().session() as session:
            await session.run(
                """
                MERGE (p:Person {id: $id})
                SET p.name = $name, p.email = $email, p.team = $team, p.role = $role
                """,
                id=person_id, name=name, email=email, team=team, role=role or "",
            )

    async def upsert_knowledge_edge(
        self,
        person_id: str,
        concept: str,
        category: str,
        confidence: float,
        last_active_days_ago: int,
        is_sole_owner: bool,
    ):
        node_label = "CodeArea" if category == "codebase_area" else "Technology" if category == "technology" else "Concept"
        async with self._get_driver().session() as session:
            await session.run(
                f"""
                MERGE (p:Person {{id: $person_id}})
                MERGE (c:{node_label} {{id: $concept_id}})
                SET c.name = $concept
                MERGE (p)-[r:KNOWS]->(c)
                SET r.confidence = $confidence,
                    r.last_active_days_ago = $last_active_days_ago,
                    r.is_sole_owner = $is_sole_owner,
                    r.updated_at = datetime()
                """,
                person_id=person_id,
                concept_id=f"{category}:{concept}",
                concept=concept,
                confidence=confidence,
                last_active_days_ago=last_active_days_ago,
                is_sole_owner=is_sole_owner,
            )

    async def get_org_graph(self, min_confidence: float = 0.5, team_id: str | None = None) -> dict:
        async with self._get_driver().session() as session:
            result = await session.run(
                """
                MATCH (p:Person)-[r:KNOWS]->(c)
                WHERE r.confidence >= $min_confidence
                RETURN p, r, c
                ORDER BY r.confidence DESC
                LIMIT 500
                """,
                min_confidence=min_confidence,
            )
            records = await result.data()

        nodes = {}
        edges = []

        for record in records:
            person = record["p"]
            concept = record["c"]
            rel = record["r"]

            p_id = person["id"]
            c_id = concept.get("id", concept.get("name", "unknown"))

            if p_id not in nodes:
                nodes[p_id] = {
                    "id": p_id,
                    "type": "person",
                    "label": person.get("name", "Unknown"),
                    "team": person.get("team", ""),
                    "metadata": {"email": person.get("email", ""), "role": person.get("role", "")},
                }

            if c_id not in nodes:
                labels = list(concept.labels) if hasattr(concept, "labels") else ["Concept"]
                node_type = "codebase_area" if "CodeArea" in labels else "technology" if "Technology" in labels else "concept"
                nodes[c_id] = {
                    "id": c_id,
                    "type": node_type,
                    "label": concept.get("name", c_id),
                    "metadata": {},
                }

            edges.append({
                "source": p_id,
                "target": c_id,
                "type": "KNOWS",
                "weight": rel.get("confidence", 0),
                "is_sole_owner": rel.get("is_sole_owner", False),
            })

        return {
            "nodes": list(nodes.values()),
            "edges": edges,
            "stats": {
                "total_people": sum(1 for n in nodes.values() if n["type"] == "person"),
                "total_nodes": len(nodes),
            },
        }

    async def get_person_graph(self, person_id: str) -> dict:
        async with self._get_driver().session() as session:
            result = await session.run(
                """
                MATCH (p:Person {id: $person_id})-[r:KNOWS]->(c)
                RETURN p, r, c
                ORDER BY r.confidence DESC
                """,
                person_id=person_id,
            )
            records = await result.data()

        knowledge = []
        for record in records:
            concept = record["c"]
            rel = record["r"]
            knowledge.append({
                "concept": concept.get("name", ""),
                "confidence": rel.get("confidence", 0),
                "is_sole_owner": rel.get("is_sole_owner", False),
                "last_active_days_ago": rel.get("last_active_days_ago", 0),
            })

        return {"knowledge_areas": knowledge}


@lru_cache
def get_graph_client() -> GraphClient:
    return GraphClient()
