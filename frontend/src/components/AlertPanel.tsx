"use client";

import { X } from "lucide-react";
import type { AlertEvent } from "@/lib/types";

interface Props {
  alerts: AlertEvent[];
  onDismiss: (index: number) => void;
}

export function AlertPanel({ alerts, onDismiss }: Props) {
  return (
    <div className="border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2 space-y-1 max-h-28 overflow-y-auto">
      {alerts.slice(0, 3).map((alert, i) => (
        <div key={i} className="flex items-center gap-3 text-sm animate-fade-in">
          <span
            className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
              alert.data.severity === "critical"
                ? "bg-red-500"
                : alert.data.severity === "high"
                ? "bg-orange-500"
                : "bg-yellow-500"
            }`}
          />
          <span className="text-[var(--text-muted)] flex-1 truncate">
            <span className="text-[var(--text)] font-medium">{alert.data.title}</span>
            {" — "}
            {alert.data.message}
          </span>
          <button
            onClick={() => onDismiss(i)}
            className="text-[var(--text-subtle)] hover:text-[var(--text-muted)] flex-shrink-0"
          >
            <X size={12} />
          </button>
        </div>
      ))}
    </div>
  );
}
