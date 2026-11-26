import { useEffect, useState } from 'react';
import { settingsApi } from '../api';
import { config } from '../config';

const fallback = {
  restaurantName: config.restaurantName,
  address: config.restaurantAddress,
  phone: config.restaurantPhone,
  bankId: config.vietqr.bankId,
  accountNo: config.vietqr.accountNo,
  accountName: config.vietqr.accountName,
};
let cached = null;
const listeners = new Set();

export function setSettingsCache(v) {
  cached = v;
  listeners.forEach((fn) => fn(v));
}

/** Cài đặt nhà hàng + tài khoản nhận tiền (dùng cho hóa đơn, mã QR) */
export function useSettings() {
  const [s, setS] = useState(cached || fallback);
  useEffect(() => {
    listeners.add(setS);
    if (!cached) settingsApi.get().then(setSettingsCache).catch(() => {});
    return () => listeners.delete(setS);
  }, []);
  return s;
}
