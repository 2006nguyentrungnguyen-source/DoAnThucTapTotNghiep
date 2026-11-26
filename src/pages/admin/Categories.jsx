import { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { categoryApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useForm } from '../../hooks/useForm';
import { useToast } from '../../store/ToastContext';
import { rules } from '../../utils/validators';
import { Button, ConfirmDialog, Input, Modal, PageHeader, PageLoading, Textarea, Badge, ErrorState } from '../../components/ui';

function CategoryForm({ initial, onClose, onSaved }) {
  const f = useForm(initial || { name: '', description: '', sortOrder: '', active: true }, { name: [rules.required(), rules.maxLen(100)], sortOrder: [rules.integer(), rules.min(0)] });
  return (
    <Modal
      open
      title={initial ? 'Sửa danh mục' : 'Thêm danh mục'}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Hủy</Button>
          <Button loading={f.submitting} onClick={f.submit(async (v) => { initial ? await categoryApi.update(initial.id, v) : await categoryApi.create(v); onSaved(); })}>Lưu</Button>
        </>
      }
    >
      <form className="stack" onSubmit={(e) => e.preventDefault()}>
        <Input label="Tên danh mục" required {...f.bind('name')} error={f.errors.name} />
        <Textarea label="Mô tả" {...f.bind('description')} />
        <Input label="Thứ tự hiển thị" type="number" {...f.bind('sortOrder')} error={f.errors.sortOrder} />
        <label className="checkbox"><input type="checkbox" checked={f.values.active} onChange={(e) => f.set('active', e.target.checked)} /> Hiển thị trên thực đơn</label>
      </form>
    </Modal>
  );
}

export default function Categories() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => categoryApi.list(), []);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  if (loading) return <PageLoading />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  return (
    <>
      <PageHeader title="Danh mục món" subtitle={`${data.length} danh mục`} actions={<Button icon={Plus} onClick={() => setEdit({})}>Thêm danh mục</Button>} />
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Thứ tự</th><th>Tên</th><th>Mô tả</th><th>Số món</th><th>Trạng thái</th><th /></tr></thead>
          <tbody>
            {data.map((c) => (
              <tr key={c.id}>
                <td>{c.sortOrder}</td>
                <td className="bold">{c.name}</td>
                <td className="muted">{c.description}</td>
                <td>{c.itemCount}</td>
                <td>{c.active ? <Badge tone="success">Hiển thị</Badge> : <Badge>Ẩn</Badge>}</td>
                <td className="right nowrap">
                  <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEdit(c)} />
                  <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setDel(c)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && <CategoryForm initial={edit.id ? edit : null} onClose={() => setEdit(null)} onSaved={() => { toast.success('Đã lưu danh mục'); setEdit(null); reload(true); }} />}
      <ConfirmDialog open={!!del} danger title="Xóa danh mục?" message={`Xóa "${del?.name}"? Chỉ xóa được khi danh mục không còn món.`} confirmText="Xóa" onClose={() => setDel(null)} onConfirm={async () => { try { await categoryApi.remove(del.id); toast.success('Đã xóa'); reload(true); } catch (e) { toast.error(e); } setDel(null); }} />
    </>
  );
}
