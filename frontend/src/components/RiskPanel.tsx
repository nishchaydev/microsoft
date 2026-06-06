"use client";

import type { Risk, RiskSeverity } from "@/lib/types";

const SEVERITY_CONFIG: Record<RiskSeverity, { label: string; bg: string; text: string; icon: string }> = {
  critical: { label: "Critical", bg: "bg-red-50    dark:bg-red-500/10    border-red-200    dark:border-red-500/20",    text: "text-red-600    dark:text-red-400",    icon: "🔴" },
  high:     { label: "High",     bg: "bg-orange-50 dark:bg-orange-500/10 border-orange-200 dark:border-orange-500/20", text: "text-orange-600 dark:text-orange-400", icon: "🟠" },
  medium:   { label: "Medium",   bg: "bg-yellow-50 dark:bg-yellow-500/10 border-yellow-200 dark:border-yellow-500/20", text: "text-yellow-600 dark:text-yellow-500", icon: "🟡" },
  low:      { label: "Low",      bg: "bg-green-50  dark:bg-green-500/10  border-green-200  dark:border-green-500/20",  text: "text-green-600  dark:text-green-400",  icon: "🟢" },
};

const RISK_TYPE_LABELS: Record<string, string> = {
  concentration:  "Knowledge Concentration",
  decay:          "Knowledge Decay",
  duplicate_work: "Duplicate Work",
  departure_risk: "Departure Risk",
  knowledge_gap:  "Knowledge Gap",
};

interface Props {
  risks: Risk[];
  loading: boolean;
  onResolve: (id: string) => void;
}

export function RiskPanel({ risks, loading, onResolve }: Props) {
  const sorted = [...risks].sort((a, b) => {
    const order = { critical: 0, high: 1, medium: 2, low: 3 };
    return order[a.severity] - order[b.severity];
  });

  return (
    <div className="flex flex-col h-full bg-[var(--surface)]">
      <div className="px-4 py-3 border-b border-[var(--border)]">
        <h2 className="text-sm font-semibold text-[var(--text)]">Knowledge Risks</h2>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">{risks.length} active · unresolved</p>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {loading && (
          <div className="flex justify-center py-8">
            <div className="w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {!loading && sorted.length === 0 && (
          <div className="text-center py-12 text-[var(--text-muted)] text-sm">
            No active risks detected
          </div>
        )}

        {sorted.map((risk) => {
          const cfg = SEVERITY_CONFIG[risk.severity];
          return (
            <div key={risk.id} className={`rounded-lg border p-3 transition-all animate-fade-in ${cfg.bg}`}>
              <div className="flex items-center gap-1.5 mb-1">
                <span className="text-xs">{cfg.icon}</span>
                <span className={`text-xs font-medium uppercase tracking-wide ${cfg.text}`}>
                  {cfg.label}
                </span>
                <span className="text-xs text-[var(--text-subtle)]">·</span>
                <span className="text-xs text-[var(--text-muted)] truncate">
                  {RISK_TYPE_LABELS[risk.risk_type] ?? risk.risk_type}
                </span>
              </div>

              <p className="text-sm text-[var(--text)] font-medium leading-snug mb-1">{risk.title}</p>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed mb-2 line-clamp-2">{risk.description}</p>

              {risk.blast_radius_days && (
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-xs text-[var(--text-muted)]">
                    <span className="text-[var(--text)] font-medium">{risk.blast_radius_days}d</span> blast radius
                  </span>
                  {risk.estimated_cost_usd && (
                    <span className="text-xs text-[var(--text-muted)]">
                      <span className="text-[var(--text)] font-medium">
                        ${risk.estimated_cost_usd.toLocaleString()}
                      </span> est. cost
                    </span>
                  )}
                </div>
              )}

              <p className="text-xs text-blue-600 dark:text-blue-400 leading-relaxed mb-3 border-l-2 border-blue-400/40 pl-2">
                {risk.recommendation}
              </p>

              {risk.intervention_payload && (
                <div className="mt-3 mb-3 p-3 bg-[var(--surface-sunken)] border border-[var(--border)] rounded-md">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs">🤖</span>
                    <span className="text-xs font-semibold text-brand-600 dark:text-brand-400">Agent Action Initiated</span>
                  </div>
                  {risk.intervention_payload.type === "auto_wiki" && (
                    <div>
                      <p className="text-xs font-medium text-[var(--text)] mb-1">Generated: {risk.intervention_payload.title}</p>
                      <p className="text-xs text-[var(--text-muted)] line-clamp-3 mb-2">{risk.intervention_payload.content}</p>
                      <button className="text-xs bg-brand-500 text-white px-2 py-1 rounded hover:bg-brand-600 transition">
                        Review & Publish Guide
                      </button>
                    </div>
                  )}
                  {risk.intervention_payload.type === "slack_sync" && (
                    <div>
                      <p className="text-xs font-medium text-[var(--text)] mb-1">Drafted to {risk.intervention_payload.channel_name}</p>
                      <p className="text-xs text-[var(--text-muted)] line-clamp-3 mb-2">{risk.intervention_payload.message}</p>
                      <button className="text-xs bg-[#4A154B] text-white px-2 py-1 rounded hover:bg-[#3b113b] transition">
                        Send via Slack
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button
                onClick={() => onResolve(risk.id)}
                className="text-xs text-[var(--text-subtle)] hover:text-[var(--text-muted)] transition"
              >
                Mark resolved →
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
