import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { publicApi } from '../api';
import { guestStorage } from '../api/storage';
import { realtime } from '../realtime/socket';
import { useRealtime } from '../hooks/useRealtime';

const GuestCtx = createContext(null);
const cartKey = (sid) => `sm_cart_${sid}`;

/** Trạng thái phía khách: phiên ăn + giỏ hàng (giỏ lưu theo phiên, không mất khi tải lại trang) */
export function GuestProvider({ children }) {
  const [guest, setGuest] = useState(() => guestStorage.get());
  const [cart, setCart] = useState([]);
  const [ended, setEnded] = useState(false);
  const sessionId = guest?.session?.id;

  useEffect(() => {
    if (!sessionId) return;
    try {
      setCart(JSON.parse(sessionStorage.getItem(cartKey(sessionId)) || '[]'));
    } catch {
      setCart([]);
    }
  }, [sessionId]);

  useEffect(() => {
    if (sessionId) sessionStorage.setItem(cartKey(sessionId), JSON.stringify(cart));
  }, [cart, sessionId]);

  useEffect(() => {
    if (guest?.sessionToken) realtime.connect({ kind: 'guest', sessionToken: guest.sessionToken, sessionId: guest.session.id });
  }, [guest?.sessionToken, guest?.session?.id]);

  const refreshSession = useCallback(async () => {
    try {
      const s = await publicApi.currentSession();
      setGuest((g) => {
        const next = { ...g, session: s };
        guestStorage.set(next);
        return next;
      });
      setEnded(false);
      return s;
    } catch (e) {
      if (e.status === 410 || e.status === 401) setEnded(true);
      throw e;
    }
  }, []);

  useRealtime({
    'session.updated': (s) => {
      if (s.status === 'CLOSED') refreshSession().catch(() => {});
      else refreshSession().catch(() => {});
    },
  });

  const start = (data) => {
    const next = { sessionToken: data.sessionToken, session: data.session };
    guestStorage.set(next);
    setGuest(next);
    setEnded(false);
  };

  const leave = () => {
    if (sessionId) sessionStorage.removeItem(cartKey(sessionId));
    guestStorage.clear();
    realtime.disconnect();
    setGuest(null);
    setCart([]);
  };

  const cartApi = useMemo(() => {
    const keyOf = (menuItemId, note) => `${menuItemId}::${(note || '').trim()}`;
    return {
      add: (item, quantity = 1, note = '') =>
        setCart((c) => {
          const k = keyOf(item.id, note);
          const found = c.find((x) => x.key === k);
          if (found) return c.map((x) => (x.key === k ? { ...x, quantity: Math.min(50, x.quantity + quantity) } : x));
          return [...c, { key: k, menuItemId: item.id, name: item.name, price: item.price, imageUrl: item.imageUrl, quantity, note: note.trim() }];
        }),
      setQty: (key, q) => setCart((c) => (q <= 0 ? c.filter((x) => x.key !== key) : c.map((x) => (x.key === key ? { ...x, quantity: Math.min(50, q) } : x)))),
      setNote: (key, note) => setCart((c) => c.map((x) => (x.key === key ? { ...x, note } : x))),
      remove: (key) => setCart((c) => c.filter((x) => x.key !== key)),
      clear: () => setCart([]),
    };
  }, []);

  const totals = useMemo(() => ({ count: cart.reduce((a, x) => a + x.quantity, 0), amount: cart.reduce((a, x) => a + x.quantity * x.price, 0) }), [cart]);

  return <GuestCtx.Provider value={{ guest, session: guest?.session, start, leave, refreshSession, ended, cart, totals, ...cartApi }}>{children}</GuestCtx.Provider>;
}

export const useGuest = () => useContext(GuestCtx);
