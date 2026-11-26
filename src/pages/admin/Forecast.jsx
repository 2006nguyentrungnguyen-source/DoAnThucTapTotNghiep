import { useState } from 'react';
import { ResponsiveContainer, ComposedChart, Line, Area, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import { reportApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { money, num, dateOnly } from '../../utils/format';
import { exportXLSX } from '../../utils/exporter';
import { Button, PageHeader, PageLoading, StatCard, ErrorState } from '../../components/ui';
import { TrendingUp, Users, FileSpreadsheet } from 'lucide-react';

const short = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}tr` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : v);
const DOW = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

function merge(history, forecast, key) {
  const h = history.slice(-21).map((x) => ({ date: x.date, actual: x[key] }));
  const last = h[h.length - 1];
  const f = forecast.map((x) => ({ date: x.date, forecast: x[key], band: [x.low, x.high] }));
  if (last) f.unshift({ date: last.date, forecast: last.actual, band: [last.actual, last.actual] });
  const map = {};
  [...h, ...f].forEach((r) => (map[r.date] = { ...map[r.date], ...r }));
  return Object.values(map);
}

export default function Forecast() {
  const [days, setDays] = useState(7);
  const { data, loading, error, reload } = useAsync(() => reportApi.forecast({ days }), [days]);
  if (loading) return <PageLoading />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const revTotal = data.revenue.reduce((a, x) => a + x.revenue, 0);
  const guestTotal = data.guests.reduce((a, x) => a + x.guests, 0);
  const busiest = [...data.guests].sort((a, b) => b.guests - a.guests)[0];
  const tooltip = { contentStyle: { background: 'var(--surface-200)', border: '1px solid var(--line)', borderRadius: 8 } };

  const Chart = ({ k, fmt }) => (
    <div style={{ height: 300 }}>
      <ResponsiveContainer>
        <ComposedChart data={merge(data.history, data[k === 'revenue' ? 'revenue' : 'guests'], k)}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="date" tickFormatter={(d) => d.slice(5).split('-').reverse().join('/')} tick={{ fontSize: 12, fill: 'var(--ink-muted)' }} />
          <YAxis tickFormatter={short} width={48} tick={{ fontSize: 12, fill: 'var(--ink-muted)' }} />
          <Tooltip {...tooltip} labelFormatter={dateOnly} formatter={(v, n) => [Array.isArray(v) ? `${fmt(v[0])} – ${fmt(v[1])}` : fmt(v), n]} />
          <Legend />
          <Area dataKey="band" name="Khoảng tin cậy 80%" stroke="none" fill="var(--brand)" fillOpacity={0.12} />
          <Line dataKey="actual" name="Thực tế" stroke="var(--ink)" strokeWidth={2} dot={false} />
          <Line dataKey="forecast" name="Dự báo" stroke="var(--brand)" strokeWidth={2} strokeDasharray="6 4" dot={{ r: 3 }} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );

  return (
    <>
      <PageHeader
        title="Dự báo doanh thu & lượng khách"
        subtitle={`Phương pháp: ${data.method}`}
        actions={
          <>
            {[7, 14, 30].map((d) => (
              <Button key={d} size="sm" variant={days === d ? 'primary' : 'secondary'} onClick={() => setDays(d)}>
                {d} ngày
              </Button>
            ))}
            <Button
              size="sm"
              variant="secondary"
              icon={FileSpreadsheet}
              onClick={() =>
                exportXLSX(
                  [
                    { name: 'Dự báo doanh thu', data: data.revenue, columns: [{ key: 'date', label: 'Ngày' }, { key: 'revenue', label: 'Dự báo (đ)' }, { key: 'low', label: 'Thấp' }, { key: 'high', label: 'Cao' }] },
                    { name: 'Dự báo lượng khách', data: data.guests, columns: [{ key: 'date', label: 'Ngày' }, { key: 'guests', label: 'Dự báo' }, { key: 'low', label: 'Thấp' }, { key: 'high', label: 'Cao' }] },
                  ],
                  `du-bao-${days}-ngay.xlsx`,
                )
              }
            >
              Excel
            </Button>
          </>
        }
      />
      <div className="grid-3">
        <StatCard label={`Doanh thu dự kiến ${days} ngày`} value={money(revTotal)} icon={TrendingUp} />
        <StatCard label={`Lượt khách dự kiến ${days} ngày`} value={num(guestTotal)} icon={Users} />
        <StatCard label="Ngày đông nhất" value={busiest ? `${DOW[new Date(busiest.date).getDay()]} ${dateOnly(busiest.date).slice(0, 5)}` : '—'} hint={busiest ? `~${busiest.guests} khách, nên tăng ca phục vụ` : ''} />
      </div>
      <div className="card" style={{ marginTop: 20 }}>
        <h3 style={{ marginBottom: 12 }}>Doanh thu</h3>
        <Chart k="revenue" fmt={money} />
      </div>
      <div className="card" style={{ marginTop: 20 }}>
        <h3 style={{ marginBottom: 12 }}>Lượt khách</h3>
        <Chart k="guests" fmt={(v) => `${Math.round(v)} khách`} />
      </div>
    </>
  );
}
