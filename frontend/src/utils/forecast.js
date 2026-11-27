/** Hồi quy tuyến tính + hệ số mùa vụ theo thứ trong tuần. Dùng ở mock; backend nên tính phía server. */
export function forecastSeries(history, days = 7, key = 'revenue') {
  const n = history.length;
  if (!n) return [];
  const ys = history.map((h) => Number(h[key]) || 0);
  const xs = ys.map((_, i) => i);
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  xs.forEach((x, i) => {
    num += (x - mx) * (ys[i] - my);
    den += (x - mx) ** 2;
  });
  const slope = den ? num / den : 0;
  const intercept = my - slope * mx;

  const dowSum = Array(7).fill(0);
  const dowCnt = Array(7).fill(0);
  history.forEach((h, i) => {
    const base = intercept + slope * i || 1;
    const d = new Date(h.date).getDay();
    dowSum[d] += ys[i] / base;
    dowCnt[d] += 1;
  });
  const season = dowSum.map((s, i) => (dowCnt[i] ? s / dowCnt[i] : 1));

  const residuals = ys.map((y, i) => y - (intercept + slope * i) * season[new Date(history[i].date).getDay()]);
  const sd = Math.sqrt(residuals.reduce((a, r) => a + r * r, 0) / Math.max(1, n - 2));

  const last = new Date(history[n - 1].date);
  return Array.from({ length: days }, (_, k) => {
    const d = new Date(last);
    d.setDate(d.getDate() + k + 1);
    const v = Math.max(0, (intercept + slope * (n + k)) * season[d.getDay()]);
    return {
      date: d.toISOString().slice(0, 10),
      [key]: Math.round(v),
      low: Math.max(0, Math.round(v - 1.28 * sd)),
      high: Math.round(v + 1.28 * sd),
    };
  });
}
