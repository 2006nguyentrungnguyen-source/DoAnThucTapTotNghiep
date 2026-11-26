import { useState } from 'react';
import { Printer, Download, Undo2 } from 'lucide-react';
import { paymentApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../store/ToastContext';
import { money, dateTime, isoDate, addDays, place } from '../../utils/format';
import { exportCSV } from '../../utils/exporter';
import { PAYMENT_METHOD, PAYMENT_STATUS } from '../../constants';
import { Button, Input, Modal, PageHeader, PageLoading, Empty, Badge, Textarea, Select } from '../../components/ui';
import Invoice from '../../components/Invoice';

export default function InvoiceHistory() {
  const [from, setFrom] = useState(isoDate(addDays(new Date(), -1)));
  const [to, setTo] = useState(isoDate());
  const [inv, setInv] = useState(null);
  const [status, setStatus] = useState('');
  const [refund, setRefund] = useState(null);
  const [reason, setReason] = useState('');
  const [refundMethod, setRefundMethod] = useState('CASH');
  const [reasonErr, setReasonErr] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const { data, loading, reload } = useAsync(() => paymentApi.list({ from, to, status: status || undefined }), [from, to, status]);
  const total = (data || []).filter((p) => p.status === 'PAID').reduce((a, p) => a + p.amount, 0);
  const doRefund = async () => {
    if (reason.trim().length < 3) return setReasonErr('Nhập lý do (tối thiểu 3 ký tự)');
    setBusy(true);
    try {
      await paymentApi.refund(refund.id, { reason: reason.trim(), refundMethod });
      toast.success(`Đã hủy hóa đơn ${refund.code} và ghi nhận hoàn ${money(refund.amount)}`);
      setRefund(null);
      reload(true);
    } catch (e) {
      if (e.fieldErrors?.reason) setReasonErr(e.fieldErrors.reason);
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };
  const cols = [
    { key: 'code', label: 'Số HĐ' },
    { key: 'paidAt', label: 'Thời gian', format: dateTime },
    { key: 'tableName', label: 'Bàn / mang về', format: (v, r) => place(v, r.orderType) },
    { key: 'customerName', label: 'Khách' },
    { key: 'method', label: 'Hình thức', format: (v) => PAYMENT_METHOD[v] },
    { key: 'discount', label: 'Giảm giá' },
    { key: 'amount', label: 'Số tiền' },
    { key: 'status', label: 'Trạng thái', format: (v) => PAYMENT_STATUS[v]?.label || v },
  ];
  return (
    <>
      <PageHeader
        title="Lịch sử hóa đơn"
        subtitle={data ? `${data.length} hóa đơn · thực thu ${money(total)}` : ''}
        actions={
          <>
            <select className="select" style={{ width: 170 }} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Mọi trạng thái</option>
              <option value="PAID">Đã thanh toán</option>
              <option value="REFUNDED">Đã hủy / hoàn tiền</option>
            </select>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            <Button variant="secondary" icon={Download} disabled={!data?.length} onClick={() => exportCSV(data, cols, `hoa-don_${from}_${to}.csv`)}>
              CSV
            </Button>
          </>
        }
      />
      {loading ? (
        <PageLoading />
      ) : !data.length ? (
        <Empty title="Không có hóa đơn trong khoảng thời gian này" />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                {cols.map((c) => (
                  <th key={c.key}>{c.label}</th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((p) => (
                <tr key={p.id}>
                  <td className="bold">{p.code}</td>
                  <td>{dateTime(p.paidAt)}</td>
                  <td>{place(p.tableName, p.orderType)}</td>
                  <td>{p.customerName}</td>
                  <td>{PAYMENT_METHOD[p.method]}</td>
                  <td>{p.discount ? money(p.discount) : '—'}</td>
                  <td className="price" style={{ textDecoration: p.status === 'REFUNDED' ? 'line-through' : 'none' }}>{money(p.amount)}</td>
                  <td>
                    <Badge tone={PAYMENT_STATUS[p.status]?.tone}>{PAYMENT_STATUS[p.status]?.label}</Badge>
                    {p.refundReason && <div className="xs muted">{p.refundReason}</div>}
                  </td>
                  <td className="nowrap">
                    <Button size="sm" variant="ghost" icon={Printer} title="In lại hóa đơn" onClick={() => setInv(p)} />
                    {p.status === 'PAID' && <Button size="sm" variant="ghost" icon={Undo2} title="Hủy hóa đơn / hoàn tiền" onClick={() => { setRefund(p); setReason(''); setReasonErr(''); setRefundMethod(p.method); }} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal
        open={!!refund}
        title={`Hủy hóa đơn ${refund?.code} / hoàn tiền`}
        onClose={() => setRefund(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRefund(null)}>Đóng</Button>
            <Button variant="danger" icon={Undo2} loading={busy} onClick={doRefund}>Xác nhận hủy & hoàn {money(refund?.amount)}</Button>
          </>
        }
      >
        <div className="stack">
          <p className="small">
            {place(refund?.tableName, refund?.orderType)} · {refund?.customerName} · {money(refund?.amount)} ({PAYMENT_METHOD[refund?.method]}). Hóa đơn sẽ bị trừ khỏi doanh thu và ghi vào nhật ký.
            {refund?.orderType === 'TAKEAWAY' ? ' Đơn mang về chưa giao sẽ bị hủy, bếp ngừng làm.' : ''}
          </p>
          <Select label="Hình thức hoàn tiền" value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)} options={Object.entries(PAYMENT_METHOD).map(([value, label]) => ({ value, label }))} />
          <Textarea label="Lý do" required placeholder="VD: Thu nhầm số tiền, khách trả lại món..." value={reason} error={reasonErr} onChange={(e) => { setReason(e.target.value); setReasonErr(''); }} />
        </div>
      </Modal>
      <Modal open={!!inv} title={`Hóa đơn ${inv?.code}`} onClose={() => setInv(null)} footer={<Button icon={Printer} onClick={() => window.print()}>In lại</Button>}>
        <div className="print-area">
          <Invoice invoice={inv} />
        </div>
      </Modal>
    </>
  );
}
