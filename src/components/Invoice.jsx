import { QRCodeSVG } from 'qrcode.react';
import { money, dateTime } from '../utils/format';
import { vietQrPayload } from '../utils/vietqr';
import { PAYMENT_METHOD } from '../constants';
import { useSettings } from '../hooks/useSettings';

/**
 * Hóa đơn / phiếu thanh toán khổ 80mm (in bằng window.print).
 * Giao dịch chưa thu (PENDING) in thành "PHIẾU THANH TOÁN" kèm mã VietQR đúng số tiền để khách quét chuyển khoản.
 */
export default function Invoice({ invoice }) {
  const st = useSettings();
  if (!invoice) return null;
  const r = invoice.restaurant || { name: st.restaurantName, address: st.address, phone: st.phone };
  const unpaid = invoice.status === 'PENDING';
  const qr = invoice.vietqr || { bankId: st.bankId, accountNo: st.accountNo, accountName: st.accountName, addInfo: `SMARTMENU ${invoice.code}` };
  const placeLabel = invoice.orderType === 'TAKEAWAY' ? `Mang về: ${invoice.pickupCode || invoice.tableName}` : `Bàn: ${invoice.tableName}`;
  return (
    <div className="bill">
      <h3>{r.name}</h3>
      <div style={{ textAlign: 'center', fontSize: 11 }}>
        {r.address}
        <br />
        ĐT: {r.phone}
      </div>
      <div className="sep" />
      <div style={{ textAlign: 'center', fontWeight: 700 }}>{unpaid ? 'PHIẾU THANH TOÁN' : 'HÓA ĐƠN THANH TOÁN'}</div>
      {invoice.status === 'REFUNDED' && <div style={{ textAlign: 'center', fontWeight: 700, border: '2px solid #000', margin: '6px 0' }}>ĐÃ HỦY / HOÀN TIỀN</div>}
      <div>Số: {invoice.code}</div>
      <div>{placeLabel}</div>
      <div>Khách: {invoice.customerName}</div>
      <div>Ngày: {dateTime(invoice.paidAt || invoice.createdAt)}</div>
      {invoice.splitLabel && <div>Phần: {invoice.splitLabel}</div>}
      <div className="sep" />
      <table>
        <tbody>
          {invoice.items.map((it, i) => (
            <tr key={i}>
              <td>
                {it.name}
                <br />
                {it.quantity} x {money(it.price)}
              </td>
              <td style={{ textAlign: 'right' }}>{money(it.quantity * it.price)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="sep" />
      <table>
        <tbody>
          <tr><td>Tạm tính</td><td style={{ textAlign: 'right' }}>{money(invoice.subtotal)}</td></tr>
          {invoice.discount > 0 && <tr><td>Giảm giá ({invoice.promoCode})</td><td style={{ textAlign: 'right' }}>-{money(invoice.discount)}</td></tr>}
          {invoice.serviceFee > 0 && <tr><td>Phí phục vụ</td><td style={{ textAlign: 'right' }}>{money(invoice.serviceFee)}</td></tr>}
          <tr><td>VAT</td><td style={{ textAlign: 'right' }}>{money(invoice.vat)}</td></tr>
          <tr><td><b>TỔNG CỘNG</b></td><td style={{ textAlign: 'right' }}><b>{money(invoice.total)}</b></td></tr>
          {invoice.amount !== invoice.total && <tr><td><b>{unpaid ? 'Cần thanh toán' : 'Thanh toán lần này'}</b></td><td style={{ textAlign: 'right' }}><b>{money(invoice.amount)}</b></td></tr>}
          <tr><td>Hình thức</td><td style={{ textAlign: 'right' }}>{PAYMENT_METHOD[invoice.method] || invoice.method}</td></tr>
          {invoice.status === 'REFUNDED' && <tr><td>Lý do hủy</td><td style={{ textAlign: 'right' }}>{invoice.refundReason}</td></tr>}
        </tbody>
      </table>
      {unpaid && invoice.method === 'VIETQR' && (
        <>
          <div className="sep" />
          <div style={{ textAlign: 'center' }}>
            <b>Quét mã để chuyển khoản</b>
            <div style={{ display: 'flex', justifyContent: 'center', margin: '6px 0' }}>
              <QRCodeSVG value={qr.payload || vietQrPayload({ amount: invoice.amount, addInfo: qr.addInfo, bankId: qr.bankId, accountNo: qr.accountNo })} size={168} level="M" includeMargin />
            </div>
            <div style={{ fontSize: 11 }}>
              {qr.bankName ? `${qr.bankName} · ` : ''}STK {qr.accountNo}
              <br />
              {qr.accountName}
              <br />
              Nội dung: {qr.addInfo}
            </div>
          </div>
        </>
      )}
      <div className="sep" />
      <div style={{ textAlign: 'center' }}>{unpaid ? 'Vui lòng thanh toán tại quầy hoặc quét mã QR' : 'Cảm ơn quý khách – Hẹn gặp lại!'}</div>
    </div>
  );
}
