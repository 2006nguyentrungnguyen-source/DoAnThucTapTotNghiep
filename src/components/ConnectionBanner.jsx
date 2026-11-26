import { WifiOff } from 'lucide-react';
import { useConnectionStatus } from '../hooks/useRealtime';

export default function ConnectionBanner() {
  const status = useConnectionStatus();
  if (!['reconnecting', 'offline'].includes(status)) return null;
  return (
    <div className="conn-banner row" style={{ justifyContent: 'center' }}>
      <WifiOff size={15} />
      {status === 'offline' ? 'Mất kết nối mạng. Dữ liệu sẽ tự cập nhật khi có mạng lại.' : 'Đang kết nối lại máy chủ thời gian thực...'}
    </div>
  );
}
