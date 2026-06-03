import type { AlertEvent } from "./types";

type AlertHandler = (event: AlertEvent) => void;

class WSClient {
  private ws: WebSocket | null = null;
  private handlers: AlertHandler[] = [];
  private reconnectDelay = 2000;
  private shouldReconnect = true;

  connect() {
    const url = `${process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000"}/ws/alerts`;
    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      this.reconnectDelay = 2000;
      this.startPing();
    };

    this.ws.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.type === "pong") return;
        this.handlers.forEach((h) => h(data as AlertEvent));
      } catch {}
    };

    this.ws.onclose = () => {
      if (this.shouldReconnect) {
        setTimeout(() => this.connect(), this.reconnectDelay);
        this.reconnectDelay = Math.min(this.reconnectDelay * 1.5, 30000);
      }
    };

    this.ws.onerror = () => this.ws?.close();
  }

  private pingInterval: ReturnType<typeof setInterval> | null = null;
  private startPing() {
    this.pingInterval = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: "ping" }));
      }
    }, 25000);
  }

  onAlert(handler: AlertHandler) {
    this.handlers.push(handler);
    return () => {
      this.handlers = this.handlers.filter((h) => h !== handler);
    };
  }

  disconnect() {
    this.shouldReconnect = false;
    if (this.pingInterval) clearInterval(this.pingInterval);
    this.ws?.close();
  }
}

export const wsClient = new WSClient();
