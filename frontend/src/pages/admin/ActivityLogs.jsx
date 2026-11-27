import { useState } from 'react';
import { Download } from 'lucide-react';
import { logApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { dateTime } from '../../utils/format';
import { exportCSV } from '../../utils/exporter';
import { Button, PageHeader, PageLoading, Pagination, SearchInput, Badge, Empty } from '../../components/ui';

const ACTIONS = { LOGIN: ['Đăng nhập', 'info'], LOGOUT: ['Đăng xuất', 'default'], CREATE: ['Tạo', 'success'], UPDATE: ['Cập nhật', 'warning'], DELETE: ['Xóa', 'danger'], PAYMENT: ['Thanh toán', 'brand'] };

export default function ActivityLogs() {
  const [params, setParams] = useState({ q: '', action: '', page: 1, pageSize: 20 });
  const { data, loading } = useAsync(() => logApi.list(params), [params.q, params.action, params.page]);
  const cols = [
    { key: 'createdAt', label: 'Thời gian', format: dateTime },
    { key: 'username', label: 'Người thực hiện' },
    { key: 'action', label: 'Hành động' },
    { key: 'entity', label: 'Đối tượng' },
    { key: 'detail', label: 'Chi tiết' },
    { key: 'ip', label: 'IP' },
  ];
  return (
    <>
      <PageHeader
        title="Nhật ký hoạt động"
        subtitle="Ghi lại thao tác quan trọng của nhân viên và khách"
        actions={
          <>
            <SearchInput value={params.q} onChange={(q) => setParams((p) => ({ ...p, q, page: 1 }))} placeholder="Tìm người dùng, nội dung" />
            <select className="select" style={{ width: 160 }} value={params.action} onChange={(e) => setParams((p) => ({ ...p, action: e.target.value, page: 1 }))}>
              <option value="">Tất cả hành động</option>
              {Object.entries(ACTIONS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <Button variant="secondary" icon={Download} onClick={async () => { const all = await logApi.list({ ...params, page: 1, pageSize: 100 }); exportCSV(all.data, cols, 'nhat-ky.csv'); }}>CSV</Button>
          </>
        }
      />
      {loading ? <PageLoading /> : !data.data.length ? <Empty /> : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead><tr>{cols.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
              <tbody>
                {data.data.map((l) => (
                  <tr key={l.id}>
                    <td className="nowrap">{dateTime(l.createdAt)}</td>
                    <td><code>{l.username}</code></td>
                    <td><Badge tone={ACTIONS[l.action]?.[1]}>{ACTIONS[l.action]?.[0] || l.action}</Badge></td>
                    <td>{l.entity}{l.entityId ? ` #${l.entityId}` : ''}</td>
                    <td>{l.detail}</td>
                    <td className="muted small">{l.ip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={data.meta} onPage={(page) => setParams((p) => ({ ...p, page }))} />
        </>
      )}
    </>
  );
}
