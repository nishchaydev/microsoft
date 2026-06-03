# Commands

## Prerequisites

- Python 3.10 — `py -0` to confirm it's listed
- Node.js 18+ — `node -v`
- Docker Desktop — running before any `docker compose` command

---

## Backend

All commands run from `d:\projects\hackathon\shadowmap\backend\`

### First-time setup

```powershell
# Create virtual environment with Python 3.10
py -3.10 -m venv venv

# Activate
venv\Scripts\activate

# Upgrade pip, then install dependencies
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### Environment variables

```powershell
# Copy the example file and fill in your API key
copy ..\env.example .\.env
# Open .env and set ANTHROPIC_API_KEY
```

### Start infrastructure (PostgreSQL + Neo4j + Redis)

```powershell
# From the project root (shadowmap/)
docker compose up -d postgres neo4j redis

# Confirm all three are healthy
docker compose ps
```

### Run the backend server

```powershell
# With venv active, from the backend/ folder
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

API docs available at: `http://localhost:8000/docs`

### Run everything via Docker (alternative)

```powershell
# From shadowmap/ root — builds and starts all services including backend
docker compose up --build
```

### Load demo data

```powershell
# 1. Generate the CSV seed file (run once)
cd ..\seed
python generate.py

# 2. With the server running, hit the demo ingest endpoint
# Either from the /docs UI or:
curl -X POST http://localhost:8000/api/v1/ingest/demo

# 3. Run all risk agents after ingest completes
curl -X POST http://localhost:8000/api/v1/agents/run
```

### Useful checks

```powershell
# Test the server is up
curl http://localhost:8000/health

# Check ingest job status (replace JOB_ID)
curl http://localhost:8000/api/v1/ingest/jobs/JOB_ID

# View live API docs
start http://localhost:8000/docs

# Open Neo4j browser
start http://localhost:7474
```

### Stop / reset

```powershell
# Stop all containers
docker compose down

# Stop and wipe all data volumes (full reset)
docker compose down -v
```

---

## Frontend

All commands run from `d:\projects\hackathon\shadowmap\frontend\`

### First-time setup

```powershell
npm install
```

### Environment variables

```powershell
# Create local env file
copy .env.example .env.local
# Default values work for local dev — no changes needed
```

### Run dev server

```powershell
npm run dev
```

App available at: `http://localhost:3000`

### Build for production

```powershell
npm run build
npm start
```

### Lint

```powershell
npm run lint
```

---

## Full local startup sequence

```powershell
# Terminal 1 — infrastructure
cd d:\projects\hackathon\shadowmap
docker compose up -d postgres neo4j redis

# Terminal 2 — backend
cd d:\projects\hackathon\shadowmap\backend
venv\Scripts\activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 3 — frontend
cd d:\projects\hackathon\shadowmap\frontend
npm run dev

# Terminal 4 — seed (run once, then close)
cd d:\projects\hackathon\shadowmap\seed
python generate.py
```

Then open `http://localhost:3000`, click **Load Demo Data**, wait ~30 seconds for ingest and agent analysis to complete.
