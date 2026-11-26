import { useState } from 'react';
import { Plus, Pencil, Trash2, KeyRound, Lock, Unlock } from 'lucide-react';
import { userApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useForm } from '../../hooks/useForm';
import { useToast } from '../../store/ToastContext';
import { useAuth } from '../../store/AuthContext';
import { rules } from '../../utils/validators';
import { dateTime } from '../../utils/format';
import { ROLE_LABEL } from '../../constants';
import { Button, ConfirmDialog, Input, Modal, PageHeader, PageLoading, Select, Badge, SearchInput } from '../../components/ui';

const ROLE_OPTS = Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label }));

function StaffForm({ initial, onClose, onSaved }) {
  const isNew = !initial;
  const f = useForm(initial || { username: '', password: '', fullName: '', phone: '', email: '', role: 'WAITER' }, {
    ...(isNew ? { username: [rules.required(), rules.username()], password: [rules.required(), rules.password()] } : {}),
    fullName: [rules.required(), rules.maxLen(100)],
    phone: [rules.phoneVN()],
    email: [rules.email()],
    role: [rules.required()],
  });
  return (
    <Modal open title={isNew ? 'Thêm nhân viên' : `Sửa: ${initial.username}`} onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Hủy</Button><Button loading={f.submitting} onClick={f.submit(async (v) => { isNew ? await userApi.create(v) : await userApi.update(initial.id, v); onSaved(); })}>Lưu</Button></>}>
      <div className="stack">
        {isNew && (
          <div className="grid-2">
            <Input label="Tên đăng nhập" required autoComplete="off" {...f.bind('username')} onChange={(e) => f.set('username', e.target.value.toLowerCase())} error={f.errors.username} />
            <Input label="Mật khẩu" type="password" required autoComplete="new-password" {...f.bind('password')} error={f.errors.password} />
          </div>
        )}
        <Input label="Họ tên" required {...f.bind('fullName')} error={f.errors.fullName} />
        <div className="grid-2">
          <Input label="Số điện thoại" {...f.bind('phone')} error={f.errors.phone} />
          <Input label="Email" type="email" {...f.bind('email')} error={f.errors.email} />
        </div>
        <Select label="Vai trò" required {...f.bind('role')} options={ROLE_OPTS} error={f.errors.role} />
      </div>
    </Modal>
  );
}

export default function Staff() {
  const toast = useToast();
  const { user: me } = useAuth();
  const [filter, setFilter] = useState({ q: '', role: '' });
  const { data, loading, reload } = useAsync(() => userApi.list(filter), [filter.q, filter.role]);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [temp, setTemp] = useState(null);

  const act = async (fn, msg) => {
    try {
      const r = await fn();
      toast.success(msg);
      reload(true);
      return r;
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <>
      <PageHeader
        title="Nhân viên"
        subtitle="Tài khoản đăng nhập và phân quyền theo vai trò"
        actions={
          <>
            <SearchInput value={filter.q} onChange={(q) => setFilter((f) => ({ ...f, q }))} placeholder="Tên, SĐT, username" />
            <select className="select" style={{ width: 160 }} value={filter.role} onChange={(e) => setFilter((f) => ({ ...f, role: e.target.value }))}>
              <option value="">Tất cả vai trò</option>
              {ROLE_OPTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <Button icon={Plus} onClick={() => setEdit({})}>Thêm nhân viên</Button>
          </>
        }
      />
      {loading ? <PageLoading /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Họ tên</th><th>Username</th><th>Vai trò</th><th>Liên hệ</th><th>Đăng nhập gần nhất</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>
              {data.map((u) => (
                <tr key={u.id}>
                  <td className="bold">{u.fullName} {u.id === me.id && <Badge tone="info">Bạn</Badge>}</td>
                  <td><code>{u.username}</code></td>
                  <td><Badge tone={u.role === 'ADMIN' ? 'brand' : 'default'}>{ROLE_LABEL[u.role]}</Badge></td>
                  <td className="small">{u.phone}<br /><span className="muted">{u.email}</span></td>
                  <td className="small">{u.lastLoginAt ? dateTime(u.lastLoginAt) : '—'}</td>
                  <td>{u.active ? <Badge tone="success">Hoạt động</Badge> : <Badge tone="danger">Đã khóa</Badge>}</td>
                  <td className="right nowrap">
                    <Button size="sm" variant="ghost" icon={Pencil} title="Sửa" onClick={() => setEdit(u)} />
                    <Button size="sm" variant="ghost" icon={KeyRound} title="Đặt lại mật khẩu" onClick={async () => { const r = await act(() => userApi.resetPassword(u.id), 'Đã đặt lại mật khẩu'); if (r) setTemp({ user: u, password: r.temporaryPassword }); }} />
                    <Button size="sm" variant="ghost" icon={u.active ? Lock : Unlock} title={u.active ? 'Khóa' : 'Mở khóa'} disabled={u.id === me.id} onClick={() => act(() => userApi.setActive(u.id, !u.active), u.active ? 'Đã khóa tài khoản' : 'Đã mở khóa')} />
                    <Button size="sm" variant="ghost" icon={Trash2} title="Xóa" disabled={u.id === me.id} onClick={() => setDel(u)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit && <StaffForm initial={edit.id ? edit : null} onClose={() => setEdit(null)} onSaved={() => { toast.success('Đã lưu'); setEdit(null); reload(true); }} />}
      <Modal open={!!temp} title="Mật khẩu tạm thời" onClose={() => setTemp(null)} footer={<Button onClick={() => setTemp(null)}>Đã ghi lại</Button>}>
        <p>Gửi mật khẩu này cho <b>{temp?.user.fullName}</b>. Nhân viên nên đổi mật khẩu sau khi đăng nhập.</p>
        <div className="card card-tight center" style={{ marginTop: 12, fontSize: 22, fontWeight: 800, letterSpacing: 2 }}><code>{temp?.password}</code></div>
      </Modal>
      <ConfirmDialog open={!!del} danger title="Xóa nhân viên?" message={`Xóa tài khoản ${del?.username}? Nên dùng "Khóa" nếu chỉ muốn tạm ngưng.`} confirmText="Xóa" onClose={() => setDel(null)} onConfirm={async () => { await act(() => userApi.remove(del.id), 'Đã xóa'); setDel(null); }} />
    </>
  );
}
