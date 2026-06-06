export type RiskSeverity = "critical" | "high" | "medium" | "low";
export type RiskType = "concentration" | "decay" | "duplicate_work" | "departure_risk" | "knowledge_gap";
export type NodeType = "person" | "codebase_area" | "technology" | "concept";

export interface GraphNode {
  id: string;
  type: NodeType;
  label: string;
  team?: string;
  risk_level?: RiskSeverity | null;
  sole_ownership_count?: number;
  knowledge_health?: number;
  metadata?: Record<string, unknown>;
  // D3 simulation fields
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  fx?: number | null;
  fy?: number | null;
}

export interface GraphEdge {
  source: string | GraphNode;
  target: string | GraphNode;
  type: string;
  weight: number;
  is_sole_owner: boolean;
}

export interface OrgGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  stats: {
    total_people: number;
    total_nodes: number;
    avg_bus_factor?: number;
    critical_singletons: number;
  };
}

export interface Risk {
  id: string;
  risk_type: RiskType;
  severity: RiskSeverity;
  title: string;
  description: string;
  affected_area?: string;
  bus_factor?: number;
  blast_radius_days?: number;
  estimated_cost_usd?: number;
  recommendation: string;
  is_resolved: boolean;
  computed_at: string;
  intervention_payload?: any;
}

export interface KnowledgeArea {
  concept: string;
  category: string;
  confidence: number;
  is_unique_owner: boolean;
  last_active_days_ago: number;
  evidence_count: number;
}

export interface PersonProfile {
  person: {
    id: string;
    name: string;
    email: string;
    role?: string;
    team?: string;
    is_active: boolean;
  };
  knowledge_areas: KnowledgeArea[];
  bus_factor_responsibilities: { area: string; is_sole_owner: boolean }[];
  risk_level: RiskSeverity | null;
  active_risks: { id: string; severity: RiskSeverity; title: string; recommendation: string }[];
}

export interface PersonSummary {
  id: string;
  name: string;
  email: string;
  role?: string;
  team_id?: string;
  is_active: boolean;
  sole_ownership_count: number;
}

export interface AlertEvent {
  event: "risk_detected" | "risk_resolved";
  data: {
    risk_id: string;
    severity: RiskSeverity;
    title: string;
    message: string;
  };
}
