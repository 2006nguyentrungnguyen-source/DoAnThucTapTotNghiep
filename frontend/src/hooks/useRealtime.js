import { useEffect, useRef, useState } from 'react';
import { realtime } from '../realtime/socket';

/** Đăng ký nhiều sự kiện: useRealtime({ 'order.created': fn, ... }) */
export function useRealtime(handlers) {
  const ref = useRef(handlers);
  ref.current = handlers;
  const keys = Object.keys(handlers).join('|');
  useEffect(() => {
    const offs = keys.split('|').filter(Boolean).map((ev) => realtime.on(ev, (d, m) => ref.current[ev]?.(d, m)));
    return () => offs.forEach((off) => off());
  }, [keys]);
}

export function useConnectionStatus() {
  const [status, setStatus] = useState(realtime.status);
  useEffect(() => realtime.onStatus(setStatus), []);
  return status;
}
