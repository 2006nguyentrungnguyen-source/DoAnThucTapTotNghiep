import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { QrCode, ArrowRight } from 'lucide-react';
import { config } from '../../config';
import { Button, Input } from '../../components/ui';

export default function ScanHelp() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [demoTables, setDemoTables] = useState([]);

  useEffect(() => {
    if (!config.useMock) return;
    import('../../mock/db.js').then(({ db }) => setDemoTables(db().tables.filter((t) => t.active)));
  }, []);

  return (
    <div className="cust">
      <div className="cust-body stack-lg" style={{ paddingTop: 48 }}>
        <div className="center stack" style={{ alignItems: 'center' }}>
          <div className="brand-mark" style={{ width: 72, height: 72, borderRadius: 20 }}>
            <QrCode size={40} />
          </div>
          <h1>Quét mã QR tại bàn</h1>
          <p className="muted">Mở camera điện thoại và quét mã QR dán trên bàn để xem thực đơn và gọi món.</p>
        </div>
        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault();
            const token = code.trim().split('/t/').pop();
            if (token) navigate(`/t/${token}`);
          }}
        >
          <Input label="Hoặc nhập mã bàn in dưới mã QR" placeholder="VD: k7m2p9qa3x" value={code} onChange={(e) => setCode(e.target.value)} />
          <Button type="submit" icon={ArrowRight}>
            Tiếp tục
          </Button>
        </form>
        {config.useMock && demoTables.length > 0 && (
          <div className="card stack">
            <strong>Demo: giả lập quét QR</strong>
            <p className="small muted">Chọn một bàn để mở phiên ăn như khi khách quét mã.</p>
            <div className="grid-4" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
              {demoTables.map((t) => (
                <Link key={t.id} to={`/t/${t.qrToken}`} className="btn btn-secondary btn-sm">
                  {t.name}
                </Link>
              ))}
            </div>
          </div>
        )}
        <Link to="/" className="center small">
          ← Về trang chủ
        </Link>
      </div>
    </div>
  );
}
