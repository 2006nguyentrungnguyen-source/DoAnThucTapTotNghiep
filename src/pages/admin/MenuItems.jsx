import { useState } from 'react';
import { Plus, Pencil, Trash2, Upload } from 'lucide-react';
import { menuApi, categoryApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useForm } from '../../hooks/useForm';
import { useToast } from '../../store/ToastContext';
import { rules } from '../../utils/validators';
import { money } from '../../utils/format';
import { dishImage } from '../../utils/placeholder';
import { Button, ConfirmDialog, Input, Modal, PageHeader, PageLoading, Select, Textarea, Badge, SearchInput, Empty } from '../../components/ui';
import { Toggle } from '../kitchen/Availability';

const TAG_OPTS = [['signature', 'Đặc biệt'], ['spicy', 'Cay'], ['healthy', 'Healthy']];

function MenuForm({ initial, categories, onClose, onSaved }) {
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  const f = useForm(
    initial
      ? { ...initial, ingredientsText: (initial.ingredients || []).join(', ') }
      : { name: '', categoryId: categories[0]?.id || '', price: '', description: '', imageUrl: '', tags: [], ingredientsText: '', prepMinutes: 10, available: true },
    { name: [rules.required(), rules.maxLen(150)], categoryId: [rules.required('Chọn danh mục')], price: [rules.required(), rules.min(1000), rules.max(100000000), (v) => (Number(v) % 500 ? 'Giá phải là bội số của 500đ' : null)], description: [rules.maxLen(500)], ingredientsText: [(v) => { const a = String(v || '').split(',').map((x) => x.trim()).filter(Boolean); return a.length > 20 ? 'Tối đa 20 thành phần' : a.some((x) => x.length > 50) ? 'Mỗi thành phần tối đa 50 ký tự' : null; }], prepMinutes: [rules.integer(), rules.min(1), rules.max(120)] },
  );
  const onFile = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const { url } = await menuApi.uploadImage(file);
      f.set('imageUrl', url);
    } catch (e) {
      toast.error(e);
    } finally {
      setUploading(false);
    }
  };
  return (
    <Modal
      open
      size="lg"
      title={initial ? 'Sửa món' : 'Thêm món'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Hủy</Button>
          <Button
            loading={f.submitting}
            onClick={f.submit(async (v) => {
              const { ingredientsText, ...rest } = v;
              const ingredients = String(ingredientsText || '').split(',').map((x) => x.trim()).filter(Boolean);
              const body = { ...rest, ingredients, price: Number(v.price), categoryId: Number(v.categoryId), imageUrl: v.imageUrl || dishImage(v.name, Date.now() % 8) };
              initial ? await menuApi.update(initial.id, body) : await menuApi.create(body);
              onSaved();
            })}
          >
            Lưu
          </Button>
        </>
      }
    >
      <div className="menu-form-grid">
        <div className="stack">
          <img src={f.values.imageUrl || dishImage(f.values.name || 'M', 0)} alt="" style={{ width: 180, height: 180, objectFit: 'cover', borderRadius: 12 }} />
          <label className="btn btn-secondary btn-sm">
            <Upload size={15} /> {uploading ? 'Đang tải...' : 'Tải ảnh lên'}
            <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => onFile(e.target.files[0])} />
          </label>
          <span className="xs muted">PNG/JPG/WEBP, tối đa 2MB</span>
        </div>
        <div className="stack">
          <Input label="Tên món" required {...f.bind('name')} error={f.errors.name} />
          <div className="grid-2">
            <Select label="Danh mục" required {...f.bind('categoryId')} error={f.errors.categoryId} options={categories.map((c) => ({ value: c.id, label: c.name }))} />
            <Input label="Giá (đ)" required type="number" step={500} {...f.bind('price')} error={f.errors.price} />
          </div>
          <Textarea label="Mô tả" {...f.bind('description')} error={f.errors.description} />
          <Input label="Thành phần chính" placeholder="Tôm sú, Thịt ba chỉ, Bánh tráng..." hint="Ngăn cách bằng dấu phẩy, tối đa 20 thành phần" {...f.bind('ingredientsText')} error={f.errors.ingredientsText || f.errors.ingredients} />
          <div className="grid-2">
            <Input label="Thời gian chế biến (phút)" type="number" {...f.bind('prepMinutes')} error={f.errors.prepMinutes} />
            <div className="field">
              <label>Nhãn</label>
              <div className="row wrap">
                {TAG_OPTS.map(([k, l]) => (
                  <label key={k} className="checkbox small">
                    <input type="checkbox" checked={f.values.tags.includes(k)} onChange={(e) => f.set('tags', e.target.checked ? [...f.values.tags, k] : f.values.tags.filter((t) => t !== k))} /> {l}
                  </label>
                ))}
              </div>
            </div>
          </div>
          <label className="checkbox"><input type="checkbox" checked={f.values.available} onChange={(e) => f.set('available', e.target.checked)} /> Đang bán</label>
        </div>
      </div>
    </Modal>
  );
}

export default function MenuItems() {
  const toast = useToast();
  const [filter, setFilter] = useState({ q: '', categoryId: '' });
  const cats = useAsync(() => categoryApi.list(), []);
  const items = useAsync(() => menuApi.list(filter), [filter.q, filter.categoryId]);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  if (cats.loading) return <PageLoading />;
  const catName = (id) => cats.data.find((c) => c.id === id)?.name;

  return (
    <>
      <PageHeader
        title="Món ăn"
        subtitle={items.data ? `${items.data.length} món` : ''}
        actions={
          <>
            <SearchInput value={filter.q} onChange={(q) => setFilter((f) => ({ ...f, q }))} placeholder="Tìm tên món" />
            <select className="select" style={{ width: 180 }} value={filter.categoryId} onChange={(e) => setFilter((f) => ({ ...f, categoryId: e.target.value }))}>
              <option value="">Tất cả danh mục</option>
              {cats.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <Button icon={Plus} onClick={() => setEdit({})}>Thêm món</Button>
          </>
        }
      />
      {items.loading ? <PageLoading /> : !items.data.length ? <Empty title="Không có món" /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Món</th><th>Danh mục</th><th className="right">Giá</th><th>Bán 30 ngày</th><th>Nhãn</th><th>Đang bán</th><th /></tr></thead>
            <tbody>
              {items.data.map((m) => (
                <tr key={m.id}>
                  <td><div className="row"><img className="thumb" src={m.imageUrl} alt="" style={{ width: 44, height: 44 }} /><div><div className="bold">{m.name}</div><div className="xs muted" style={{ maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.ingredients?.length ? `Gồm: ${m.ingredients.join(', ')}` : m.description}</div></div></div></td>
                  <td>{catName(m.categoryId)}</td>
                  <td className="right price">{money(m.price)}</td>
                  <td>{m.soldLast30Days}</td>
                  <td><div className="row wrap">{m.tags.map((t) => <Badge key={t}>{TAG_OPTS.find((x) => x[0] === t)?.[1]}</Badge>)}</div></td>
                  <td><Toggle checked={m.available} onChange={async (v) => { try { await menuApi.setAvailability(m.id, v); items.setData((d) => d.map((x) => (x.id === m.id ? { ...x, available: v } : x))); } catch (e) { toast.error(e); } }} /></td>
                  <td className="right nowrap">
                    <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEdit(m)} />
                    <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setDel(m)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit && <MenuForm initial={edit.id ? edit : null} categories={cats.data} onClose={() => setEdit(null)} onSaved={() => { toast.success('Đã lưu món'); setEdit(null); items.reload(true); }} />}
      <ConfirmDialog open={!!del} danger title="Xóa món?" message={`Xóa "${del?.name}" khỏi thực đơn? Lịch sử đơn hàng vẫn được giữ.`} confirmText="Xóa" onClose={() => setDel(null)} onConfirm={async () => { try { await menuApi.remove(del.id); toast.success('Đã xóa'); items.reload(true); } catch (e) { toast.error(e); } setDel(null); }} />
    </>
  );
}
