CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS teams (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name        TEXT NOT NULL,
    slug        TEXT NOT NULL UNIQUE,
    description TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS people (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    team_id         UUID REFERENCES teams(id) ON DELETE SET NULL,
    name            TEXT NOT NULL,
    email           TEXT NOT NULL UNIQUE,
    github_username TEXT,
    slack_user_id   TEXT,
    role            TEXT,
    hire_date       DATE,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    departure_date  DATE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_people_team_id ON people(team_id);
CREATE INDEX IF NOT EXISTS idx_people_email ON people(email);
CREATE INDEX IF NOT EXISTS idx_people_active ON people(is_active);

CREATE TABLE IF NOT EXISTS projects (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    team_id     UUID REFERENCES teams(id) ON DELETE SET NULL,
    name        TEXT NOT NULL,
    repo_url    TEXT,
    status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived', 'deprecated')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activity_events (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    person_id       UUID NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    event_type      TEXT NOT NULL CHECK (event_type IN (
                        'commit', 'pr_review', 'pr_author',
                        'slack_message', 'slack_answer',
                        'issue_comment', 'issue_close'
                    )),
    source          TEXT NOT NULL CHECK (source IN ('github', 'slack', 'jira', 'csv')),
    payload         JSONB NOT NULL DEFAULT '{}',
    code_area       TEXT,
    technologies    TEXT[] DEFAULT '{}',
    concepts        TEXT[] DEFAULT '{}',
    occurred_at     TIMESTAMPTZ NOT NULL,
    ingested_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_person_id ON activity_events(person_id);
CREATE INDEX IF NOT EXISTS idx_activity_occurred_at ON activity_events(occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_code_area ON activity_events(code_area);
CREATE INDEX IF NOT EXISTS idx_activity_event_type ON activity_events(event_type);

CREATE TABLE IF NOT EXISTS knowledge_nodes (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    person_id       UUID NOT NULL REFERENCES people(id) ON DELETE CASCADE,
    concept         TEXT NOT NULL,
    category        TEXT NOT NULL CHECK (category IN (
                        'technology', 'codebase_area', 'system',
                        'domain', 'process', 'architecture'
                    )),
    confidence      FLOAT NOT NULL CHECK (confidence BETWEEN 0.0 AND 1.0),
    evidence_count  INT NOT NULL DEFAULT 1,
    is_unique_owner BOOLEAN NOT NULL DEFAULT FALSE,
    last_active_at  TIMESTAMPTZ NOT NULL,
    decaying        BOOLEAN NOT NULL DEFAULT FALSE,
    embedding       vector(1536),
    raw_evidence    JSONB DEFAULT '[]',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(person_id, concept)
);

CREATE INDEX IF NOT EXISTS idx_knowledge_person_id ON knowledge_nodes(person_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_concept ON knowledge_nodes(concept);
CREATE INDEX IF NOT EXISTS idx_knowledge_unique_owner ON knowledge_nodes(is_unique_owner) WHERE is_unique_owner = TRUE;
CREATE INDEX IF NOT EXISTS idx_knowledge_decaying ON knowledge_nodes(decaying) WHERE decaying = TRUE;

CREATE TABLE IF NOT EXISTS risk_events (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    risk_type               TEXT NOT NULL CHECK (risk_type IN (
                                'concentration', 'decay', 'duplicate_work',
                                'departure_risk', 'knowledge_gap'
                            )),
    severity                TEXT NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low')),
    title                   TEXT NOT NULL,
    description             TEXT NOT NULL,
    affected_person_ids     UUID[] DEFAULT '{}',
    affected_area           TEXT,
    bus_factor              INT,
    blast_radius_days       INT,
    estimated_cost_usd      INT,
    recommendation          TEXT NOT NULL,
    agent_name              TEXT NOT NULL,
    is_resolved             BOOLEAN NOT NULL DEFAULT FALSE,
    resolved_at             TIMESTAMPTZ,
    resolved_by             UUID REFERENCES people(id),
    agent_raw_output        JSONB,
    computed_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_risk_type ON risk_events(risk_type);
CREATE INDEX IF NOT EXISTS idx_risk_severity ON risk_events(severity);
CREATE INDEX IF NOT EXISTS idx_risk_computed_at ON risk_events(computed_at DESC);
CREATE INDEX IF NOT EXISTS idx_risk_unresolved ON risk_events(is_resolved) WHERE is_resolved = FALSE;

CREATE TABLE IF NOT EXISTS recommendations (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    risk_event_id   UUID NOT NULL REFERENCES risk_events(id) ON DELETE CASCADE,
    action_type     TEXT NOT NULL CHECK (action_type IN (
                        'knowledge_transfer', 'document_area',
                        'merge_teams', 'assign_backup', 'schedule_review'
                    )),
    priority        INT NOT NULL CHECK (priority BETWEEN 1 AND 5),
    title           TEXT NOT NULL,
    detail          TEXT NOT NULL,
    assignee_id     UUID REFERENCES people(id),
    due_date        DATE,
    is_completed    BOOLEAN NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ingest_jobs (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source          TEXT NOT NULL,
    status          TEXT NOT NULL DEFAULT 'pending' CHECK (status IN (
                        'pending', 'running', 'completed', 'failed'
                    )),
    records_count   INT DEFAULT 0,
    error_message   TEXT,
    started_at      TIMESTAMPTZ,
    completed_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS health_snapshots (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    team_id                 UUID REFERENCES teams(id) ON DELETE CASCADE,
    score                   FLOAT NOT NULL CHECK (score BETWEEN 0 AND 100),
    bus_factor_avg          FLOAT,
    critical_risk_count     INT DEFAULT 0,
    unique_owner_count      INT DEFAULT 0,
    decaying_area_count     INT DEFAULT 0,
    computed_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_health_team_id ON health_snapshots(team_id);
CREATE INDEX IF NOT EXISTS idx_health_computed_at ON health_snapshots(computed_at DESC);
