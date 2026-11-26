const vnd = new Intl.NumberFormat('vi-VN');

export const money = (n) => `${vnd.format(Math.round(Number(n) || 0))}đ`;
export const num = (n) => vnd.format(Number(n) || 0);

export const pad = (n) => String(n).padStart(2, '0');

export function dateTime(v) {
  if (!v) return '';
  const d = new Date(v);
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}
export function dateOnly(v) {
  if (!v) return '';
  const d = new Date(v);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}
export function timeOnly(v) {
  if (!v) return '';
  const d = new Date(v);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export function isoDate(d = new Date()) {
  const x = new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}
export function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
export function minutesSince(v) {
  return Math.max(0, Math.floor((Date.now() - new Date(v).getTime()) / 60000));
}
export function ago(v) {
  const m = minutesSince(v);
  if (m < 1) return 'vừa xong';
  if (m < 60) return `${m} phút trước`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} giờ trước`;
  return dateTime(v);
}
export function initials(name = '') {
  const p = name.trim().split(/\s+/);
  return ((p[p.length - 1] || '')[0] || '?').toUpperCase();
}
export function stripVN(s = '') {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}

/** Nhãn nơi phục vụ: "Bàn B03" hoặc "Mang về MV002" */
export const place = (name, orderType) => (orderType === 'TAKEAWAY' || /^MV\d+/.test(name || '') ? `Mang về ${name}` : `Bàn ${name}`);
