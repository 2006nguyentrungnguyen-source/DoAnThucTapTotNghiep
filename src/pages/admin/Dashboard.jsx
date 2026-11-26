import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, Receipt, Users, Star, Download, FileSpreadsheet } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, BarChart, Bar } from 'recharts';
import { reportApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { money, num, isoDate, addDays, dateOnly } from '../../utils/format';
import { exportCSV, exportXLSX } from '../../utils/exporter';
import { Button, PageHeader, StatCard, PageLoading, Input } from '../../components/ui';

const PRESETS = [
  ['Hôm nay', 0],
  ['7 ngày', 6],
  ['30 ngày', 29],
];
const short = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}tr` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : v);
const DOW = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export default function Dashboard() {
  const [range, setRange] = useState({ from: isoDate(addDays(new Date(), -29)), to: isoDate() });
  const params = range;
  const summary = useAsync(() => reportApi.summary(params), [range]);
  const revenue = useAsync(() => reportApi.revenue(params), [range]);
  const top = useAsync(() => reportApi.topItems({ ...params, limit: 10 }), [range]);
  const peak = useAsync(() => reportApi.peakHours(params), [range]);

  const revCols = [
    { key: 'date', label: 'Ngày' },
    { key: 'revenue', label: 'Doanh thu (đ)' },
    { key: 'orders', label: 'Số hóa đơn' },
    { key: 'guests', label: 'Lượt khách' },
  ];
  const topCols = [
    { key: 'name', label: 'Món' },
    { key: 'quantity', label: 'Số lượng' },
    { key: 'revenue', label: 'Doanh thu (đ)' },
  ];
  const peakCols = [
    { key: 'hour', label: 'Giờ', format: (h) => `${h}:00` },
    { key: 'sessions', label: 'Lượt bàn' },
    { key: 'guests', label: 'Lượt khách' },
  ];
  const exportAll = () =>
    exportXLSX(
      [
        { name: 'Doanh thu theo ngày', data: revenue.data || [], columns: revCols },
        { name: 'Món bán chạy', data: top.data || [], columns: topCols },
        { name: 'Giờ cao điểm', data: peak.data?.hours || [], columns: peakCols },
      ],
      `bao-cao_${range.from}_${range.to}.xlsx`,
    );

  const s = summary.data;
  const maxHeat = Math.max(1, ...(peak.data?.heatmap || []).flatMap((d) => d.hours));

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`Từ ${dateOnly(range.from)} đến ${dateOnly(range.to)}`}
        actions={
          <>
            {PRESETS.map(([l, d]) => (
              <Button key={l} size="sm" variant={range.from === isoDate(addDays(new Date(), -d)) && range.to === isoDate() ? 'primary' : 'secondary'} onClick={() => setRange({ from: isoDate(addDays(new Date(), -d)), to: isoDate() })}>
                {l}
              </Button>
            ))}
            <Input type="date" value={range.from} max={range.to} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} />
            <Input type="date" value={range.to} min={range.from} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} />
            <Button size="sm" variant="secondary" icon={Download} onClick={() => exportCSV(revenue.data || [], revCols, `doanh-thu_${range.from}_${range.to}.csv`)}>
              CSV
            </Button>
            <Button size="sm" icon={FileSpreadsheet} onClick={exportAll}>
              Excel
            </Button>
          </>
        }
      />
      {summary.loading ? (
        <PageLoading />
      ) : (
        <div className="grid-4">
          <StatCard label="Doanh thu" value={money(s.revenue)} delta={s.change.revenue} icon={Banknote} />
          <StatCard label="Số hóa đơn" value={num(s.bills)} delta={s.change.bills} icon={Receipt} />
          <StatCard label="Lượt khách" value={num(s.guests)} delta={s.change.guests} icon={Users} />
          <StatCard label="Giá trị TB/hóa đơn" value={money(s.avgBill)} icon={Star} hint={s.avgRating ? `Đánh giá TB ${s.avgRating}/5 · ${s.activeTables} bàn đang phục vụ` : `${s.activeTables} bàn đang phục vụ`} />
        </div>
      )}

      <div className="card" style={{ marginTop: 20 }}>
        <div className="card-header">
          <h3>Doanh thu theo ngày</h3>
          <Link to="/admin/forecast" className="small">
            Xem dự báo →
          </Link>
        </div>
        <div style={{ height: 300 }}>
          <ResponsiveContainer>
            <AreaChart data={revenue.data || []} margin={{ left: 0, right: 8, top: 8 }}>
              <defs>
                <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="var(--brand)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={(d) => d.slice(5).split('-').reverse().join('/')} tick={{ fontSize: 12, fill: 'var(--ink-muted)' }} />
              <YAxis tickFormatter={short} tick={{ fontSize: 12, fill: 'var(--ink-muted)' }} width={48} />
              <Tooltip formatter={(v, n) => [n === 'revenue' ? money(v) : v, n === 'revenue' ? 'Doanh thu' : n]} labelFormatter={dateOnly} contentStyle={{ background: 'var(--surface-200)', border: '1px solid var(--line)', borderRadius: 8 }} />
              <Area type="monotone" dataKey="revenue" stroke="var(--brand)" strokeWidth={2} fill="url(#rev)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid-2" style={{ marginTop: 20 }}>
        <div className="card">
          <div className="card-header">
            <h3>Món bán chạy</h3>
            <Button size="sm" variant="ghost" icon={Download} onClick={() => exportCSV(top.data || [], topCols, 'mon-ban-chay.csv')} />
          </div>
          <div style={{ height: 340 }}>
            <ResponsiveContainer>
              <BarChart data={top.data || []} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid stroke="var(--line)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 12, fill: 'var(--ink-muted)' }} />
                <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 12, fill: 'var(--ink)' }} />
                <Tooltip formatter={(v, n) => [n === 'quantity' ? `${v} phần` : money(v), n === 'quantity' ? 'Số lượng' : 'Doanh thu']} contentStyle={{ background: 'var(--surface-200)', border: '1px solid var(--line)', borderRadius: 8 }} />
                <Bar dataKey="quantity" fill="var(--accent)" radius={[0, 4, 4, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3>Giờ cao điểm</h3>
          </div>
          <div style={{ height: 200 }}>
            <ResponsiveContainer>
              <BarChart data={peak.data?.hours || []}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="hour" tickFormatter={(h) => `${h}h`} tick={{ fontSize: 12, fill: 'var(--ink-muted)' }} />
                <YAxis tick={{ fontSize: 12, fill: 'var(--ink-muted)' }} width={32} />
                <Tooltip formatter={(v, n) => [v, n === 'sessions' ? 'Lượt bàn' : 'Lượt khách']} labelFormatter={(h) => `${h}:00 – ${h}:59`} contentStyle={{ background: 'var(--surface-200)', border: '1px solid var(--line)', borderRadius: 8 }} />
                <Bar dataKey="sessions" fill="var(--saffron)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="small bold" style={{ margin: '12px 0 6px' }}>
            Mật độ theo thứ × giờ
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '28px repeat(15, 1fr)', gap: 2, fontSize: 10 }}>
            <span />
            {Array.from({ length: 15 }, (_, i) => (
              <span key={i} className="muted center">
                {i + 9}
              </span>
            ))}
            {(peak.data?.heatmap || []).map((d) => (
              <Fragment key={d.dow}>
                <span className="muted">
                  {DOW[d.dow]}
                </span>
                {d.hours.slice(9, 24).map((v, h) => (
                  <span key={`${d.dow}-${h}`} title={`${DOW[d.dow]} ${h + 9}h: ${v} lượt`} style={{ height: 16, borderRadius: 3, background: v ? `color-mix(in srgb, var(--brand) ${Math.round((v / maxHeat) * 100)}%, var(--surface-300))` : 'var(--surface-300)' }} />
                ))}
              </Fragment>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
