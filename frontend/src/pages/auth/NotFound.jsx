import { Link } from 'react-router-dom';
import { SearchX } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="empty" style={{ minHeight: '100vh', justifyContent: 'center' }}>
      <SearchX size={56} />
      <h1>404 – Không tìm thấy trang</h1>
      <Link className="btn btn-primary" to="/">
        Về trang chủ
      </Link>
    </div>
  );
}
