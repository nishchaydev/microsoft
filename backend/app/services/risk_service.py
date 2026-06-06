from datetime import datetime
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, update
from app.models.risk_event import RiskEvent
from app.models.person import Person
from app.agents import ConcentrationRiskAgent, KnowledgeDecayAgent, DuplicateWorkAgent
from app.graph.client import get_graph_client
from loguru import logger


class RiskService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.graph = get_graph_client()

    async def get_risks(
        self,
        severity: str | None = None,
        risk_type: str | None = None,
        is_resolved: bool = False,
        limit: int = 20,
        offset: int = 0,
    ) -> tuple[int, list[RiskEvent]]:
        conditions = [RiskEvent.is_resolved == is_resolved]
        if severity:
            conditions.append(RiskEvent.severity == severity)
        if risk_type:
            conditions.append(RiskEvent.risk_type == risk_type)

        result = await self.db.execute(
            select(RiskEvent)
            .where(and_(*conditions))
            .order_by(
                RiskEvent.severity.in_(["critical"]).desc(),
                RiskEvent.computed_at.desc(),
            )
            .limit(limit)
            .offset(offset)
        )
        risks = result.scalars().all()

        count_result = await self.db.execute(
            select(RiskEvent).where(and_(*conditions))
        )
        total = len(count_result.scalars().all())

        return total, risks

    async def resolve_risk(self, risk_id: str, resolved_by: str) -> RiskEvent | None:
        result = await self.db.execute(
            select(RiskEvent).where(RiskEvent.id == risk_id)
        )
        risk = result.scalar_one_or_none()
        if not risk or risk.is_resolved:
            return None
        risk.is_resolved = True
        risk.resolved_at = datetime.utcnow()
        risk.resolved_by = resolved_by
        await self.db.flush()
        return risk

    async def run_all_agents(self) -> dict:
        results = {}

        logger.info("Running ConcentrationRiskAgent")
        concentration_agent = ConcentrationRiskAgent(self.db)
        c_result = await concentration_agent.run()
        if c_result.success:
            saved = await concentration_agent.save_results(c_result.data)
            results["concentration"] = {"saved": saved, "tokens": c_result.tokens_used}
        else:
            results["concentration"] = {"error": c_result.error}

        logger.info("Running KnowledgeDecayAgent")
        decay_agent = KnowledgeDecayAgent(self.db)
        d_result = await decay_agent.run()
        if d_result.success:
            saved = await decay_agent.save_results(d_result.data)
            results["decay"] = {"saved": saved, "tokens": d_result.tokens_used}
        else:
            results["decay"] = {"error": d_result.error}

        logger.info("Running DuplicateWorkAgent")
        dup_agent = DuplicateWorkAgent(self.db)
        dup_result = await dup_agent.run()
        if dup_result.success:
            saved = await dup_agent.save_results(dup_result.data)
            results["duplicate_work"] = {"saved": saved, "tokens": dup_result.tokens_used}
        else:
            results["duplicate_work"] = {"error": dup_result.error}

        await self.db.commit()
        return results

    async def run_interventions(self) -> dict:
        results = {"knowledge_transfer": 0, "bridge_builder": 0}
        
        # 1. Knowledge Transfer Interventions
        # Get unresolved concentration risks without interventions
        c_risks = await self.db.execute(
            select(RiskEvent).where(
                and_(
                    RiskEvent.risk_type == "concentration",
                    RiskEvent.is_resolved == False,
                    RiskEvent.intervention_payload.is_(None)
                )
            )
        )
        c_risks = c_risks.scalars().all()
        
        if c_risks:
            from app.agents.knowledge_transfer import KnowledgeTransferAgent
            kt_agent = KnowledgeTransferAgent()
            for risk in c_risks:
                # Fetch person name
                person = None
                if risk.affected_person_ids:
                    person = await self.db.execute(select(Person).where(Person.id == risk.affected_person_ids[0]))
                    person = person.scalar_one_or_none()
                person_name = person.name if person else "Unknown"
                
                res = await kt_agent.run(risk_event=risk, person_name=person_name)
                if res.success:
                    risk.intervention_payload = res.data
                    results["knowledge_transfer"] += 1

        # 2. Bridge Builder Interventions
        # Get unresolved duplicate work risks without interventions
        d_risks = await self.db.execute(
            select(RiskEvent).where(
                and_(
                    RiskEvent.risk_type == "duplicate_work",
                    RiskEvent.is_resolved == False,
                    RiskEvent.intervention_payload.is_(None)
                )
            )
        )
        d_risks = d_risks.scalars().all()
        
        if d_risks:
            from app.agents.bridge_builder import BridgeBuilderAgent
            bb_agent = BridgeBuilderAgent()
            for risk in d_risks:
                # Fetch person names
                persons = []
                for pid in risk.affected_person_ids:
                    p = await self.db.execute(select(Person).where(Person.id == pid))
                    p = p.scalar_one_or_none()
                    if p:
                        persons.append(p.name)
                
                res = await bb_agent.run(risk_event=risk, person_names=persons)
                if res.success:
                    risk.intervention_payload = res.data
                    results["bridge_builder"] += 1
                    
        await self.db.commit()
        return results

