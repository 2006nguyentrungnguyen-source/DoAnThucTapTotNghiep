import { useState } from 'react';
import { Download, Eye } from 'lucide-react';
import { customerApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { money, dateTime } from '../../utils/format';
import { exportCSV, exportXLSX } from '../../utils/exporter';
import { Button, Modal, PageHeader, PageLoading, SearchInput, Pagination, Empty } from '../../components/ui';

export default function Customers() {
  const [params, setParams] = useState({ q: '', page: 1, pageSize: 15, sort: 'lastVisitAt' });
  const { data, loading } = useAsync(() => customerApi.list(params), [params.q, params.page, params.sort]);
  const [view, setView] = useState(null);
  const history = useAsync(() => (view ? customerApi.orders(view.id) : Promise.resolve(null)), [view?.id]);

  const cols = [
    { key: 'fullName', label: 'Họ tên' },
    { key: 'phone', label: 'Số điện thoại' },
    { key: 'visitCount', label: 'Số lần đến' },
    { key: 'totalSpent', label: 'Tổng chi tiêu (đ)' },
    { key: 'lastVisitAt', label: 'Lần gần nhất', format: dateTime },
  ];
  const exportAll = async (kind) => {
    const all = await customerApi.list({ ...params, page: 1, pageSize: 100 });
    kind === 'csv' ? exportCSV(all.data, cols, 'khach-hang.csv') : exportXLSX([{ name: 'Khách hàng', data: all.data, columns: cols }], 'khach-hang.xlsx');
  };

  return (
    <>
      <PageHeader
        title="Khách hàng"
        subtitle="Khách được ghi nhận qua số điện thoại khi quét QR"
        actions={
          <>
            <SearchInput value={params.q} onChange={(q) => setParams((p) => ({ ...p, q, page: 1 }))} placeholder="Tên hoặc SĐT" />
            <select className="select" style={{ width: 180 }} value={params.sort} onChange={(e) => setParams((p) => ({ ...p, sort: e.target.value, page: 1 }))}>
              <option value="lastVisitAt">Mới đến gần đây</option>
              <option value="totalSpent">Chi tiêu nhiều nhất</option>
              <option value="visitCount">Đến nhiều nhất</option>
            </select>
            <Button variant="secondary" icon={Download} onClick={() => exportAll('csv')}>CSV</Button>
            <Button variant="secondary" icon={Download} onClick={() => exportAll('xlsx')}>Excel</Button>
          </>
        }
      />
      {loading ? <PageLoading /> : !data.data.length ? <Empty title="Không có khách hàng" /> : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead><tr>{cols.map((c) => <th key={c.key}>{c.label}</th>)}<th /></tr></thead>
              <tbody>
                {data.data.map((c) => (
                  <tr key={c.id}>
                    <td className="bold">{c.fullName}</td>
                    <td>{c.phone}</td>
                    <td>{c.visitCount}</td>
                    <td className="price">{money(c.totalSpent)}</td>
                    <td>{dateTime(c.lastVisitAt)}</td>
                    <td><Button size="sm" variant="ghost" icon={Eye} onClick={() => setView(c)}>Lịch sử</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={data.meta} onPage={(page) => setParams((p) => ({ ...p, page }))} />
        </>
      )}
      <Modal open={!!view} size="lg" title={`Lịch sử đặt món · ${view?.fullName}`} onClose={() => setView(null)}>
        {history.loading || !history.data ? <PageLoading /> : (
          <div className="stack">
            <div className="row wrap small"><span>SĐT: <b>{history.data.customer.phone}</b></span><span>· {history.data.customer.visitCount} lần đến</span><span>· Tổng chi {money(history.data.customer.totalSpent)}</span></div>
            {history.data.sessions.map((s) => (
              <div key={s.id} className="card card-tight">
                <div className="row-between"><b>{dateTime(s.openedAt)} · Bàn {s.tableName}</b><span className="price">{money(s.total)}</span></div>
                <div className="small muted" style={{ marginTop: 4 }}>{s.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </>
  );
}
