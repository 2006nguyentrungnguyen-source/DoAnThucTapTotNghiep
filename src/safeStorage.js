// Một số môi trường (iframe sandbox, chế độ riêng tư) chặn localStorage/sessionStorage.
// Khi đó thay bằng bộ nhớ tạm để ứng dụng vẫn chạy (dữ liệu mất khi tải lại trang).
function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
}

for (const name of ['localStorage', 'sessionStorage']) {
  let ok = false;
  try {
    const s = window[name];
    s.setItem('__sm_test', '1');
    s.removeItem('__sm_test');
    ok = true;
  } catch {
    ok = false;
  }
  if (!ok) {
    try {
      Object.defineProperty(window, name, { value: memoryStorage(), configurable: true });
    } catch {
      /* noop */
    }
  }
}
