"use client";
import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
import type { OrgGraph } from "@/lib/types";

export function useOrgGraph(minConfidence = 0.5) {
  const [data, setData] = useState<OrgGraph | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const graph = await api.graph.getOrg(minConfidence);
      setData(graph);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load graph");
    } finally {
      setLoading(false);
    }
  }, [minConfidence]);

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000); // refresh every 30s
    return () => clearInterval(interval);
  }, [load]);

  return { data, loading, error, refresh: load };
}
