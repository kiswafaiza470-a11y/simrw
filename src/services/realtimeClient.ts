import { PublicStats, RealtimeConnectionStatus } from '../types';
import { getAuthToken } from './apiService';

export type RealtimeServerEvent =
  | {
      type: 'connected';
      clientId: string;
      transport?: 'ws' | 'sse';
      authenticated: boolean;
      userId: string | null;
      role?: string | null;
      serverTime: string;
      stats?: PublicStats;
    }
  | { type: 'auth:ack'; authenticated: boolean; userId: string | null; role: string | null; serverTime: string }
  | { type: 'pong'; serverTime: string }
  | { type: 'stats:updated'; data: PublicStats; serverTime: string }
  | {
      type: 'db:change';
      table: string;
      action: 'INSERT' | 'UPDATE' | 'DELETE' | 'BATCH_DELETE';
      record?: any;
      id?: string;
      ids?: string[];
      actorId?: string | null;
      serverTime: string;
    }
  | { type: 'notification:new'; data: any; serverTime: string }
  | { type: 'notification:read'; id: string; serverTime: string }
  | { type: 'notification:read_all'; serverTime: string }
  | { type: 'laporan_config:updated'; data: any; serverTime: string }
  | { type: 'activity:new'; data: any; serverTime: string }
  | { type: 'system_settings:updated'; data: any; serverTime: string }
  | { type: 'users:changed'; action: 'INSERT' | 'UPDATE' | 'DELETE'; user?: any; id?: string; serverTime: string }
  | { type: 'session:revoked'; reason: string; serverTime: string };

type EventListener = (event: RealtimeServerEvent) => void;
type StatusListener = (status: RealtimeConnectionStatus, meta: { reconnected: boolean }) => void;

class RealtimeClient {
  private ws: WebSocket | null = null;
  private sse: EventSource | null = null;
  private status: RealtimeConnectionStatus = 'disconnected';
  private eventListeners = new Set<EventListener>();
  private statusListeners = new Set<StatusListener>();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private connectTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectAttempts = 0;
  private preferSse = false;
  private hasConnectedOnce = false;
  private lastPongAt = 0;
  private intentionalClose = false;
  private desiredToken: string | null = null;
  private connectedToken: string | null = null;
  private activeTransport: 'ws' | 'sse' | null = null;

  getStatus(): RealtimeConnectionStatus {
    return this.status;
  }

  private setStatus(next: RealtimeConnectionStatus, reconnected = false) {
    if (this.status === next && !reconnected) return;
    this.status = next;
    console.info(`[SIM-RW Realtime] Status koneksi: ${next}${reconnected ? ' (reconnected)' : ''}`);
    for (const listener of this.statusListeners) {
      try {
        listener(next, { reconnected });
      } catch (err) {
        console.warn('[SIM-RW Realtime] Error pada status listener:', err instanceof Error ? err.message : String(err));
      }
    }
  }

  subscribeEvents(listener: EventListener): () => void {
    this.eventListeners.add(listener);
    console.info(`[SIM-RW Realtime] Subscription event dibuat (total listener: ${this.eventListeners.size})`);
    return () => {
      this.eventListeners.delete(listener);
      console.info(`[SIM-RW Realtime] Subscription event dilepas (sisa listener: ${this.eventListeners.size})`);
    };
  }

  subscribeStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.status, { reconnected: false });
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private dispatchServerEvent(parsed: RealtimeServerEvent) {
    if (parsed?.type === 'pong') return;

    if (parsed.type === 'db:change') {
      console.info(
        `[SIM-RW Realtime] Event ${parsed.action} diterima untuk tabel "${parsed.table}"`,
        parsed.record || parsed.id || parsed.ids || ''
      );
    } else if (parsed.type === 'notification:new') {
      console.info('[SIM-RW Realtime] Notifikasi baru diterima:', parsed.data?.judul, parsed.data);
    } else if (parsed.type === 'stats:updated') {
      console.info('[SIM-RW Realtime] Statistik wilayah diperbarui live:', parsed.data);
    } else if (parsed.type === 'users:changed') {
      console.info(`[SIM-RW Realtime] Perubahan akun pengguna (${parsed.action}) diterima`);
    } else if (parsed.type === 'laporan_config:updated') {
      console.info('[SIM-RW Realtime] Konfigurasi laporan diperbarui live');
    } else if (parsed.type === 'activity:new') {
      console.info('[SIM-RW Realtime] Log aktivitas baru diterima:', parsed.data?.module, parsed.data?.action);
    } else if (parsed.type === 'system_settings:updated') {
      console.info('[SIM-RW Realtime] Pengaturan sistem diperbarui live');
    } else if (parsed.type === 'connected') {
      console.info(
        `[SIM-RW Realtime] Terhubung via ${(parsed.transport || this.activeTransport || 'ws').toUpperCase()} (clientId=${parsed.clientId}, authenticated=${parsed.authenticated}, userId=${parsed.userId || 'anon'})`
      );
    } else if (parsed.type === 'auth:ack') {
      console.info(
        `[SIM-RW Realtime] Autentikasi realtime disinkronkan (authenticated=${parsed.authenticated}, userId=${parsed.userId || 'anon'}, role=${parsed.role || 'none'})`
      );
    } else if (parsed.type === 'session:revoked') {
      console.warn('[SIM-RW Realtime] Sesi dicabut oleh server:', parsed.reason);
    }

    for (const listener of this.eventListeners) {
      try {
        listener(parsed);
      } catch (e) {
        console.warn('[SIM-RW Realtime] Error memproses event listener:', e instanceof Error ? e.message : String(e));
      }
    }
  }

  connect() {
    if (typeof window === 'undefined') return;
    if (
      (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) ||
      (this.sse && (this.sse.readyState === EventSource.OPEN || this.sse.readyState === EventSource.CONNECTING))
    ) {
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      console.warn('[SIM-RW Realtime] Perangkat offline, menunda koneksi realtime.');
      this.setStatus('disconnected');
      return;
    }

    this.intentionalClose = false;
    this.clearReconnectTimer();
    this.setStatus('connecting');

    const currentStorageToken = getAuthToken();
    if (this.desiredToken === null && currentStorageToken) {
      this.desiredToken = currentStorageToken;
    }

    const token = this.desiredToken ?? currentStorageToken ?? '';

    if (this.preferSse && typeof EventSource !== 'undefined') {
      this.connectSse(token);
      return;
    }

    this.connectWebSocket(token);
  }

  private clearConnectTimeout() {
    if (this.connectTimeoutTimer) {
      clearTimeout(this.connectTimeoutTimer);
      this.connectTimeoutTimer = null;
    }
  }

  private connectWebSocket(token: string) {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    const url = `${protocol}//${window.location.host}/ws${qs}`;
    let openedThisSocket = false;

    try {
      this.activeTransport = 'ws';
      const socket = new WebSocket(url);
      this.ws = socket;
      this.connectedToken = token || null;

      this.clearConnectTimeout();
      this.connectTimeoutTimer = setTimeout(() => {
        if (this.ws === socket && socket.readyState === WebSocket.CONNECTING) {
          console.info('[SIM-RW Realtime] Handshake WebSocket timeout; beralih ke fallback SSE...');
          this.preferSse = true;
          try {
            socket.close();
          } catch {}
        }
      }, 3500);

      socket.onopen = () => {
        if (this.ws !== socket) return;
        this.clearConnectTimeout();
        openedThisSocket = true;
        this.preferSse = false;
        const isReconnect = this.hasConnectedOnce;
        this.hasConnectedOnce = true;
        this.reconnectAttempts = 0;
        this.lastPongAt = Date.now();
        this.setStatus('connected', isReconnect);
        this.startHeartbeat();

        // Resolve auth token race if login/logout occurred while socket was still CONNECTING
        const latestToken = this.desiredToken ?? getAuthToken() ?? null;
        if (latestToken !== this.connectedToken) {
          this.connectedToken = latestToken;
          try {
            socket.send(JSON.stringify({ type: 'auth', token: latestToken || '' }));
          } catch (err) {
            console.warn('[SIM-RW Realtime] Gagal mengirim token tertunda saat onopen:', err instanceof Error ? err.message : String(err));
          }
        }
      };

      socket.onmessage = (msgEvent) => {
        this.lastPongAt = Date.now();
        try {
          const parsed = JSON.parse(msgEvent.data) as RealtimeServerEvent;
          this.dispatchServerEvent(parsed);
        } catch (err) {
          console.warn('[SIM-RW Realtime] Payload WebSocket tidak valid:', err instanceof Error ? err.message : String(err));
        }
      };

      socket.onerror = () => {
        // Browser emits a generic Event {"isTrusted":true} when WS upgrade is blocked or fails;
        // onclose handles immediate failover to SSE cleanly without triggering unhandled error logs.
        this.clearConnectTimeout();
      };

      socket.onclose = (closeEvent) => {
        this.clearConnectTimeout();
        if (this.ws === socket) {
          this.ws = null;
        }
        this.stopHeartbeat();

        if (!openedThisSocket && !this.intentionalClose && typeof EventSource !== 'undefined') {
          this.preferSse = true;
          console.info(
            `[SIM-RW Realtime] WebSocket tidak tersedia (code=${closeEvent.code}), beralih otomatis ke SSE (/api/realtime/stream)`
          );
        }

        this.setStatus('disconnected');

        if (!this.intentionalClose) {
          this.scheduleReconnect();
        }
      };
    } catch (err) {
      this.clearConnectTimeout();
      console.info(
        '[SIM-RW Realtime] Inisialisasi WebSocket dilewati, beralih ke SSE:',
        err instanceof Error ? err.message : String(err)
      );
      if (typeof EventSource !== 'undefined') {
        this.preferSse = true;
      }
      this.setStatus('disconnected');
      this.scheduleReconnect();
    }
  }

  private connectSse(token: string) {
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    const url = `/api/realtime/stream${qs}`;

    try {
      this.activeTransport = 'sse';
      console.info('[SIM-RW Realtime] Menghubungkan stream Server-Sent Events (SSE)...');
      const es = new EventSource(url);
      this.sse = es;
      this.connectedToken = token || null;

      es.onopen = () => {
        if (this.sse !== es) return;
        const isReconnect = this.hasConnectedOnce;
        this.hasConnectedOnce = true;
        this.reconnectAttempts = 0;
        this.setStatus('connected', isReconnect);
      };

      es.onmessage = (msgEvent) => {
        try {
          const parsed = JSON.parse(msgEvent.data) as RealtimeServerEvent;
          this.dispatchServerEvent(parsed);
        } catch (err) {
          console.warn('[SIM-RW Realtime] Payload SSE tidak valid:', err instanceof Error ? err.message : String(err));
        }
      };

      es.onerror = () => {
        if (this.sse === es) {
          es.close();
          this.sse = null;
        }
        if (!this.intentionalClose) {
          console.info('[SIM-RW Realtime] Koneksi SSE terputus sementara, menjadwalkan reconnect...');
        }
        this.setStatus('disconnected');
        if (!this.intentionalClose) {
          this.scheduleReconnect();
        }
      };
    } catch (err) {
      console.warn('[SIM-RW Realtime] Gagal membuka stream SSE:', err instanceof Error ? err.message : String(err));
      this.setStatus('disconnected');
      this.scheduleReconnect();
    }
  }

  updateAuthToken(token: string | null) {
    const normalized = token || null;
    this.desiredToken = normalized;

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      if (normalized !== this.connectedToken) {
        this.connectedToken = normalized;
        try {
          this.ws.send(JSON.stringify({ type: 'auth', token: normalized || '' }));
        } catch (err) {
          console.warn('[SIM-RW Realtime] Gagal mengirim update auth WS:', err instanceof Error ? err.message : String(err));
        }
      }
      return;
    }

    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      return;
    }

    if (this.sse) {
      if (normalized !== this.connectedToken) {
        this.reconnectCurrentTransport();
      }
      return;
    }

    this.connect();
  }

  private reconnectCurrentTransport() {
    this.disconnect();
    this.intentionalClose = false;
    this.reconnectAttempts = 0;
    this.connect();
  }

  forceReconnect() {
    this.disconnect();
    this.intentionalClose = false;
    this.reconnectAttempts = 0;
    this.preferSse = false;
    this.connect();
  }

  disconnect() {
    this.intentionalClose = true;
    this.clearReconnectTimer();
    this.clearConnectTimeout();
    this.stopHeartbeat();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
    if (this.sse) {
      try {
        this.sse.close();
      } catch {}
      this.sse = null;
    }
    this.activeTransport = null;
    this.setStatus('disconnected');
  }

  private scheduleReconnect() {
    if (typeof window === 'undefined') return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.setStatus('disconnected');
      return;
    }
    if (this.reconnectTimer) return;

    const delay =
      this.preferSse && this.reconnectAttempts === 0
        ? 150
        : Math.min(15000, 1000 * Math.pow(2, this.reconnectAttempts));
    this.reconnectAttempts = Math.min(this.reconnectAttempts + 1, 5);
    console.info(`[SIM-RW Realtime] Menjadwalkan reconnect dalam ${delay}ms (percobaan #${this.reconnectAttempts})`);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private clearReconnectTimer() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      if (Date.now() - this.lastPongAt > 45000) {
        console.warn('[SIM-RW Realtime] Heartbeat pong timeout (>45s), menutup WS untuk reconnect...');
        try {
          this.ws.close();
        } catch {}
        return;
      }
      try {
        this.ws.send(JSON.stringify({ type: 'ping' }));
      } catch {}
    }, 20000);
  }

  private stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }
}

export const realtimeClient = new RealtimeClient();
