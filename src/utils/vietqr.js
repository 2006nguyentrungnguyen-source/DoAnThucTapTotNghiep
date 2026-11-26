import { config } from '../config';

/**
 * Sinh chuỗi VietQR (chuẩn EMVCo/NAPAS 247) ngay trên trình duyệt, không cần gọi dịch vụ ngoài.
 * Ứng dụng ngân hàng quét mã này sẽ tự điền số tài khoản, số tiền và nội dung chuyển khoản.
 * Backend có thể trả về sẵn `vietqr.payload`; khi đó frontend dùng payload của backend.
 */
const tlv = (id, value) => `${id}${String(value.length).padStart(2, '0')}${value}`;

function crc16(str) {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
    crc &= 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function vietQrPayload({ amount, addInfo, bankId = config.vietqr.bankId, accountNo = config.vietqr.accountNo }) {
  const beneficiary = tlv('00', bankId) + tlv('01', accountNo);
  const merchant = tlv('00', 'A000000727') + tlv('01', beneficiary) + tlv('02', 'QRIBFTTA');
  const info = (addInfo || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').slice(0, 50);
  let s = tlv('00', '01') + tlv('01', amount ? '12' : '11') + tlv('38', merchant) + tlv('53', '704');
  if (amount) s += tlv('54', String(Math.round(amount)));
  s += tlv('58', 'VN');
  if (info) s += tlv('62', tlv('08', info));
  s += '6304';
  return s + crc16(s);
}

/** URL ảnh từ img.vietqr.io (tùy chọn, cần Internet) */
export function vietQrImageUrl({ amount, addInfo }) {
  const { bankId, accountNo, accountName, template } = config.vietqr;
  const params = new URLSearchParams({ amount: String(Math.round(amount)), addInfo: addInfo || '', accountName });
  return `https://img.vietqr.io/image/${bankId}-${accountNo}-${template}.png?${params}`;
}
