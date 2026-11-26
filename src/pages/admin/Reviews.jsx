import { useState } from 'react';
import { Download } from 'lucide-react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { reviewApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { dateTime, dateOnly } from '../../utils/format';
import { exportCSV } from '../../utils/exporter';
import { Button, PageHeader, PageLoading, Stars, Pagination, SearchInput, StatCard, Empty } from '../../components/ui';

export default function Reviews() {
  const stats = useAsync(() => reviewApi.stats(), []);
  const [params, setParams] = useState({ rating: '', q: '', page: 1, pageSize: 10 });
  const list = useAsync(() => reviewApi.list(params), [params.rating, params.q, params.page]);
  if (stats.loading) return <PageLoading />;
  const s = stats.data;
  const max = Math.max(1, ...s.distribution.map((d) => d.count));

  return (
    <>
      <PageHeader title="Đánh giá của khách" subtitle={`${s.total} đánh giá`} actions={<Button variant="secondary" icon={Download} onClick={async () => { const all = await reviewApi.list({ ...params, page: 1, pageSize: 100 }); exportCSV(all.data, [{ key: 'createdAt', label: 'Thời gian', format: dateTime }, { key: 'customerName', label: 'Khách' }, { key: 'tableName', label: 'Bàn' }, { key: 'rating', label: 'Chung' }, { key: 'foodRating', label: 'Món ăn' }, { key: 'serviceRating', label: 'Phục vụ' }, { key: 'comment', label: 'Nhận xét' }], 'danh-gia.csv'); }}>CSV</Button>} />
      <div className="grid-4">
        <StatCard label="Điểm trung bình" value={`${s.avgRating}/5`} />
        <StatCard label="Món ăn" value={`${s.avgFood}/5`} />
        <StatCard label="Phục vụ" value={`${s.avgService}/5`} />
        <div className="card card-tight stack" style={{ gap: 4 }}>
          {s.distribution.map((d) => (
            <button key={d.star} className="row small" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontWeight: params.rating == d.star ? 800 : 400 }} onClick={() => setParams((p) => ({ ...p, rating: p.rating == d.star ? '' : d.star, page: 1 }))}>
              <span style={{ width: 28 }}>{d.star}★</span>
              <span style={{ flex: 1, height: 8, background: 'var(--surface-300)', borderRadius: 4 }}><span style={{ display: 'block', height: 8, width: `${(d.count / max) * 100}%`, background: 'var(--saffron)', borderRadius: 4 }} /></span>
              <span style={{ width: 32, textAlign: 'right' }}>{d.count}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="card" style={{ marginTop: 20 }}>
        <h3 style={{ marginBottom: 12 }}>Điểm trung bình theo tuần</h3>
        <div style={{ height: 220 }}>
          <ResponsiveContainer>
            <LineChart data={s.trend}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis dataKey="week" tickFormatter={(d) => dateOnly(d).slice(0, 5)} tick={{ fontSize: 12, fill: 'var(--ink-muted)' }} />
              <YAxis domain={[1, 5]} width={28} tick={{ fontSize: 12, fill: 'var(--ink-muted)' }} />
              <Tooltip labelFormatter={(d) => `Tuần ${dateOnly(d)}`} formatter={(v) => [v, 'Điểm TB']} contentStyle={{ background: 'var(--surface-200)', border: '1px solid var(--line)', borderRadius: 8 }} />
              <Line dataKey="avg" stroke="var(--saffron)" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="row-between" style={{ margin: '20px 0 12px' }}>
        <h3>Nhận xét {params.rating && `· ${params.rating} sao`}</h3>
        <SearchInput value={params.q} onChange={(q) => setParams((p) => ({ ...p, q, page: 1 }))} placeholder="Tìm trong nhận xét" />
      </div>
      {list.loading ? <PageLoading /> : !list.data.data.length ? <Empty /> : (
        <div className="stack">
          {list.data.data.map((r) => (
            <div key={r.id} className="card card-tight">
              <div className="row-between"><div><b>{r.customerName}</b> <span className="muted small">· Bàn {r.tableName} · {dateTime(r.createdAt)}</span></div><Stars value={r.rating} size={16} /></div>
              <p style={{ marginTop: 6 }}>{r.comment || <span className="muted">(Không có nhận xét)</span>}</p>
              <div className="xs muted" style={{ marginTop: 4 }}>Món ăn {r.foodRating}/5 · Phục vụ {r.serviceRating}/5</div>
            </div>
          ))}
          <Pagination meta={list.data.meta} onPage={(page) => setParams((p) => ({ ...p, page }))} />
        </div>
      )}
    </>
  );
}
