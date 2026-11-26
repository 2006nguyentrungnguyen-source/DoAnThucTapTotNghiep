import { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { promoApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useForm } from '../../hooks/useForm';
import { useToast } from '../../store/ToastContext';
import { rules } from '../../utils/validators';
import { money, dateOnly, isoDate, addDays } from '../../utils/format';
import { PROMO_TYPE } from '../../constants';
import { Button, ConfirmDialog, Input, Modal, PageHeader, PageLoading, Select, Badge } from '../../components/ui';

function status(p) {
  const t = Date.now();
  if (!p.active) return ['Ngưng', 'default'];
  if (new Date(p.endAt) < t) return ['Hết hạn', 'danger'];
  if (new Date(p.startAt) > t) return ['Sắp diễn ra', 'info'];
  if (p.usageLimit && p.usedCount >= p.usageLimit) return ['Hết lượt', 'warning'];
  return ['Đang chạy', 'success'];
}

function PromoForm({ initial, onClose, onSaved }) {
  const init = initial ? { ...initial, startAt: isoDate(initial.startAt), endAt: isoDate(initial.endAt), maxDiscount: initial.maxDiscount ?? '', usageLimit: initial.usageLimit ?? '' } : { code: '', name: '', type: 'PERCENT', value: 10, maxDiscount: '', minOrder: 0, startAt: isoDate(), endAt: isoDate(addDays(new Date(), 30)), usageLimit: '', active: true };
  const f = useForm(init, {
    code: [rules.required(), rules.pattern(/^[A-Za-z0-9_-]{3,30}$/, '3–30 ký tự: chữ, số, - _')],
    name: [rules.required()],
    value: [rules.required(), rules.min(1), (v, a) => (a.type === 'PERCENT' && Number(v) > 100 ? 'Tối đa 100%' : a.type === 'FIXED' && Number(v) < 1000 ? 'Tối thiểu 1.000đ' : null)],
    minOrder: [rules.min(0)],
    startAt: [rules.required()],
    endAt: [rules.required(), (v, a) => (v <= a.startAt ? 'Phải sau ngày bắt đầu' : null)],
  });
  return (
    <Modal open size="lg" title={initial ? 'Sửa khuyến mãi' : 'Tạo mã khuyến mãi'} onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Hủy</Button><Button loading={f.submitting} onClick={f.submit(async (v) => { const b = { ...v, code: v.code.toUpperCase(), startAt: `${v.startAt}T00:00:00`, endAt: `${v.endAt}T23:59:59` }; initial ? await promoApi.update(initial.id, b) : await promoApi.create(b); onSaved(); })}>Lưu</Button></>}>
      <div className="grid-2">
        <Input label="Mã" required {...f.bind('code')} onChange={(e) => f.set('code', e.target.value.toUpperCase())} error={f.errors.code} />
        <Input label="Tên chương trình" required {...f.bind('name')} error={f.errors.name} />
        <Select label="Loại" {...f.bind('type')} options={Object.entries(PROMO_TYPE).map(([value, label]) => ({ value, label }))} />
        <Input label={f.values.type === 'PERCENT' ? 'Giảm (%)' : 'Giảm (đ)'} type="number" required {...f.bind('value')} error={f.errors.value} />
        <Input label="Giảm tối đa (đ)" type="number" disabled={f.values.type === 'FIXED'} hint="Để trống nếu không giới hạn" {...f.bind('maxDiscount')} />
        <Input label="Hóa đơn tối thiểu (đ)" type="number" {...f.bind('minOrder')} error={f.errors.minOrder} />
        <Input label="Bắt đầu" type="date" required {...f.bind('startAt')} error={f.errors.startAt} />
        <Input label="Kết thúc" type="date" required {...f.bind('endAt')} error={f.errors.endAt} />
        <Input label="Giới hạn lượt dùng" type="number" hint="Để trống nếu không giới hạn" {...f.bind('usageLimit')} />
        <label className="checkbox" style={{ alignSelf: 'end', paddingBottom: 10 }}><input type="checkbox" checked={f.values.active} onChange={(e) => f.set('active', e.target.checked)} /> Kích hoạt</label>
      </div>
    </Modal>
  );
}

export default function Promotions() {
  const toast = useToast();
  const { data, loading, reload } = useAsync(() => promoApi.list(), []);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  if (loading) return <PageLoading />;
  return (
    <>
      <PageHeader title="Khuyến mãi" subtitle="Mã giảm giá áp dụng khi thanh toán" actions={<Button icon={Plus} onClick={() => setEdit({})}>Tạo mã</Button>} />
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Mã</th><th>Chương trình</th><th>Mức giảm</th><th>Điều kiện</th><th>Thời gian</th><th>Đã dùng</th><th>Trạng thái</th><th /></tr></thead>
          <tbody>
            {data.map((p) => {
              const [label, tone] = status(p);
              return (
                <tr key={p.id}>
                  <td><code className="bold">{p.code}</code></td>
                  <td>{p.name}</td>
                  <td>{p.type === 'PERCENT' ? `${p.value}%${p.maxDiscount ? ` (tối đa ${money(p.maxDiscount)})` : ''}` : money(p.value)}</td>
                  <td>Từ {money(p.minOrder)}</td>
                  <td className="nowrap">{dateOnly(p.startAt)} – {dateOnly(p.endAt)}</td>
                  <td>{p.usedCount}{p.usageLimit ? `/${p.usageLimit}` : ''}</td>
                  <td><Badge tone={tone}>{label}</Badge></td>
                  <td className="right nowrap">
                    <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEdit(p)} />
                    <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setDel(p)} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {edit && <PromoForm initial={edit.id ? edit : null} onClose={() => setEdit(null)} onSaved={() => { toast.success('Đã lưu khuyến mãi'); setEdit(null); reload(true); }} />}
      <ConfirmDialog open={!!del} danger title="Xóa mã?" message={`Xóa mã ${del?.code}?`} confirmText="Xóa" onClose={() => setDel(null)} onConfirm={async () => { try { await promoApi.remove(del.id); toast.success('Đã xóa'); reload(true); } catch (e) { toast.error(e); } setDel(null); }} />
    </>
  );
}
