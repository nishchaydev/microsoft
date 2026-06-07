# AI Coworker OS (ShadowMap)

[![Microsoft Build AI Hackathon](https://img.shields.io/badge/Microsoft%20Build-AI%20Hackathon-0078D4?logo=microsoft&logoColor=white)](#)
[![Next.js](https://img.shields.io/badge/Next.js-15.5-black?logo=nextdotjs)](#tech-stack-implemented)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi)](#tech-stack-implemented)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector-4169E1?logo=postgresql)](#database--storage)
[![Neo4j](https://img.shields.io/badge/Neo4j-5.x-4581C3?logo=neo4j)](#database--storage)

> Theme: **AI at Work – Productivity & Teamwork Reimagined**

AI Coworker OS is implemented in this repository as **ShadowMap**: a system that maps organizational knowledge from engineering activity, detects ownership risks, and surfaces intervention-ready alerts.

---

## Project Overview

Engineering teams often fail not because work is missing, but because critical knowledge is concentrated, duplicated, or decaying silently.  
This project solves that by combining:

- **Knowledge Intelligence** from activity signals (commits, PR reviews, Slack-style events via ingest)
- **ShadowMap Knowledge Graph** (people ↔ knowledge nodes)
- **AI risk detection agents** (concentration, decay, duplicate work)
- **Decision Memory + AI Task Generation** from meeting transcripts
- **Execution visibility** through task tracking and analytics views

The frontend provides a live dashboard and organizational radar, while the backend orchestrates ingest, knowledge mapping, risk generation, and interventions.

---

## Problem Being Solved

The repository targets three high-cost productivity failures:

1. **Knowledge concentration (Bus Factor risk)**  
   One engineer becomes sole owner of critical areas.
2. **Duplicate work across teams**  
   Teams unknowingly build overlapping solutions.
3. **Knowledge decay**  
   Previously-owned systems become stale/orphaned.

It also adds **decision continuity** by extracting decisions/tasks from meeting transcripts and tracking them in a single workspace.

---

## Solution Architecture

### High-level architecture

```mermaid
flowchart LR
    UI[Next.js Frontend]
    API[FastAPI Backend]
    PG[(PostgreSQL + pgvector)]
    NEO[(Neo4j)]
    REDIS[(Redis)]
    AGENTS[AI Agents]
    WS[WebSocket Alerts]

    UI -->|REST /api/v1| API
    UI -->|WS /ws/alerts| WS
    WS --> API
    API --> PG
    API --> NEO
    API --> REDIS
    API --> AGENTS
    AGENTS --> PG
    AGENTS --> NEO
```

### Workflow

```mermaid
sequenceDiagram
    participant User
    participant FE as Frontend
    participant BE as FastAPI
    participant DB as PostgreSQL
    participant G as Neo4j
    participant A as AI Agents

    User->>FE: Load Demo Data
    FE->>BE: POST /api/v1/ingest/demo
    BE->>DB: Store ingest job + activity events
    BE->>A: Run KnowledgeMapper per person
    A->>DB: Save knowledge nodes
    A->>G: Upsert person/knowledge graph
    FE->>BE: POST /api/v1/agents/run
    BE->>A: Run risk agents + interventions
    A->>DB: Save risk events/intervention payloads
    FE->>BE: GET graph/risks/people
    BE-->>FE: Risk + graph intelligence
```

---

## Major Modules & Features

### Frontend (Next.js App Router)
- **Dashboard (`/dashboard`)**: Org radar (D3), risk panel, live alert panel, metric cards.
- **Risks (`/risks`)**: Full risk listing and recommendations.
- **People (`/people`)**: People cards + person detail drawer.
- **Decisions (`/decisions`)**: Transcript upload, extracted decisions, generated task list.
- **Analytics (`/analytics`)**: Workspace auditor and summary metrics.

Key frontend components/hooks:
- `src/components/OrgRadar.tsx` (knowledge graph visualization)
- `src/components/RiskPanel.tsx` (risk + intervention UI)
- `src/hooks/useOrgGraph.ts`, `useRisks.ts`, `useAlerts.ts`
- `src/lib/api.ts`, `src/lib/websocket.ts`

### Backend (FastAPI)
- **Ingestion**: CSV/demo ingest jobs with async processing.
- **Knowledge Mapping**: `KnowledgeMapperAgent` creates per-person knowledge nodes.
- **Risk Detection**:
  - `ConcentrationRiskAgent`
  - `KnowledgeDecayAgent`
  - `DuplicateWorkAgent`
- **Interventions**:
  - `KnowledgeTransferAgent` (auto wiki draft payload)
  - `BridgeBuilderAgent` (slack sync draft payload)
- **Decision Intelligence**:
  - `MeetingIntelligenceAgent` extracts decisions + action tasks from transcripts.

### Database & Storage
- **PostgreSQL + pgvector**
  - Tables for people, activity events, knowledge nodes, risks, ingest jobs, meetings, decisions, action tasks.
- **Neo4j**
  - Person and knowledge graph nodes/relationships (`KNOWS`).
- **Redis**
  - Provisioned in compose stack for runtime/cache support.

### AI Components
- `BaseAgent` supports provider selection:
  - **Groq** (if `GROQ_API_KEY`)
  - **Anthropic** (if `ANTHROPIC_API_KEY`)
  - **Gemini** fallback (if `GEMINI_API_KEY`)
  - Mock mode if no key available

> Note: The current implementation in this repo does **not** yet wire Azure OpenAI / Azure Speech-to-Text / LangGraph / Qdrant in runtime flows.

---

## Tech Stack (Implemented)

- **Frontend**: Next.js 15, React 18, TypeScript, Tailwind CSS, D3, Recharts, Framer Motion
- **Backend**: FastAPI, SQLAlchemy (async), Uvicorn, Pydantic Settings
- **Data Layer**: PostgreSQL (pgvector), Neo4j, Redis
- **AI/LLM SDKs**: Anthropic, Groq, Google Generative AI
- **Infra**: Docker Compose

---

## Folder Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── api/v1/           # REST + WS endpoints
│   │   ├── agents/           # AI agents (knowledge/risk/decision/intervention)
│   │   ├── core/             # settings + DB session
│   │   ├── graph/            # Neo4j client
│   │   ├── models/           # SQLAlchemy models
│   │   └── services/         # ingest/graph/risk services
│   ├── scripts/init_db.py
│   └── requirements.txt
├── frontend/
│   ├── src/app/              # pages (dashboard, risks, people, decisions, analytics)
│   ├── src/components/       # UI components
│   ├── src/hooks/            # data hooks
│   └── src/lib/              # API + websocket client + shared types
├── infra/
│   ├── schema.sql            # PostgreSQL schema
│   ├── neo4j_schema.cypher   # Neo4j constraints/indexes
│   └── init.sh               # infra boot helper
├── seed/
│   ├── generate.py           # demo activity generator
│   └── demo_activity.csv
└── docker-compose.yml
```

---

## Setup & Installation

### Prerequisites
- Docker + Docker Compose
- Node.js 20+ (frontend)
- Python 3.11 (backend)

### 1) Clone & configure env
```bash
cp /tmp/workspace/nishchaydev/microsoft/.env.example /tmp/workspace/nishchaydev/microsoft/.env
```
Fill API keys as needed (`ANTHROPIC_API_KEY`, `GROQ_API_KEY`, or `GEMINI_API_KEY`).

### 2) Start full stack (recommended)
```bash
cd /tmp/workspace/nishchaydev/microsoft
docker compose up --build
```

Services:
- Frontend: `http://localhost:3000`
- Backend docs: `http://localhost:8000/docs`
- Neo4j Browser: `http://localhost:7474`

### 3) Load demo dataset
Option A (from UI): click **Load Demo Data** on dashboard.  
Option B (API):
```bash
curl -X POST http://localhost:8000/api/v1/ingest/demo
curl -X POST http://localhost:8000/api/v1/agents/run
```

### Local dev without compose (optional)

Backend:
```bash
cd /tmp/workspace/nishchaydev/microsoft/backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Frontend:
```bash
cd /tmp/workspace/nishchaydev/microsoft/frontend
npm install
npm run dev
```

---

## Environment Variables

Based on `backend/app/core/config.py` + `.env.example`:

| Variable | Purpose |
|---|---|
| `ENVIRONMENT` | Runtime mode (`development` / `production`) |
| `SECRET_KEY` | App secret |
| `DATABASE_URL` | Async SQLAlchemy connection string |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Compose/Postgres bootstrap |
| `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD` | Neo4j connection |
| `REDIS_URL` | Redis connection |
| `ANTHROPIC_API_KEY`, `CLAUDE_MODEL` | Anthropic provider |
| `GROQ_API_KEY`, `GROQ_MODEL` | Groq provider |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini provider/fallback |
| `SLACK_BOT_TOKEN`, `SLACK_ALERTS_CHANNEL`, `SLACK_CHANNEL_EVENTS`, `SLACK_CHANNEL_MEETINGS`, `SLACK_CHANNEL_TASKS` | Slack integration fields |
| `GITHUB_TOKEN` | GitHub ingest/integration token (optional) |
| `OBSERVER_USER_ID`, `MACHINE_ID` | Observer metadata fields |
| `NEXT_PUBLIC_API_URL` | Frontend backend base URL |
| `NEXT_PUBLIC_WS_URL` | Frontend websocket base URL |

---

## API Documentation

Base URL: `http://localhost:8000/api/v1`

### Health
- `GET /health` → service status

### Graph
- `GET /graph/org?min_confidence=0.5&team_id=<optional>`
- `GET /graph/person/{person_id}`

### People
- `GET /people?team_id=<optional>&is_active=true`
- `GET /people/{person_id}`

### Risks
- `GET /risks?severity=critical|high|medium|low&risk_type=<type>&is_resolved=false&limit=20&offset=0`
- `PATCH /risks/{risk_id}/resolve`  
  Body: `{ "resolved_by": "<user-id-or-name>" }`

### Ingest
- `POST /ingest/csv` (multipart file upload, `.csv`)
- `POST /ingest/demo`
- `GET /ingest/jobs/{job_id}`

### Agents
- `POST /agents/run` (runs all risk agents + interventions)

### Decision Intelligence
- `POST /decisions/meetings/upload`  
  Body: `{ "title": "...", "transcript": "..." }`
- `GET /decisions/decisions`
- `GET /decisions/tasks`
- `PATCH /decisions/tasks/{task_id}/status?status=todo|in_progress|done`

### WebSocket
- `WS /ws/alerts`  
  Ping payload: `{ "type": "ping" }` → server responds `{ "type": "pong" }`

---

## Architecture Workflow Highlights

1. Ingest activity events into PostgreSQL (`activity_events`).
2. Run knowledge mapping agent → populate `knowledge_nodes`.
3. Sync people/knowledge relationships into Neo4j graph.
4. Run risk agents to create `risk_events`.
5. Generate intervention payloads for unresolved concentration/duplicate risks.
6. Expose intelligence to frontend via REST + WebSocket.
7. Track decision/task extraction from transcript uploads.

---

## Screenshots (Placeholders)

> Add files under `docs/screenshots/` and replace placeholders below.

| Screen | Placeholder |
|---|---|
| Org Radar Dashboard | `![Dashboard](docs/screenshots/dashboard.png)` |
| Risks Panel | `![Risks](docs/screenshots/risks.png)` |
| People Knowledge Drawer | `![People](docs/screenshots/people.png)` |
| Decision Intelligence | `![Decisions](docs/screenshots/decisions.png)` |
| Analytics Auditor | `![Analytics](docs/screenshots/analytics.png)` |

---

## Future Scope

Planned/desired evolution aligned with hackathon vision:

- Integrate **Azure OpenAI** and **Azure Speech-to-Text** pipelines for meeting ingestion.
- Add **LangGraph** orchestration for multi-agent stateful workflows.
- Add **Qdrant** (or equivalent vector service) for scalable semantic retrieval.
- Push real Slack/GitHub event ingestion (beyond CSV/demo flows).
- Add ownership trend forecasting and automated policy-based interventions.
- Add production auth, RBAC, and tenant isolation.

---

## Contributors

- Repository owner and contributors: [`nishchaydev/microsoft`](https://github.com/nishchaydev/microsoft)
- To list all contributors:
  - `https://github.com/nishchaydev/microsoft/graphs/contributors`

---

## License

No explicit license file was detected in this repository. Add a `LICENSE` file if you plan to distribute this project publicly.
