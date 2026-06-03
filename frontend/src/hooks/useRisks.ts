"use client";
import { useState, useEffect, useCallback } from "react";
import { api } from "@/lib/api";
import type { Risk } from "@/lib/types";

export function useRisks() {
  const [risks, setRisks] = useState<Risk[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const result = await api.risks.list({ limit: 50 });
      setRisks(result.risks);
      setTotal(result.total);
    } catch {
      // silently retry
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 20000);
    return () => clearInterval(interval);
  }, [load]);

  const resolve = async (id: string) => {
    await api.risks.resolve(id, "current-user");
    await load();
  };

  return { risks, total, loading, resolve, refresh: load };
}
