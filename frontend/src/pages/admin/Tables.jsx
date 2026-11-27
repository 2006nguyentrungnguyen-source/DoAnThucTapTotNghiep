import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Plus, Pencil, Trash2, Printer, RefreshCw, QrCode, ExternalLink } from 'lucide-react';
import { tableApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useForm } from '../../hooks/useForm';
import { useToast } from '../../store/ToastContext';
import { rules } from '../../utils/validators';
import { config } from '../../config';
import { Button, ConfirmDialog, Input, Modal, PageHeader, PageLoading, StatusBadge } from '../../components/ui';

export const tableUrl = (t) =>
  import.meta.env.VITE_ROUTER === 'hash' ? `${window.location.origin}${window.location.pathname}#/t/${t.qrToken}` : `${window.location.origin}/t/${t.qrToken}`;

function TableForm({ initial, onClose, onSaved }) {
  const f = useForm(initial || { name: '', area: 'Tầng 1', seats: 4 }, { name: [rules.required(), rules.maxLen(20)], area: [rules.required()], seats: [rules.required(), rules.integer(), rules.min(1), rules.max(30)] });
  return (
    <Modal open title={initial ? 'Sửa bàn' : 'Thêm bàn'} onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Hủy</Button><Button loading={f.submitting} onClick={f.submit(async (v) => { const b = { ...v, seats: Number(v.seats) }; initial ? await tableApi.update(initial.id, b) : await tableApi.create(b); onSaved(); })}>Lưu</Button></>}>
      <div className="stack">
        <Input label="Tên bàn" required placeholder="B13" {...f.bind('name')} error={f.errors.name} />
        <Input label="Khu vực" required {...f.bind('area')} error={f.errors.area} />
        <Input label="Số ghế" type="number" required {...f.bind('seats')} error={f.errors.seats} />
      </div>
    </Modal>
  );
}

function QrCard({ t, size = 150 }) {
  return (
    <div className="qr-card">
      <div style={{ fontWeight: 800, fontSize: 18 }}>{config.restaurantName}</div>
      <div style={{ fontSize: 28, fontWeight: 800, margin: '4px 0' }}>Bàn {t.name}</div>
      <QRCodeSVG value={tableUrl(t)} size={size} level="M" includeMargin style={{ margin: '0 auto' }} />
      <div style={{ fontSize: 12 }}>Quét mã để xem thực đơn & gọi món</div>
      <div style={{ fontSize: 11, color: '#555' }}>Mã bàn: {t.qrToken}</div>
    </div>
  );
}

export default function Tables() {
  const toast = useToast();
  const { data, loading, reload } = useAsync(() => tableApi.list(), []);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [regen, setRegen] = useState(null);
  const [qr, setQr] = useState(null);
  const [selected, setSelected] = useState([]);
  const [printing, setPrinting] = useState(false);
  if (loading) return <PageLoading />;
  const toPrint = data.filter((t) => selected.includes(t.id));

  return (
    <>
      <PageHeader
        title="Bàn & mã QR"
        subtitle="Mỗi bàn có một mã QR riêng. Tạo lại mã khi nghi bị sao chép."
        actions={
          <>
            <Button variant="secondary" icon={Printer} disabled={!selected.length} onClick={() => setPrinting(true)}>In QR ({selected.length})</Button>
            <Button icon={Plus} onClick={() => setEdit({})}>Thêm bàn</Button>
          </>
        }
      />
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th><input type="checkbox" checked={selected.length === data.length} onChange={(e) => setSelected(e.target.checked ? data.map((t) => t.id) : [])} /></th>
              <th>Bàn</th><th>Khu vực</th><th>Số ghế</th><th>Trạng thái</th><th>Mã QR</th><th />
            </tr>
          </thead>
          <tbody>
            {data.map((t) => (
              <tr key={t.id}>
                <td><input type="checkbox" checked={selected.includes(t.id)} onChange={(e) => setSelected((s) => (e.target.checked ? [...s, t.id] : s.filter((x) => x !== t.id)))} /></td>
                <td className="bold">{t.name}</td>
                <td>{t.area}</td>
                <td>{t.seats}</td>
                <td><StatusBadge kind="table" status={t.status} /></td>
                <td><code className="small">{t.qrToken}</code></td>
                <td className="right nowrap">
                  <Button size="sm" variant="ghost" icon={QrCode} title="Xem QR" onClick={() => setQr(t)} />
                  <Button size="sm" variant="ghost" icon={RefreshCw} title="Tạo lại mã" onClick={() => setRegen(t)} />
                  <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEdit(t)} />
                  <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setDel(t)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {edit && <TableForm initial={edit.id ? edit : null} onClose={() => setEdit(null)} onSaved={() => { toast.success('Đã lưu bàn'); setEdit(null); reload(true); }} />}

      <Modal open={!!qr} title={`Mã QR bàn ${qr?.name}`} onClose={() => setQr(null)} footer={<><a className="btn btn-secondary" href={qr ? tableUrl(qr) : '#'} target="_blank" rel="noreferrer"><ExternalLink size={16} /> Mở thử</a><Button icon={Printer} onClick={() => window.print()}>In</Button></>}>
        {qr && <div className="print-area" style={{ maxWidth: 300, margin: '0 auto' }}><QrCard t={qr} size={220} /></div>}
      </Modal>

      <Modal open={printing} size="lg" title={`In ${toPrint.length} mã QR`} onClose={() => setPrinting(false)} footer={<Button icon={Printer} onClick={() => window.print()}>In</Button>}>
        <div className="print-area qr-sheet">{toPrint.map((t) => <QrCard key={t.id} t={t} />)}</div>
      </Modal>

      <ConfirmDialog open={!!regen} title="Tạo lại mã QR?" message={`Mã QR cũ của bàn ${regen?.name} sẽ không dùng được nữa. Bạn cần in và dán lại mã mới.`} confirmText="Tạo mã mới" onClose={() => setRegen(null)} onConfirm={async () => { try { const t = await tableApi.regenerateQr(regen.id); toast.success('Đã tạo mã mới'); reload(true); setQr(t); } catch (e) { toast.error(e); } setRegen(null); }} />
      <ConfirmDialog open={!!del} danger title="Xóa bàn?" message={`Xóa bàn ${del?.name}?`} confirmText="Xóa" onClose={() => setDel(null)} onConfirm={async () => { try { await tableApi.remove(del.id); toast.success('Đã xóa'); reload(true); } catch (e) { toast.error(e); } setDel(null); }} />
    </>
  );
}
