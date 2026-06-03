"use client";
import { useState, useEffect } from "react";
import { wsClient } from "@/lib/websocket";
import type { AlertEvent } from "@/lib/types";

export function useAlerts() {
  const [alerts, setAlerts] = useState<AlertEvent[]>([]);

  useEffect(() => {
    wsClient.connect();
    const unsub = wsClient.onAlert((alert) => {
      setAlerts((prev) => [alert, ...prev].slice(0, 20));
    });
    return () => {
      unsub();
      wsClient.disconnect();
    };
  }, []);

  const dismiss = (index: number) => {
    setAlerts((prev) => prev.filter((_, i) => i !== index));
  };

  return { alerts, dismiss };
}
