import { useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Save } from 'lucide-react';
import { settingsApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useForm } from '../../hooks/useForm';
import { useToast } from '../../store/ToastContext';
import { setSettingsCache } from '../../hooks/useSettings';
import { rules } from '../../utils/validators';
import { stripVN, dateTime } from '../../utils/format';
import { vietQrPayload } from '../../utils/vietqr';
import { BANKS } from '../../constants';
import { Button, Input, PageHeader, PageLoading, Select } from '../../components/ui';

const toAccountName = (v) => stripVN(v).toUpperCase().replace(/[^A-Z ]/g, '').replace(/\s+/g, ' ');

export default function Settings() {
  const toast = useToast();
  const { data, loading } = useAsync(() => settingsApi.get(), []);
  const f = useForm(
    { bankId: '', accountNo: '', accountName: '', restaurantName: '', address: '', phone: '' },
    {
      bankId: [rules.required('Chọn ngân hàng')],
      accountNo: [rules.required(), rules.pattern(/^\d{6,19}$/, 'Số tài khoản gồm 6–19 chữ số')],
      accountName: [rules.required(), rules.pattern(/^[A-Z ]{3,50}$/, '3–50 ký tự, chữ in hoa không dấu')],
      restaurantName: [rules.required()],
      phone: [rules.pattern(/^[0-9 .+]{8,15}$/, 'Số điện thoại không hợp lệ')],
    },
  );
  useEffect(() => {
    if (data) f.setValues({ bankId: data.bankId, accountNo: data.accountNo, accountName: data.accountName, restaurantName: data.restaurantName, address: data.address || '', phone: data.phone || '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  if (loading) return <PageLoading />;
  const v = f.values;
  const bankName = BANKS.find(([b]) => b === v.bankId)?.[1];
  const validPreview = /^\d{6,19}$/.test(v.accountNo) && v.bankId;

  return (
    <>
      <PageHeader title="Cài đặt thanh toán" subtitle="Tài khoản ngân hàng nhận tiền chuyển khoản và thông tin in trên hóa đơn" />
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <form
          className="card stack"
          noValidate
          onSubmit={f.submit(async (val) => {
            const saved = await settingsApi.update(val);
            setSettingsCache(saved);
            toast.success('Đã lưu cài đặt. Mã QR mới áp dụng cho các giao dịch từ bây giờ.');
          })}
        >
          <h3>Tài khoản nhận tiền</h3>
          <Select label="Ngân hàng" required placeholder="-- Chọn ngân hàng --" {...f.bind('bankId')} error={f.errors.bankId} options={BANKS.map(([value, label]) => ({ value, label: `${label} (${value})` }))} />
          <Input label="Số tài khoản" required inputMode="numeric" {...f.bind('accountNo')} onChange={(e) => f.set('accountNo', e.target.value.replace(/\D/g, ''))} error={f.errors.accountNo} />
          <Input label="Tên chủ tài khoản" required hint="Chữ in hoa không dấu, đúng như trên ứng dụng ngân hàng" {...f.bind('accountName')} onChange={(e) => f.set('accountName', toAccountName(e.target.value))} error={f.errors.accountName} />
          <div className="divider" />
          <h3>Thông tin in trên hóa đơn</h3>
          <Input label="Tên nhà hàng" required {...f.bind('restaurantName')} error={f.errors.restaurantName} />
          <Input label="Địa chỉ" {...f.bind('address')} />
          <Input label="Số điện thoại" {...f.bind('phone')} error={f.errors.phone} />
          <Button type="submit" icon={Save} loading={f.submitting}>
            Lưu cài đặt
          </Button>
          {data?.updatedAt && (
            <span className="xs muted">
              Cập nhật lần cuối {dateTime(data.updatedAt)} bởi {data.updatedBy}
            </span>
          )}
        </form>
        <div className="card stack" style={{ alignItems: 'center', textAlign: 'center' }}>
          <h3>Xem trước mã QR trên phiếu</h3>
          <p className="small muted">Mẫu cho hóa đơn 100.000đ. Hãy quét thử bằng ứng dụng ngân hàng để chắc tên và số tài khoản đúng.</p>
          {validPreview ? (
            <div style={{ background: '#fff', padding: 12, borderRadius: 12, border: '1px solid var(--line)', color: '#000' }}>
              <QRCodeSVG value={vietQrPayload({ amount: 100000, addInfo: 'SMARTMENU HD000000', bankId: v.bankId, accountNo: v.accountNo })} size={200} level="M" includeMargin />
              <div className="xs">
                {bankName} · STK {v.accountNo}
              </div>
              <div className="xs bold">{v.accountName}</div>
            </div>
          ) : (
            <p className="small muted">Nhập ngân hàng và số tài khoản để xem mã.</p>
          )}
        </div>
      </div>
    </>
  );
}
