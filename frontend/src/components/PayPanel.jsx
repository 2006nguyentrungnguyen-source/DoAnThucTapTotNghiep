import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, Banknote, CheckCircle2, Printer } from 'lucide-react';
import { paymentApi } from '../api';
import { useToast } from '../store/ToastContext';
import { useSettings } from '../hooks/useSettings';
import { money } from '../utils/format';
import { vietQrPayload } from '../utils/vietqr';
import { Button, Input, Badge } from './ui';

export const METHODS = [
  { value: 'VIETQR', label: 'Chuyển khoản QR', icon: QrCode },
  { value: 'CASH', label: 'Tiền mặt', icon: Banknote },
];

/** Khối thu tiền dùng chung: chọn tiền mặt / chuyển khoản QR, in phiếu kèm QR, xác nhận đã nhận tiền */
export default function PayPanel({ sessionId, amount, splitLabel, promoCode, disabled, onPaid, onPrint }) {
  const toast = useToast();
  const st = useSettings();
  const [method, setMethod] = useState('VIETQR');
  const [payment, setPayment] = useState(null);
  const [cash, setCash] = useState('');
  const [busy, setBusy] = useState('');

  const start = async () => {
    setBusy('create');
    try {
      const p = await paymentApi.create({ sessionId: Number(sessionId), method, amount, splitLabel, ...(promoCode !== undefined ? { promoCode } : {}) });
      setPayment(p);
      setCash('');
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy('');
    }
  };

  const confirm = async () => {
    setBusy('confirm');
    try {
      const res = await paymentApi.confirm(payment.id);
      toast.success(`Đã thu ${money(res.payment.amount)}`);
      setPayment(null);
      onPaid?.(res);
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy('');
    }
  };

  const change = Math.max(0, (Number(cash) || 0) - (payment?.amount || 0));
  const qr = payment?.vietqr || {};

  return (
    <div className="stack">
      <h3>Phương thức thanh toán</h3>
      <div className="grid-2">
        {METHODS.map((m) => (
          <button key={m.value} type="button" disabled={!!payment} className={`btn ${method === m.value ? 'btn-primary' : 'btn-secondary'}`} style={{ height: 56 }} onClick={() => setMethod(m.value)}>
            <m.icon size={18} /> {m.label}
          </button>
        ))}
      </div>
      {!payment ? (
        <Button size="lg" block loading={busy === 'create'} disabled={disabled || !(amount > 0)} onClick={start}>
          Thu {money(amount)}
        </Button>
      ) : (
        <div className="stack" style={{ alignItems: 'center' }}>
          <Badge tone="warning">Đang chờ thanh toán {payment.code}</Badge>
          {payment.method === 'VIETQR' && (
            <>
              <div style={{ background: '#fff', padding: 12, borderRadius: 12, border: '1px solid var(--line)', textAlign: 'center', color: '#000' }}>
                <div style={{ fontWeight: 800, color: '#B4471F', letterSpacing: 1 }}>VietQR · NAPAS 247</div>
                <QRCodeSVG value={qr.payload || vietQrPayload({ amount: payment.amount, addInfo: qr.addInfo, bankId: qr.bankId || st.bankId, accountNo: qr.accountNo || st.accountNo })} size={220} level="M" includeMargin />
                <div className="xs">{qr.bankName ? `${qr.bankName} · ` : ''}STK {qr.accountNo || st.accountNo}</div>
                <div className="xs">{qr.accountName || st.accountName}</div>
              </div>
              <div className="small center">
                Số tiền <b>{money(payment.amount)}</b> · Nội dung <code>{qr.addInfo}</code>
                <br />
                <span className="muted">Khách quét mã trên màn hình hoặc trên phiếu in. Kiểm tra tiền đã về tài khoản rồi xác nhận.</span>
              </div>
            </>
          )}
          {payment.method === 'CASH' && (
            <div className="stack" style={{ width: '100%' }}>
              <Input label="Tiền khách đưa" type="number" inputMode="numeric" value={cash} onChange={(e) => setCash(e.target.value)} />
              <div className="chips" style={{ flexWrap: 'wrap' }}>
                {[payment.amount, Math.ceil(payment.amount / 100000) * 100000, Math.ceil(payment.amount / 500000) * 500000]
                  .filter((v, i, a) => a.indexOf(v) === i)
                  .map((v) => (
                    <button key={v} type="button" className="chip" onClick={() => setCash(String(v))}>
                      {money(v)}
                    </button>
                  ))}
              </div>
              <div className="row-between" style={{ fontSize: 'var(--fs-lg)' }}>
                <span>Tiền thối</span>
                <b className="price">{money(change)}</b>
              </div>
            </div>
          )}
          <Button variant="secondary" block icon={Printer} onClick={() => onPrint?.(payment)}>
            In phiếu thanh toán{payment.method === 'VIETQR' ? ' kèm mã QR' : ''}
          </Button>
          <div className="row" style={{ width: '100%' }}>
            <Button variant="secondary" onClick={() => setPayment(null)}>
              Hủy
            </Button>
            <Button block variant="success" icon={CheckCircle2} loading={busy === 'confirm'} disabled={payment.method === 'CASH' && Number(cash) < payment.amount} onClick={confirm}>
              Xác nhận đã nhận tiền
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
