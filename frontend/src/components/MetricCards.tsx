"use client";

interface Props {
  criticalRisks: number;
  highRisks: number;
  criticalPeople: number;
  totalRisks: number;
}

export function MetricCards({ criticalRisks, highRisks, criticalPeople, totalRisks }: Props) {
  return (
    <div className="grid grid-cols-4 gap-px border-b border-[var(--border)] bg-[var(--border)]">
      <MetricCard
        label="Critical Risks"
        value={criticalRisks}
        valueColor={criticalRisks > 0 ? "text-red-500 dark:text-red-400" : "text-[var(--text-muted)]"}
        bg={criticalRisks > 0 ? "bg-red-50 dark:bg-red-500/5" : "bg-[var(--surface)]"}
      />
      <MetricCard
        label="High Risks"
        value={highRisks}
        valueColor={highRisks > 0 ? "text-orange-500 dark:text-orange-400" : "text-[var(--text-muted)]"}
        bg="bg-[var(--surface)]"
      />
      <MetricCard
        label="At-Risk People"
        value={criticalPeople}
        valueColor={criticalPeople > 0 ? "text-red-500 dark:text-red-400" : "text-[var(--text-muted)]"}
        bg="bg-[var(--surface)]"
        sublabel="sole owners of critical areas"
      />
      <MetricCard
        label="Total Active Risks"
        value={totalRisks}
        valueColor="text-[var(--text)]"
        bg="bg-[var(--surface)]"
      />
    </div>
  );
}

function MetricCard({
  label,
  value,
  valueColor,
  bg,
  sublabel,
}: {
  label: string;
  value: number;
  valueColor: string;
  bg: string;
  sublabel?: string;
}) {
  return (
    <div className={`${bg} px-5 py-3`}>
      <p className="text-xs text-[var(--text-muted)] mb-1">{label}</p>
      <p className={`text-2xl font-bold ${valueColor}`}>{value}</p>
      {sublabel && <p className="text-[10px] text-[var(--text-subtle)] mt-0.5">{sublabel}</p>}
    </div>
  );
}
