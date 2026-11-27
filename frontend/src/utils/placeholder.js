// Ảnh minh họa tạm cho món chưa có ảnh (SVG data URI, không cần mạng)
const PALETTE = ['#B4471F', '#2F6B4F', '#E0A526', '#8F3515', '#1F5FA8', '#6B4E9B', '#C2410C', '#4D7C0F'];

export function dishImage(name, i = 0) {
  const bg = PALETTE[i % PALETTE.length];
  const letter = name.trim()[0].toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320"><rect width="320" height="320" fill="${bg}"/><circle cx="160" cy="176" r="96" fill="#FAF7F2" opacity=".18"/><circle cx="160" cy="176" r="70" fill="none" stroke="#FAF7F2" stroke-width="10" opacity=".55"/><text x="160" y="204" text-anchor="middle" font-family="Be Vietnam Pro,Arial,sans-serif" font-size="88" font-weight="800" fill="#FAF7F2">${letter}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

