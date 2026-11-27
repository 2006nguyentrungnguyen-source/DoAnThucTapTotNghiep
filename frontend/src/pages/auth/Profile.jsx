import { authApi } from '../../api';
import { useAuth } from '../../store/AuthContext';
import { useToast } from '../../store/ToastContext';
import { useForm } from '../../hooks/useForm';
import { rules } from '../../utils/validators';
import { ROLE_LABEL } from '../../constants';
import { Button, Input, PageHeader } from '../../components/ui';

export default function Profile() {
  const { user } = useAuth();
  const toast = useToast();
  const f = useForm(
    { currentPassword: '', newPassword: '', confirm: '' },
    {
      currentPassword: [rules.required()],
      newPassword: [rules.required(), rules.password()],
      confirm: [rules.required(), (v, all) => (v !== all.newPassword ? 'Mật khẩu nhập lại không khớp' : null)],
    },
  );
  return (
    <>
      <PageHeader title="Tài khoản của tôi" subtitle={`${user.fullName} · ${ROLE_LABEL[user.role]}`} />
      <form
        className="card stack"
        style={{ maxWidth: 440 }}
        onSubmit={f.submit(async (v) => {
          await authApi.changePassword({ currentPassword: v.currentPassword, newPassword: v.newPassword });
          toast.success('Đã đổi mật khẩu');
          f.reset();
        })}
      >
        <h3>Đổi mật khẩu</h3>
        <Input label="Mật khẩu hiện tại" type="password" {...f.bind('currentPassword')} error={f.errors.currentPassword} />
        <Input label="Mật khẩu mới" type="password" {...f.bind('newPassword')} error={f.errors.newPassword} />
        <Input label="Nhập lại mật khẩu mới" type="password" {...f.bind('confirm')} error={f.errors.confirm} />
        <Button type="submit" loading={f.submitting}>
          Lưu
        </Button>
      </form>
    </>
  );
}
