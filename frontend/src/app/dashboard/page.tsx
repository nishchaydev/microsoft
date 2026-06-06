"use client";

import { useState } from "react";
import { OrgRadar } from "@/components/OrgRadar";
import { RiskPanel } from "@/components/RiskPanel";
import { AlertPanel } from "@/components/AlertPanel";
import { MetricCards } from "@/components/MetricCards";
import { useOrgGraph } from "@/hooks/useOrgGraph";
import { useRisks } from "@/hooks/useRisks";
import { useAlerts } from "@/hooks/useAlerts";
import { api } from "@/lib/api";
import type { GraphNode } from "@/lib/types";
import { PersonDrawer } from "@/components/PersonDrawer";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function Dashboard() {
  const { data: graph, loading: graphLoading, refresh: refreshGraph } = useOrgGraph();
  const { risks, loading: risksLoading, resolve } = useRisks();
  const { alerts, dismiss } = useAlerts();
  const [selectedPerson, setSelectedPerson] = useState<GraphNode | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);

  const criticalCount = risks.filter((r) => r.severity === "critical" && !r.is_resolved).length;
  const highCount    = risks.filter((r) => r.severity === "high"     && !r.is_resolved).length;
  const criticalNodes = graph?.nodes.filter((n) => n.risk_level === "critical").length ?? 0;

  const handleLoadDemo = async () => {
    setDemoLoading(true);
    try {
      const { job_id } = await api.ingest.demo();

      // Poll until ingest + knowledge mapping finishes (can take 30-90s with Gemini)
      for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 3000));
        const job = await api.ingest.getJob(job_id);
        if (job.status === "completed" || job.status === "failed") break;
      }

      try {
        await api.agents.runAll();
      } catch (err) {
        console.error("Agents failed to run, but data is ingested", err);
        alert("Data loaded, but some agents failed to run. Check server logs.");
      }
      
      await refreshGraph();
    } catch (err) {
      console.error("Failed to load demo:", err);
      alert("Failed to load demo data. Check console for details.");
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <>
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        <header className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
          <div>
            <h1 className="text-xl font-semibold text-[var(--text)]">Org Radar</h1>
            <p className="text-sm text-[var(--text-muted)] mt-0.5">Knowledge risk intelligence — Acme Corp</p>
          </div>
          <div className="flex items-center gap-3">
            {alerts.length > 0 && (
              <span className="flex items-center gap-1.5 text-xs bg-red-500/20 text-red-500 dark:text-red-400 border border-red-500/30 px-3 py-1.5 rounded-full animate-pulse">
                <span className="w-1.5 h-1.5 bg-red-500 dark:bg-red-400 rounded-full" />
                {alerts.length} live alert{alerts.length > 1 ? "s" : ""}
              </span>
            )}
            <ThemeToggle />
            <button
              onClick={handleLoadDemo}
              disabled={demoLoading}
              className="text-sm bg-brand-600 hover:bg-brand-700 text-white px-4 py-1.5 rounded-lg disabled:opacity-50 transition"
            >
              {demoLoading ? "Loading demo…" : "Load Demo Data"}
            </button>
          </div>
        </header>

        {alerts.length > 0 && (
          <AlertPanel alerts={alerts} onDismiss={dismiss} />
        )}

        <MetricCards
          criticalRisks={criticalCount}
          highRisks={highCount}
          criticalPeople={criticalNodes}
          totalRisks={risks.filter((r) => !r.is_resolved).length}
        />

        <div className="flex flex-1 overflow-hidden">
          <div className="flex-1 relative overflow-hidden">
            {graphLoading ? (
              <div className="flex items-center justify-center h-full text-[var(--text-muted)]">
                <div className="text-center">
                  <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                  <p className="text-sm">Building knowledge graph…</p>
                </div>
              </div>
            ) : graph && graph.nodes.length > 0 ? (
              <OrgRadar
                graph={graph}
                onNodeClick={(node) => {
                  if (node.type === "person") setSelectedPerson(node);
                }}
              />
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="text-center max-w-sm">
                  <div className="text-4xl mb-4">🗺️</div>
                  <h2 className="text-lg font-medium text-[var(--text)] mb-2">No data yet</h2>
                  <p className="text-sm text-[var(--text-muted)] mb-4">
                    Load the demo data to see the organization&apos;s knowledge map instantly.
                  </p>
                  <button
                    onClick={handleLoadDemo}
                    disabled={demoLoading}
                    className="bg-brand-600 hover:bg-brand-700 text-white px-6 py-2 rounded-lg text-sm transition disabled:opacity-50"
                  >
                    {demoLoading ? "Loading…" : "Load Demo Data"}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="w-80 border-l border-[var(--border)] overflow-y-auto">
            <RiskPanel risks={risks} loading={risksLoading} onResolve={resolve} />
          </div>
        </div>
      </main>

      {selectedPerson && (
        <PersonDrawer
          personId={selectedPerson.id}
          onClose={() => setSelectedPerson(null)}
        />
      )}
    </>
  );
}
