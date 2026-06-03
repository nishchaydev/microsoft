"use client";

import { useEffect, useState } from "react";
import { X, AlertTriangle } from "lucide-react";
import { api } from "@/lib/api";
import type { PersonProfile, RiskSeverity } from "@/lib/types";

interface Props {
  personId: string;
  onClose: () => void;
}

const SEVERITY_BADGE: Record<RiskSeverity, string> = {
  critical: "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/20",
  high:     "text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-500/10 border-orange-200 dark:border-orange-500/20",
  medium:   "text-yellow-600 dark:text-yellow-500 bg-yellow-50 dark:bg-yellow-500/10 border-yellow-200 dark:border-yellow-500/20",
  low:      "text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-500/10 border-green-200 dark:border-green-500/20",
};

export function PersonDrawer({ personId, onClose }: Props) {
  const [profile, setProfile] = useState<PersonProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.graph.getPerson(personId).then(setProfile).finally(() => setLoading(false));
  }, [personId]);

  return (
    <div className="fixed inset-y-0 right-0 w-96 bg-[var(--surface)] border-l border-[var(--border)] flex flex-col z-50 shadow-2xl animate-fade-in">
      <div className="flex items-start justify-between p-5 border-b border-[var(--border)]">
        <div>
          {loading ? (
            <div className="w-32 h-4 bg-[var(--surface-2)] rounded animate-pulse" />
          ) : (
            <>
              <h2 className="text-base font-semibold text-[var(--text)]">{profile?.person.name}</h2>
              <p className="text-sm text-[var(--text-muted)] mt-0.5">
                {profile?.person.role} · {profile?.person.team}
              </p>
              {profile?.risk_level && (
                <span className={`inline-flex items-center gap-1 mt-2 text-xs px-2 py-0.5 rounded-full border ${SEVERITY_BADGE[profile.risk_level]}`}>
                  <AlertTriangle size={10} />
                  {profile.risk_level.toUpperCase()} RISK
                </span>
              )}
            </>
          )}
        </div>
        <button onClick={onClose} className="text-[var(--text-subtle)] hover:text-[var(--text-muted)] mt-1">
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {loading && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-[var(--surface-2)] rounded animate-pulse" />
            ))}
          </div>
        )}

        {!loading && profile && (
          <>
            {profile.bus_factor_responsibilities.filter((r) => r.is_sole_owner).length > 0 && (
              <section>
                <h3 className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider mb-3">
                  ⚠ Sole Owner Of
                </h3>
                <div className="space-y-2">
                  {profile.bus_factor_responsibilities
                    .filter((r) => r.is_sole_owner)
                    .map((r) => (
                      <div
                        key={r.area}
                        className="text-sm text-red-600 dark:text-red-300 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded px-3 py-2"
                      >
                        {r.area}
                      </div>
                    ))}
                </div>
              </section>
            )}

            <section>
              <h3 className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider mb-3">
                Knowledge Map
              </h3>
              <div className="space-y-2.5">
                {profile.knowledge_areas.slice(0, 10).map((area) => (
                  <div key={area.concept}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-[var(--text)] truncate flex-1 mr-2">{area.concept}</span>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {area.is_unique_owner && (
                          <span className="text-[10px] text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 px-1.5 py-0.5 rounded">
                            SOLE
                          </span>
                        )}
                        <span className="text-xs text-[var(--text-muted)] w-8 text-right">
                          {Math.round(area.confidence * 100)}%
                        </span>
                      </div>
                    </div>
                    <div className="h-1 bg-[var(--surface-2)] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          area.confidence > 0.8
                            ? "bg-brand-500"
                            : area.confidence > 0.6
                            ? "bg-blue-500"
                            : "bg-[var(--text-subtle)]"
                        }`}
                        style={{ width: `${area.confidence * 100}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-[var(--text-subtle)] mt-1">
                      Last active {area.last_active_days_ago}d ago · {area.evidence_count} evidence signals
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {profile.active_risks.length > 0 && (
              <section>
                <h3 className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider mb-3">
                  Active Risks
                </h3>
                <div className="space-y-2">
                  {profile.active_risks.map((r) => (
                    <div key={r.id} className={`rounded-lg border p-3 text-xs ${SEVERITY_BADGE[r.severity]}`}>
                      <p className="font-medium mb-1">{r.title}</p>
                      <p className="text-[var(--text-muted)] leading-relaxed">{r.recommendation}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      {!loading && profile && (
        <div className="p-4 border-t border-[var(--border)]">
          <button className="w-full bg-brand-600 hover:bg-brand-700 text-white text-sm py-2 rounded-lg transition">
            Initiate Knowledge Transfer Plan
          </button>
        </div>
      )}
    </div>
  );
}
