import type { OrgGraph, Risk, PersonProfile, PersonSummary } from "./types";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}/api/v1${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text}`);
  }
  return res.json();
}

export const api = {
  graph: {
    getOrg: (minConfidence = 0.5): Promise<OrgGraph> =>
      apiFetch(`/graph/org?min_confidence=${minConfidence}`),

    getPerson: (id: string): Promise<PersonProfile> =>
      apiFetch(`/graph/person/${id}`),
  },

  risks: {
    list: (params?: {
      severity?: string;
      risk_type?: string;
      is_resolved?: boolean;
      limit?: number;
      offset?: number;
    }): Promise<{ total: number; risks: Risk[] }> => {
      const q = new URLSearchParams();
      if (params?.severity) q.set("severity", params.severity);
      if (params?.risk_type) q.set("risk_type", params.risk_type);
      if (params?.is_resolved !== undefined) q.set("is_resolved", String(params.is_resolved));
      if (params?.limit) q.set("limit", String(params.limit));
      if (params?.offset) q.set("offset", String(params.offset));
      return apiFetch(`/risks?${q.toString()}`);
    },

    resolve: (id: string, resolvedBy: string) =>
      apiFetch(`/risks/${id}/resolve`, {
        method: "PATCH",
        body: JSON.stringify({ resolved_by: resolvedBy }),
      }),
  },

  people: {
    list: (): Promise<{ people: PersonSummary[] }> => apiFetch("/people"),
    get: (id: string): Promise<PersonProfile> => apiFetch(`/people/${id}`),
  },

  ingest: {
    demo: (): Promise<{ job_id: string; status: string; message: string }> =>
      apiFetch("/ingest/demo", { method: "POST" }),

    uploadCsv: (file: File): Promise<{ job_id: string; status: string; message: string }> => {
      const form = new FormData();
      form.append("file", file);
      return fetch(`${BASE}/api/v1/ingest/csv`, { method: "POST", body: form }).then((r) => r.json());
    },

    getJob: (jobId: string): Promise<{ id: string; status: string; records_count: number; error_message?: string }> => 
      apiFetch(`/ingest/jobs/${jobId}`),
  },

  agents: {
    runAll: () => apiFetch("/agents/run", { method: "POST" }),
  },

  decisions: {
    uploadMeeting: (title: string, transcript: string): Promise<{ status: string; meeting_id: string; decisions_extracted: number; tasks_extracted: number }> =>
      apiFetch("/decisions/meetings/upload", {
        method: "POST",
        body: JSON.stringify({ title, transcript }),
      }),
    listDecisions: (): Promise<{ decisions: any[] }> => apiFetch("/decisions/decisions"),
    listTasks: (): Promise<{ tasks: any[] }> => apiFetch("/decisions/tasks"),
    updateTaskStatus: (taskId: string, status: string): Promise<{ status: string }> =>
      apiFetch(`/decisions/tasks/${taskId}/status?status=${status}`, { method: "PATCH" }),
  },
};
