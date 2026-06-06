from fastapi import APIRouter
from app.api.v1 import graph, risks, people, ingest, ws, agents, decisions

api_router = APIRouter()
api_router.include_router(graph.router, prefix="/graph", tags=["graph"])
api_router.include_router(risks.router, prefix="/risks", tags=["risks"])
api_router.include_router(people.router, prefix="/people", tags=["people"])
api_router.include_router(ingest.router, prefix="/ingest", tags=["ingest"])
api_router.include_router(decisions.router, prefix="/decisions", tags=["decisions"])
api_router.include_router(agents.router, prefix="/agents", tags=["agents"])
api_router.include_router(ws.router, tags=["websocket"])
