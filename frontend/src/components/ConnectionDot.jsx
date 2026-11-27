import { useConnectionStatus } from '../hooks/useRealtime';

const MAP = {
  open: ['var(--accent)', 'Trực tuyến'],
  connecting: ['var(--saffron)', 'Đang kết nối'],
  reconnecting: ['var(--saffron)', 'Đang kết nối lại'],
  offline: ['var(--danger)', 'Mất mạng'],
  unauthorized: ['var(--danger)', 'Hết phiên'],
  idle: ['var(--line-strong)', 'Chưa kết nối'],
};

export default function ConnectionDot() {
  const s = useConnectionStatus();
  const [color, label] = MAP[s] || MAP.idle;
  return (
    <span className="row small muted" title="Trạng thái kết nối thời gian thực">
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: color }} />
      {label}
    </span>
  );
}
