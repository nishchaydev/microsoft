#!/usr/bin/env bash
set -e

echo "==> ShadowMap initialization"

# Copy env
if [ ! -f .env ]; then
  cp .env.example .env
  echo "  Created .env — fill in ANTHROPIC_API_KEY before running"
fi

# Start infrastructure
docker compose up -d postgres neo4j redis
echo "  Waiting for services..."
sleep 15

# Apply Neo4j schema
docker compose exec -T neo4j cypher-shell \
  -u neo4j -p "${NEO4J_PASSWORD:-shadowmap123}" \
  --file /var/lib/neo4j/import/neo4j_schema.cypher 2>/dev/null || true

# Start backend and frontend
docker compose up -d backend frontend

echo ""
echo "  ShadowMap is running:"
echo "  Frontend → http://localhost:3000"
echo "  Backend  → http://localhost:8000/docs"
echo "  Neo4j    → http://localhost:7474"
echo ""
echo "  Load demo data:"
echo "  cd seed && python generate.py"
