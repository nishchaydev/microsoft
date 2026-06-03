import csv
import random
from datetime import datetime, timedelta
from pathlib import Path


PEOPLE = [
    {"name": "Sarah Chen",    "email": "sarah.chen@acme.com",    "team": "Platform",    "role": "Senior Engineer"},
    {"name": "James Okafor",  "email": "james.okafor@acme.com",  "team": "Platform",    "role": "Engineer"},
    {"name": "Priya Sharma",  "email": "priya.sharma@acme.com",  "team": "Platform",    "role": "Engineer"},
    {"name": "Marcus Rivera", "email": "marcus.rivera@acme.com", "team": "Backend",     "role": "Tech Lead"},
    {"name": "Aisha Johnson", "email": "aisha.johnson@acme.com", "team": "Backend",     "role": "Engineer"},
    {"name": "Tom Walsh",     "email": "tom.walsh@acme.com",     "team": "Backend",     "role": "Engineer"},
    {"name": "Li Wei",        "email": "li.wei@acme.com",        "team": "API Gateway", "role": "Tech Lead"},
    {"name": "Sofia Morales", "email": "sofia.morales@acme.com", "team": "API Gateway", "role": "Engineer"},
    {"name": "Raj Patel",     "email": "raj.patel@acme.com",     "team": "Data",        "role": "Senior Engineer"},
    {"name": "Elena Kowalski","email": "elena.kowalski@acme.com","team": "Data",        "role": "Engineer"},
    {"name": "Mike Torres",   "email": "mike.torres@acme.com",   "team": "Platform",    "role": "Staff Engineer"},
    {"name": "Dana Park",     "email": "dana.park@acme.com",     "team": "Backend",     "role": "Senior Engineer"},
]

SARAH_AREAS = [
    ("payment-service/src/gateway/",  "codebase_area", ["stripe", "payment-gateway", "pci-compliance"]),
    ("auth/legacy-session/",          "codebase_area", ["jwt", "session-management", "redis"]),
    ("billing/reconciliation/",       "codebase_area", ["billing", "reconciliation", "stripe-webhooks"]),
    ("data-pipeline/kafka/",          "codebase_area", ["kafka", "event-streaming", "python"]),
]

MIKE_AREAS = [
    ("legacy-billing/src/reconciliation/", "codebase_area", ["legacy-billing", "cron", "sql"]),
    ("infra/terraform/",                   "codebase_area", ["terraform", "aws", "infrastructure-as-code"]),
]


def days_ago(n: int) -> datetime:
    return datetime.utcnow() - timedelta(days=n)


def make_commit(person, code_area, technologies, message, days_back, weight=1):
    rows = []
    for _ in range(weight):
        d = days_back + random.randint(-2, 2)
        rows.append({
            "person_email": person["email"],
            "person_name":  person["name"],
            "team":         person["team"],
            "event_type":   "commit",
            "code_area":    code_area,
            "technologies": ",".join(technologies),
            "description":  message,
            "title":        "",
            "occurred_at":  days_ago(max(1, d)).isoformat(),
        })
    return rows


def make_review(person, code_area, technologies, message, days_back):
    return [{
        "person_email": person["email"],
        "person_name":  person["name"],
        "team":         person["team"],
        "event_type":   "pr_review",
        "code_area":    code_area,
        "technologies": ",".join(technologies),
        "description":  "",
        "title":        message,
        "occurred_at":  days_ago(max(1, days_back)).isoformat(),
    }]


def make_slack(person, channel, message, days_back):
    return [{
        "person_email": person["email"],
        "person_name":  person["name"],
        "team":         person["team"],
        "event_type":   "slack_answer",
        "code_area":    "",
        "technologies": "",
        "description":  message,
        "title":        "",
        "occurred_at":  days_ago(max(1, days_back)).isoformat(),
    }]


by_email = {p["email"]: p for p in PEOPLE}
sarah  = by_email["sarah.chen@acme.com"]
james  = by_email["james.okafor@acme.com"]
priya  = by_email["priya.sharma@acme.com"]
marcus = by_email["marcus.rivera@acme.com"]
aisha  = by_email["aisha.johnson@acme.com"]
tom    = by_email["tom.walsh@acme.com"]
li     = by_email["li.wei@acme.com"]
sofia  = by_email["sofia.morales@acme.com"]
raj    = by_email["raj.patel@acme.com"]
mike   = by_email["mike.torres@acme.com"]

rows = []

# Sarah has 90 days of dense history across all four areas she owns
for area, _, techs in SARAH_AREAS:
    for i in range(0, 90, 3):
        rows.extend(make_commit(sarah, area, techs, f"[{area.split('/')[0]}] Update {techs[0]} integration", i, weight=2))
    for i in range(5, 90, 7):
        rows.extend(make_review(sarah, area, techs, f"Review: update {techs[0]} handling", i))

for i in range(0, 60, 5):
    rows.extend(make_slack(sarah, "#platform-eng", "Yes, that's the stripe webhook retry logic — let me show you", i))
    rows.extend(make_slack(sarah, "#backend-help", "The legacy session code is in auth/legacy-session/ — I'll walk you through it", i + 2))

# Activity drops off in the last two weeks
for area, _, techs in SARAH_AREAS[:2]:
    rows.extend(make_commit(sarah, area, techs, "minor fix", 8))
    rows.extend(make_commit(sarah, area, techs, "cleanup", 14))

# James and Priya work in unrelated areas — confirming Sarah's sole ownership
for i in range(0, 60, 4):
    rows.extend(make_commit(james, "platform/shared-utils/",  ["python", "utilities"],  "Add utility helpers",   i))
    rows.extend(make_commit(priya, "platform/monitoring/",    ["prometheus", "grafana"], "Update dashboards",     i))

# Mike Torres left 180 days ago. His areas have had no activity since.
for i in range(180, 365, 5):
    for area, _, techs in MIKE_AREAS:
        rows.extend(make_commit(mike, area, techs, f"Maintenance update to {area.split('/')[0]}", i, weight=3))

# Backend and API Gateway are independently building rate limiters
for i in range(0, 21, 2):
    rows.extend(make_commit(marcus, "backend/src/rate-limiter/", ["redis", "node", "express"], "Implement token bucket rate limiter", i, weight=2))
    rows.extend(make_commit(aisha,  "backend/src/throttle/",     ["node", "middleware"],       "Add request throttling middleware",   i))
    if i % 4 == 0:
        rows.extend(make_slack(marcus, "#backend-eng", "Making good progress on the rate limiter — should be done by Friday", i))

for i in range(0, 18, 2):
    rows.extend(make_commit(li,    "api-gateway/src/rate-limiter/", ["go", "nginx", "rate-limiting"], "Implement request rate limiting at gateway level", i, weight=2))
    rows.extend(make_commit(sofia, "api-gateway/src/throttle/",     ["nginx", "lua", "throttling"],   "Add throttle logic to gateway",                   i))
    if i % 4 == 0:
        rows.extend(make_slack(li, "#api-gateway", "Rate limiter is 60% done — should integrate cleanly with nginx", i))

for i in range(0, 30, 3):
    rows.extend(make_commit(tom, "backend/src/rate-limiter/", ["redis", "node"], "Review rate limiter implementation", i))
rows.extend(make_slack(tom, "#backend-eng", "Hey does anyone know what the API gateway team is working on this sprint?", 5))

for i in range(0, 90, 4):
    rows.extend(make_commit(raj, "data-pipeline/ingestion/",  ["python", "kafka", "spark"],   "Update ingestion pipeline", i))
    rows.extend(make_commit(raj, "data-pipeline/transforms/", ["python", "pandas", "airflow"], "Add data transforms",      i + 1))

output_path = Path(__file__).parent / "demo_activity.csv"
fieldnames = ["person_email", "person_name", "team", "event_type", "code_area",
              "technologies", "description", "title", "occurred_at"]

with open(output_path, "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=fieldnames)
    writer.writeheader()
    writer.writerows(rows)

print(f"{len(rows)} events written to {output_path}")
