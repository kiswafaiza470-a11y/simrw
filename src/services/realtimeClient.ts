import { PublicStats, RealtimeConnectionStatus } from '../types';
import { getAuthToken } from './apiService';

export type RealtimeServerEvent =
  | {
      type: 'connected';
      clientId: string;
      transport?: 'ws' | 'sse';
      mode?: 'persistent' | 'serverless';
      heartbeatIntervalMs?: number;
      authenticated: boolean;
      userId: string | null;
      role?: string | null;
      serverTime: string;
      stats?: PublicStats;
    }
  | { type: 'auth:ack'; authenticated: boolean; userId: string | null; role: string | null; serverTime: string }
  | {
      type: 'pong';
      serverTime: string;
      mode?: 'persistent' | 'serverless';
      authenticated?: boolean;
      stats?: PublicStats;
    }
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

const HEARTBEAT_TOLERANCE_MS = 60000; // 60s tolerance before marking Terputus
const PERSISTENT_HEARTBEAT_TIMEOUT_MS = 55000;
const DEFAULT_SERVERLESS_HEARTBEAT_MS = 25000;
const MAX_BACKOFF_MS = 30000;

class RealtimeClient {
  private ws: WebSocket | null = null;
  private sse: EventSource | null = null;
  private status: RealtimeConnectionStatus = 'connecting';
  private eventListeners = new Set<EventListener>();
  private statusListeners = new Set<StatusListener>();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private connectTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private serverlessHeartbeatTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatAbortController: AbortController | null = null;
  private heartbeatInFlight = false;
  private reconnectAttempts = 0;
  private consecutiveFailures = 0;
  private preferSse = false;
  private hasConnectedOnce = false;
  private lastHeartbeatAt = 0;
  private serverlessHeartbeatIntervalMs = DEFAULT_SERVERLESS_HEARTBEAT_MS;
  private intentionalClose = false;
  private desiredToken: string | null = null;
  private connectedToken: string | null = null;
  private activeTransport: 'ws' | 'sse' | null = null;
  private transportMode: 'persistent-ws' | 'persistent-sse' | 'serverless' | null = null;
  private connectionEpoch = 0;
  private visibilityListenerBound = false;

  private handleVisibilityChange = () => {
    if (typeof document === 'undefined' || document.visibilityState !== 'visible') return;
    if (this.intentionalClose) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.setStatus('disconnected');
      return;
    }

    if (this.transportMode === 'serverless') {
      if (Date.now() - this.lastHeartbeatAt >= 15000 && !this.heartbeatInFlight) {
        this.clearServerlessHeartbeatTimer();
        void this.performServerlessHeartbeat(this.connectionEpoch);
      }
      return;
    }

    const wsActive = this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING);
    const sseActive = this.sse && (this.sse.readyState === EventSource.OPEN || this.sse.readyState === EventSource.CONNECTING);
    if (!wsActive && !sseActive) {
      this.connect();
    }
  };

  private bindVisibilityListener() {
    if (typeof document === 'undefined' || this.visibilityListenerBound) return;
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.visibilityListenerBound = true;
  }

  private unbindVisibilityListener() {
    if (typeof document === 'undefined' || !this.visibilityListenerBound) return;
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.visibilityListenerBound = false;
  }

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
        `[SIM-RW Realtime] Terhubung via ${(parsed.transport || this.activeTransport || 'ws').toUpperCase()} (${parsed.mode || 'persistent'}, clientId=${parsed.clientId}, authenticated=${parsed.authenticated})`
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

  private closeWsInstance(socket: WebSocket | null) {
    if (!socket) return;
    socket.onopen = null;
    socket.onmessage = null;
    socket.onerror = null;
    socket.onclose = null;
    try {
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close();
      }
    } catch {}
    if (this.ws === socket) {
      this.ws = null;
    }
  }

  private closeSseInstance(es: EventSource | null) {
    if (!es) return;
    es.onopen = null;
    es.onmessage = null;
    es.onerror = null;
    try {
      es.close();
    } catch {}
    if (this.sse === es) {
      this.sse = null;
    }
  }

  private closeActiveTransports() {
    this.connectionEpoch++;
    this.clearReconnectTimer();
    this.clearConnectTimeout();
    this.stopHeartbeat();
    this.clearServerlessHeartbeatTimer();
    if (this.heartbeatAbortController) {
      try {
        this.heartbeatAbortController.abort();
      } catch {}
      this.heartbeatAbortController = null;
    }
    this.heartbeatInFlight = false;
    this.closeWsInstance(this.ws);
    this.closeSseInstance(this.sse);
  }

  connect() {
    if (typeof window === 'undefined') return;
    this.bindVisibilityListener();

    if (
      (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) ||
      (this.sse && (this.sse.readyState === EventSource.OPEN || this.sse.readyState === EventSource.CONNECTING)) ||
      (this.transportMode === 'serverless' && (this.serverlessHeartbeatTimer !== null || this.heartbeatInFlight))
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
    this.setStatus(this.hasConnectedOnce ? 'reconnecting' : 'connecting');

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

  private handleConnectionFailure(reason: string, allowImmediateSseFailover = false) {
    if (this.intentionalClose) return;

    if (allowImmediateSseFailover && typeof EventSource !== 'undefined') {
      this.preferSse = true;
      console.info(`[SIM-RW Realtime] ${reason}; beralih ke SSE (/api/realtime/stream)...`);
      const token = this.desiredToken ?? getAuthToken() ?? '';
      this.connectSse(token);
      return;
    }

    this.consecutiveFailures++;
    const offline = typeof navigator !== 'undefined' && !navigator.onLine;
    const heartbeatExpired =
      this.lastHeartbeatAt > 0 && Date.now() - this.lastHeartbeatAt >= HEARTBEAT_TOLERANCE_MS;

    if (offline || this.consecutiveFailures >= 2 || heartbeatExpired) {
      this.setStatus('disconnected');
    } else {
      this.setStatus(this.hasConnectedOnce ? 'reconnecting' : 'connecting');
    }

    if (!offline) {
      this.scheduleReconnect();
    }
  }

  private connectWebSocket(token: string) {
    this.closeActiveTransports();
    const epoch = this.connectionEpoch;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    const url = `${protocol}//${window.location.host}/ws${qs}`;
    let openedThisSocket = false;

    try {
      this.activeTransport = 'ws';
      this.transportMode = 'persistent-ws';
      const socket = new WebSocket(url);
      this.ws = socket;
      this.connectedToken = token || null;

      this.clearConnectTimeout();
      this.connectTimeoutTimer = setTimeout(() => {
        if (epoch !== this.connectionEpoch || this.ws !== socket) return;
        if (socket.readyState === WebSocket.CONNECTING) {
          this.closeWsInstance(socket);
          this.handleConnectionFailure('Handshake WebSocket timeout', true);
        }
      }, 3000);

      socket.onopen = () => {
        if (epoch !== this.connectionEpoch || this.ws !== socket) {
          this.closeWsInstance(socket);
          return;
        }
        this.clearConnectTimeout();
        openedThisSocket = true;
        this.preferSse = false;
        this.consecutiveFailures = 0;
        this.reconnectAttempts = 0;
        this.lastHeartbeatAt = Date.now();
        const isReconnect =
          this.hasConnectedOnce && (this.status === 'reconnecting' || this.status === 'disconnected');
        this.hasConnectedOnce = true;
        this.setStatus('connected', isReconnect);
        this.startPersistentHeartbeat();

        const latestToken = this.desiredToken ?? getAuthToken() ?? null;
        if (latestToken !== this.connectedToken) {
          this.connectedToken = latestToken;
          try {
            socket.send(JSON.stringify({ type: 'auth', token: latestToken || '' }));
          } catch (err) {
            console.warn(
              '[SIM-RW Realtime] Gagal mengirim token tertunda saat onopen:',
              err instanceof Error ? err.message : String(err)
            );
          }
        }
      };

      socket.onmessage = (msgEvent) => {
        if (epoch !== this.connectionEpoch || this.ws !== socket) return;
        this.lastHeartbeatAt = Date.now();
        this.consecutiveFailures = 0;
        try {
          const parsed = JSON.parse(msgEvent.data) as RealtimeServerEvent;
          this.dispatchServerEvent(parsed);
        } catch (err) {
          console.warn('[SIM-RW Realtime] Payload WebSocket tidak valid:', err instanceof Error ? err.message : String(err));
        }
      };

      socket.onerror = () => {
        if (epoch !== this.connectionEpoch) return;
        this.clearConnectTimeout();
      };

      socket.onclose = (closeEvent) => {
        if (epoch !== this.connectionEpoch) return;
        this.clearConnectTimeout();
        if (this.ws === socket) {
          this.ws = null;
        }
        this.stopHeartbeat();

        if (!openedThisSocket) {
          this.handleConnectionFailure(`WebSocket tidak tersedia (code=${closeEvent.code})`, true);
          return;
        }

        this.handleConnectionFailure(`Koneksi WebSocket terputus (code=${closeEvent.code})`, false);
      };
    } catch (err) {
      this.clearConnectTimeout();
      this.handleConnectionFailure(
        `Inisialisasi WebSocket dilewati (${err instanceof Error ? err.message : String(err)})`,
        true
      );
    }
  }

  private connectSse(token: string) {
    if (typeof EventSource === 'undefined') {
      this.setStatus('disconnected');
      return;
    }

    this.closeActiveTransports();
    const epoch = this.connectionEpoch;
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    const url = `/api/realtime/stream${qs}`;
    let handedOffToServerless = false;
    let openedThisStream = false;

    try {
      this.activeTransport = 'sse';
      this.transportMode = 'persistent-sse';
      console.info('[SIM-RW Realtime] Menghubungkan stream Server-Sent Events (SSE)...');
      const es = new EventSource(url);
      this.sse = es;
      this.connectedToken = token || null;

      this.clearConnectTimeout();
      this.connectTimeoutTimer = setTimeout(() => {
        if (epoch !== this.connectionEpoch || this.sse !== es) return;
        if (!openedThisStream) {
          this.closeSseInstance(es);
          this.handleConnectionFailure('SSE handshake timeout');
        }
      }, 10000);

      es.onopen = () => {
        if (epoch !== this.connectionEpoch || this.sse !== es) {
          this.closeSseInstance(es);
          return;
        }
        this.clearConnectTimeout();
        openedThisStream = true;
        this.lastHeartbeatAt = Date.now();
      };

      es.onmessage = (msgEvent) => {
        if (epoch !== this.connectionEpoch || this.sse !== es) return;
        this.lastHeartbeatAt = Date.now();
        this.consecutiveFailures = 0;
        this.reconnectAttempts = 0;

        try {
          const parsed = JSON.parse(msgEvent.data) as RealtimeServerEvent;

          if (parsed.type === 'connected') {
            const isReconnect =
              this.hasConnectedOnce && (this.status === 'reconnecting' || this.status === 'disconnected');
            this.hasConnectedOnce = true;

            if (parsed.mode === 'serverless') {
              handedOffToServerless = true;
              this.transportMode = 'serverless';
              this.serverlessHeartbeatIntervalMs =
                typeof parsed.heartbeatIntervalMs === 'number' && parsed.heartbeatIntervalMs >= 10000
                  ? parsed.heartbeatIntervalMs
                  : DEFAULT_SERVERLESS_HEARTBEAT_MS;
              // Close EventSource before server EOF triggers browser onerror
              this.closeSseInstance(es);
              this.setStatus('connected', isReconnect);
              this.dispatchServerEvent(parsed);
              this.scheduleServerlessHeartbeat(epoch, this.serverlessHeartbeatIntervalMs);
              return;
            }

            this.transportMode = 'persistent-sse';
            this.setStatus('connected', isReconnect);
            this.startPersistentHeartbeat();
          } else if (this.status !== 'connected') {
            this.hasConnectedOnce = true;
            this.setStatus('connected', false);
          }

          this.dispatchServerEvent(parsed);
        } catch (err) {
          console.warn('[SIM-RW Realtime] Payload SSE tidak valid:', err instanceof Error ? err.message : String(err));
        }
      };

      es.onerror = () => {
        if (epoch !== this.connectionEpoch || handedOffToServerless) return;
        this.clearConnectTimeout();
        this.stopHeartbeat();
        this.closeSseInstance(es);
        if (!this.intentionalClose) {
          console.info('[SIM-RW Realtime] Koneksi SSE terputus sementara, mengevaluasi toleransi & reconnect...');
        }
        this.handleConnectionFailure('Koneksi SSE terputus');
      };
    } catch (err) {
      this.clearConnectTimeout();
      console.warn('[SIM-RW Realtime] Gagal membuka stream SSE:', err instanceof Error ? err.message : String(err));
      this.handleConnectionFailure('Gagal membuka stream SSE');
    }
  }

  private scheduleServerlessHeartbeat(epoch: number, delayMs: number) {
    this.clearServerlessHeartbeatTimer();
    if (this.intentionalClose || epoch !== this.connectionEpoch) return;
    this.serverlessHeartbeatTimer = setTimeout(() => {
      this.serverlessHeartbeatTimer = null;
      void this.performServerlessHeartbeat(epoch);
    }, delayMs);
  }

  private async performServerlessHeartbeat(epoch: number) {
    if (this.intentionalClose || epoch !== this.connectionEpoch) return;
    if (this.heartbeatInFlight) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.setStatus('disconnected');
      return;
    }

    this.heartbeatInFlight = true;
    const token = this.desiredToken ?? getAuthToken() ?? '';
    this.connectedToken = token || null;

    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    this.heartbeatAbortController = controller;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 10000) : null;

    try {
      const res = await fetch('/api/realtime/stream?heartbeat=1', {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        cache: 'no-store',
        signal: controller?.signal,
      });

      if (timeoutId) clearTimeout(timeoutId);
      if (epoch !== this.connectionEpoch || this.intentionalClose) return;

      const text = await res.text().catch(() => '');
      let data: any = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = null;
      }

      if (!res.ok || !data || data.success === false) {
        throw new Error(data?.message || `HTTP ${res.status}`);
      }

      const wasRecovering = this.status === 'reconnecting' || this.status === 'disconnected';
      this.lastHeartbeatAt = Date.now();
      this.consecutiveFailures = 0;
      this.reconnectAttempts = 0;
      this.hasConnectedOnce = true;

      if (this.status !== 'connected') {
        this.setStatus('connected', wasRecovering);
      }

      if (data.stats) {
        this.dispatchServerEvent({
          type: 'stats:updated',
          data: data.stats,
          serverTime: data.serverTime || new Date().toISOString(),
        });
      }

      this.dispatchServerEvent({
        type: 'pong',
        serverTime: data.serverTime || new Date().toISOString(),
        mode: 'serverless',
        authenticated: Boolean(data.authenticated),
        stats: data.stats,
      });

      const nextInterval =
        typeof data.heartbeatIntervalMs === 'number' && data.heartbeatIntervalMs >= 10000
          ? data.heartbeatIntervalMs
          : this.serverlessHeartbeatIntervalMs;
      this.serverlessHeartbeatIntervalMs = nextInterval;
      this.scheduleServerlessHeartbeat(epoch, nextInterval);
    } catch (err: any) {
      if (timeoutId) clearTimeout(timeoutId);
      if (epoch !== this.connectionEpoch || this.intentionalClose) return;

      this.consecutiveFailures++;
      const offline = typeof navigator !== 'undefined' && !navigator.onLine;
      const heartbeatExpired =
        this.lastHeartbeatAt > 0 && Date.now() - this.lastHeartbeatAt >= HEARTBEAT_TOLERANCE_MS;

      if (offline || this.consecutiveFailures >= 2 || heartbeatExpired) {
        this.setStatus('disconnected');
      } else {
        this.setStatus('reconnecting');
      }

      if (!offline) {
        const delay = Math.min(MAX_BACKOFF_MS, 2000 * Math.pow(2, this.reconnectAttempts));
        this.reconnectAttempts = Math.min(this.reconnectAttempts + 1, 5);
        console.info(
          `[SIM-RW Realtime] Heartbeat serverless gagal (${err?.message || 'network'}), mencoba ulang dalam ${delay}ms (percobaan #${this.reconnectAttempts})`
        );
        this.scheduleServerlessHeartbeat(epoch, delay);
      }
    } finally {
      this.heartbeatInFlight = false;
      if (this.heartbeatAbortController === controller) {
        this.heartbeatAbortController = null;
      }
    }
  }

  private clearServerlessHeartbeatTimer() {
    if (this.serverlessHeartbeatTimer) {
      clearTimeout(this.serverlessHeartbeatTimer);
      this.serverlessHeartbeatTimer = null;
    }
  }

  updateAuthToken(token: string | null) {
    const normalized = token || null;
    if (this.desiredToken === normalized && this.connectedToken === normalized) {
      return;
    }
    this.desiredToken = normalized;

    if (this.transportMode === 'serverless') {
      if (normalized !== this.connectedToken) {
        this.connectedToken = normalized;
        if (!this.intentionalClose && !this.heartbeatInFlight) {
          this.clearServerlessHeartbeatTimer();
          void this.performServerlessHeartbeat(this.connectionEpoch);
        }
      }
      return;
    }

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
    this.closeActiveTransports();
    this.intentionalClose = false;
    this.reconnectAttempts = 0;
    this.consecutiveFailures = 0;
    this.transportMode = null;
    this.connect();
  }

  forceReconnect() {
    this.closeActiveTransports();
    this.intentionalClose = false;
    this.reconnectAttempts = 0;
    this.consecutiveFailures = 0;
    this.preferSse = false;
    this.transportMode = null;
    this.connect();
  }

  disconnect() {
    this.intentionalClose = true;
    this.closeActiveTransports();
    this.activeTransport = null;
    this.transportMode = null;
    this.unbindVisibilityListener();
    this.setStatus('disconnected');
  }

  private scheduleReconnect() {
    if (typeof window === 'undefined' || this.intentionalClose) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.setStatus('disconnected');
      return;
    }
    if (this.reconnectTimer) return;

    const delay = Math.min(MAX_BACKOFF_MS, 2000 * Math.pow(2, this.reconnectAttempts));
    this.reconnectAttempts = Math.min(this.reconnectAttempts + 1, 5);
    console.info(`[SIM-RW Realtime] Menjadwalkan reconnect dalam ${delay}ms (percobaan #${this.reconnectAttempts})`);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.intentionalClose) return;
      this.transportMode = null;
      this.connect();
    }, delay);
  }

  private clearReconnectTimer() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private startPersistentHeartbeat() {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.intentionalClose) return;

      if (this.transportMode === 'persistent-ws') {
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
        if (this.lastHeartbeatAt > 0 && Date.now() - this.lastHeartbeatAt > PERSISTENT_HEARTBEAT_TIMEOUT_MS) {
          console.warn('[SIM-RW Realtime] Heartbeat pong WS timeout (>55s), menghubungkan ulang...');
          this.closeWsInstance(this.ws);
          this.stopHeartbeat();
          this.handleConnectionFailure('Heartbeat WS timeout');
          return;
        }
        try {
          this.ws.send(JSON.stringify({ type: 'ping' }));
        } catch {}
      } else if (this.transportMode === 'persistent-sse') {
        if (!this.sse || this.sse.readyState !== EventSource.OPEN) return;
        if (this.lastHeartbeatAt > 0 && Date.now() - this.lastHeartbeatAt > PERSISTENT_HEARTBEAT_TIMEOUT_MS) {
          console.warn('[SIM-RW Realtime] Heartbeat SSE timeout (>55s), menghubungkan ulang...');
          this.closeSseInstance(this.sse);
          this.stopHeartbeat();
          this.handleConnectionFailure('Heartbeat SSE timeout');
        }
      }
    }, 15000);
  }

  private stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }
}

export const realtimeClient = new RealtimeClient();
