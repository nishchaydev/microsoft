"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { AlertTriangle, CheckCircle, ShieldAlert, BarChart3, TrendingUp, Search } from "lucide-react";

export default function AnalyticsPage() {
  const [risks, setRisks] = useState<any[]>([]);
  const [decisions, setDecisions] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadAll() {
      try {
        const rRes = await api.risks.list();
        const dRes = await api.decisions.listDecisions();
        const tRes = await api.decisions.listTasks();
        
        setRisks(rRes.risks || []);
        setDecisions(dRes.decisions || []);
        setTasks(tRes.tasks || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    loadAll();
  }, []);

  const unresolvedRisks = risks.filter(r => !r.is_resolved);
  const tasksByDecision = tasks.reduce((acc: any, t: any) => {
    if (t.decision_id) {
      acc[t.decision_id] = (acc[t.decision_id] || 0) + 1;
    }
    return acc;
  }, {});

  const decisionsWithoutTasks = decisions.filter(d => !tasksByDecision[d.id]);
  // Assuming 'todo' or 'in_progress' is unresolved.
  const openTasks = tasks.filter(t => t.status !== "done");

  const auditorAlerts = [
    ...unresolvedRisks.map(r => ({
      type: "Risk",
      title: "Unresolved Knowledge Risk",
      message: `${r.person_name} poses a high concentration risk for '${r.knowledge_node}'.`,
      severity: "high"
    })),
    ...decisionsWithoutTasks.map(d => ({
      type: "Decision",
      title: "Execution Gap Detected",
      message: `The decision '${d.title}' has no action items assigned to it.`,
      severity: "medium"
    })),
    ...openTasks.map(t => ({
      type: "Task",
      title: "Pending Action Item",
      message: `Task '${t.title}' assigned to ${t.assignee} is still open.`,
      severity: "low"
    }))
  ];

  if (loading) {
    return <div className="p-8 text-[var(--text)]">Auditing Workspace...</div>;
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-12">
      <div>
        <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
          <BarChart3 className="text-indigo-400 w-8 h-8" /> 
          Enterprise Analytics & AI Project Auditor
        </h1>
        <p className="text-[var(--text-muted)]">Holistic view of workspace security, knowledge continuity, and execution.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gradient-to-br from-red-500/10 to-red-600/5 border border-red-500/20 rounded-2xl p-6">
          <h3 className="text-red-400 font-semibold mb-2 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5" /> Knowledge Risks
          </h3>
          <p className="text-4xl font-bold text-[var(--text)]">{unresolvedRisks.length}</p>
          <p className="text-sm text-red-400/80 mt-2">Unresolved concentration risks</p>
        </div>

        <div className="bg-gradient-to-br from-indigo-500/10 to-indigo-600/5 border border-indigo-500/20 rounded-2xl p-6">
          <h3 className="text-indigo-400 font-semibold mb-2 flex items-center gap-2">
            <TrendingUp className="w-5 h-5" /> Decisions Tracked
          </h3>
          <p className="text-4xl font-bold text-[var(--text)]">{decisions.length}</p>
          <p className="text-sm text-indigo-400/80 mt-2">Total decisions recorded</p>
        </div>

        <div className="bg-gradient-to-br from-emerald-500/10 to-emerald-600/5 border border-emerald-500/20 rounded-2xl p-6">
          <h3 className="text-emerald-400 font-semibold mb-2 flex items-center gap-2">
            <CheckCircle className="w-5 h-5" /> Execution Tracking
          </h3>
          <p className="text-4xl font-bold text-[var(--text)]">{tasks.length}</p>
          <p className="text-sm text-emerald-400/80 mt-2">Action items generated</p>
        </div>
      </div>

      <div className="space-y-6">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <Search className="w-6 h-6 text-amber-400" />
          AI Project Auditor Alerts
        </h2>
        {auditorAlerts.length === 0 ? (
          <p className="text-[var(--text-muted)]">No operational risks detected. Everything is healthy!</p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {auditorAlerts.map((alert, i) => (
              <div 
                key={i} 
                className={`p-5 rounded-xl border ${
                  alert.severity === 'high' ? 'bg-red-500/5 border-red-500/20' : 
                  alert.severity === 'medium' ? 'bg-amber-500/5 border-amber-500/20' : 
                  'bg-white/5 border-white/10'
                }`}
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className={`w-5 h-5 shrink-0 mt-0.5 ${
                    alert.severity === 'high' ? 'text-red-400' : 
                    alert.severity === 'medium' ? 'text-amber-400' : 
                    'text-[var(--text-subtle)]'
                  }`} />
                  <div>
                    <h4 className="font-semibold text-[var(--text)]">{alert.title}</h4>
                    <p className="text-[var(--text-muted)] text-sm mt-1">{alert.message}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
