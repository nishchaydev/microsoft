"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Risk } from "@/lib/types";

export default function RisksPage() {
  const [risks, setRisks] = useState<Risk[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.risks.list().then((res) => {
      setRisks(res.risks);
      setLoading(false);
    }).catch((err) => {
      console.error(err);
      setLoading(false);
    });
  }, []);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2 text-[var(--text)]">Risks</h1>
        <p className="text-[var(--text-muted)]">All identified knowledge risks across the organization.</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center p-12">
          <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : risks.length === 0 ? (
        <p className="text-[var(--text-muted)]">No risks found.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {risks.map((risk) => (
            <div key={risk.id} className="bg-[var(--surface-2)] border border-[var(--border)] rounded-xl p-5">
              <div className="flex items-start justify-between mb-3">
                <span className={`px-2 py-1 text-xs rounded font-medium ${
                  risk.severity === "critical" ? "bg-red-500/20 text-red-500" :
                  risk.severity === "high" ? "bg-orange-500/20 text-orange-500" :
                  risk.severity === "medium" ? "bg-yellow-500/20 text-yellow-500" :
                  "bg-blue-500/20 text-blue-500"
                }`}>
                  {risk.severity.toUpperCase()}
                </span>
                {risk.is_resolved && (
                  <span className="text-xs text-green-500 font-medium">RESOLVED</span>
                )}
              </div>
              <h3 className="text-lg font-semibold text-[var(--text)] mb-2">{risk.title}</h3>
              <p className="text-sm text-[var(--text-muted)] mb-4">{risk.description}</p>
              
              {risk.affected_area && (
                <div className="text-xs text-[var(--text-subtle)] mb-4">
                  <strong>Area:</strong> {risk.affected_area}
                </div>
              )}

              <div className="bg-[var(--bg)] p-3 rounded-lg border border-[var(--border)]">
                <div className="text-xs font-semibold text-[var(--text)] mb-1">Recommendation</div>
                <p className="text-xs text-[var(--text-muted)]">{risk.recommendation}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
