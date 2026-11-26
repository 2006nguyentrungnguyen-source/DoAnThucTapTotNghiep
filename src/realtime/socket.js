import { config } from '../config';

/**
 * Client WebSocket dùng chung cho nhân viên và khách.
 * Giao thức (xem docs/api/websocket.md):
 *   - Kết nối: `${VITE_WS_URL}?token=<JWT>` (nhân viên) hoặc `?sessionToken=<token>` (khách)
 *   - Server gửi: { "event": "order.created", "data": {...}, "ts": "ISO" }
 *   - Client gửi heartbeat { "event": "ping" } mỗi 25s, server trả { "event": "pong" }
 *   - Mất kết nối => tự kết nối lại với backoff 1s, 2s, 4s ... tối đa 30s
 */
class RealtimeClient {
  constructor() {
    this.handlers = new Map();
    this.statusListeners = new Set();
    this.status = 'idle';
    this.identity = null;
    this.ws = null;
    this.retry = 0;
    this.timer = null;
    this.heartbeat = null;
    this.manualClose = false;
    window.addEventListener('online', () => this.identity && this.reconnectNow());
    window.addEventListener('offline', () => this.setStatus('offline'));
  }

  setStatus(s) {
    this.status = s;
    this.statusListeners.forEach((fn) => fn(s));
  }

  onStatus(fn) {
    this.statusListeners.add(fn);
    fn(this.status);
    return () => this.statusListeners.delete(fn);
  }

  on(event, fn) {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event).add(fn);
    return () => this.handlers.get(event)?.delete(fn);
  }

  dispatch(msg) {
    this.handlers.get(msg.event)?.forEach((fn) => fn(msg.data, msg));
    this.handlers.get('*')?.forEach((fn) => fn(msg.data, msg));
  }

  /** identity: { kind: 'staff', token, role } | { kind: 'guest', sessionToken, sessionId } */
  connect(identity) {
    const same = this.identity && JSON.stringify(this.identity) === JSON.stringify(identity);
    if (same && ['open', 'connecting'].includes(this.status)) return;
    this.disconnect();
    this.identity = identity;
    this.manualClose = false;
    this.open();
  }

  disconnect() {
    this.manualClose = true;
    clearTimeout(this.timer);
    clearInterval(this.heartbeat);
    if (this.ws) {
      if (this.ws.close) this.ws.close();
      this.ws = null;
    }
    this.identity = null;
    this.setStatus('idle');
  }

  reconnectNow() {
    clearTimeout(this.timer);
    this.retry = 0;
    this.open();
  }

  scheduleReconnect() {
    if (this.manualClose || !this.identity) return;
    const delay = Math.min(30000, 1000 * 2 ** this.retry);
    this.retry += 1;
    this.setStatus('reconnecting');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.open(), delay);
  }

  open() {
    if (!this.identity) return;
    if (!navigator.onLine) {
      this.setStatus('offline');
      return;
    }
    this.setStatus('connecting');
    if (config.useMock) return this.openMock();

    const q = this.identity.kind === 'staff' ? `token=${encodeURIComponent(this.identity.token)}` : `sessionToken=${encodeURIComponent(this.identity.sessionToken)}`;
    const ws = new WebSocket(`${config.wsUrl}?${q}`);
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      this.setStatus('open');
      clearInterval(this.heartbeat);
      this.heartbeat = setInterval(() => ws.readyState === 1 && ws.send(JSON.stringify({ event: 'ping' })), 25000);
      this.dispatch({ event: 'connection.open', data: {} });
    };
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.event !== 'pong') this.dispatch(msg);
      } catch {
        /* bỏ qua message lỗi */
      }
    };
    ws.onclose = (e) => {
      clearInterval(this.heartbeat);
      if (e.code === 4401) {
        this.setStatus('unauthorized');
        return;
      }
      this.scheduleReconnect();
    };
    ws.onerror = () => ws.close();
  }

  openMock() {
    const ch = new BroadcastChannel('sm_mock_ws');
    this.ws = { close: () => ch.close() };
    const id = this.identity;
    ch.onmessage = (e) => {
      const { audience = {}, ...msg } = e.data || {};
      const ok = audience.all || (id.kind === 'staff' && audience.staff) || (id.kind === 'guest' && audience.sessionIds?.includes(id.sessionId));
      if (ok) this.dispatch(msg);
    };
    setTimeout(() => {
      this.retry = 0;
      this.setStatus('open');
      this.dispatch({ event: 'connection.open', data: {} });
    }, 150);
  }
}

export const realtime = new RealtimeClient();
