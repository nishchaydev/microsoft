# ShadowMap — Problem Statement

## What breaks silently

A senior engineer at a 60-person startup resigns on a Tuesday. By Thursday, the on-call engineer gets paged for a billing failure in a service nobody else has touched in eight months. The Slack message goes out: *"Does anyone know how the reconciliation job works?"*

Nobody does.

The code runs fine under normal conditions. There are no docs. The original author is gone. Recovery takes three weeks, two escalations to the former employee, and a rewrite of something that never needed to be rewritten.

This happens everywhere, constantly. It is not a rare edge case. It is the default outcome when organizations treat knowledge as something that exists in documentation rather than in people.

---

## The actual problem

Organizations track what work is done. They do not track who understands what — and more critically, who is the *only* person who understands something.

This creates three failure modes that compound over time:

**1. Knowledge concentration**
A small number of engineers carry a disproportionate share of institutional knowledge. When a system they own breaks, there is no backup. When they leave, the knowledge leaves with them. The organization has no visibility into this until the first incident after they're gone.

The reason this goes undetected: no tool looks at the actual work output — commits, code reviews, Slack answers — and maps it to individual expertise. Org charts describe titles, not knowledge.

**2. Silent duplication**
Two teams independently solve the same problem. They're not communicating about it because they don't know the other team is working on it. Neither team is wrong. The organization just has no shared view of active work across team boundaries.

This is usually discovered after both implementations are complete and someone notices them in the same codebase review.

**3. Decaying ownership**
Engineers leave. Projects get deprioritized. Code paths that were well-understood six months ago are now owned by nobody. The knowledge faded out gradually, invisibly. The system still runs — until it doesn't.

---

## What we built

ShadowMap ingests the actual work record of an engineering organization — git commits, PR reviews, Slack messages — and builds a living graph of who knows what.

It does not rely on self-reporting, surveys, or manually maintained wikis. It derives knowledge from observed behavior: who wrote this code, who reviews changes to it, who answers questions about it in Slack. That combination — author + reviewer + answerer — is a strong signal of genuine expertise.

From that graph, it runs three analyses continuously:

**Concentration risk**: Finds codebase areas where a single engineer holds over 60% of the knowledge weight with no active secondary owner. Flags the bus factor and estimates how long recovery would take if that person left tomorrow.

**Duplicate work detection**: Compares active work across teams using semantic similarity. When two teams are building the same thing from different directions, flags the overlap early enough to matter.

**Knowledge decay**: Tracks areas where the last active owner has left or disengaged. Surfaces orphaned code before it causes an incident rather than after.

Results are displayed on a live organizational graph — nodes are people and systems, edges are knowledge relationships. Red nodes are people who are the sole owners of active production code. Edges turn red on sole-ownership connections.

When a new risk is detected, it's pushed to the dashboard in real time via WebSocket and optionally to Slack.

---

## What it is not

ShadowMap does not tell engineers what to work on. It does not automate knowledge transfer. It does not replace documentation or onboarding.

It surfaces a specific set of risks that are currently invisible — the questions an organization doesn't know to ask before they become expensive.

---

## The data model

The core insight is that knowledge has three properties worth tracking:

- **Confidence** (0–1): how deep is the understanding, based on contribution type and volume
- **Recency**: knowledge decays — code authored two years ago that hasn't been touched since carries less weight than code authored last month
- **Exclusivity**: knowledge held by one person is categorically different from knowledge shared across three

Each knowledge relationship in the graph carries all three. The risk scores are derived from them.

---

## Stack

Backend: FastAPI, PostgreSQL (with pgvector for semantic similarity), Neo4j for the graph layer, Claude for activity analysis and risk narrative generation.

Frontend: Next.js, D3.js for the force-directed graph, Tailwind.

The Observer agent (local activity monitor) can feed raw signals directly into the ingestion pipeline, replacing the need for API integrations during early demos.
