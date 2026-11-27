import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flame, Plus, ShoppingBag } from 'lucide-react';
import { publicApi } from '../../api';
import { useAsync } from '../../hooks/useAsync';
import { useRealtime } from '../../hooks/useRealtime';
import { useGuest } from '../../store/GuestContext';
import { useToast } from '../../store/ToastContext';
import { money, stripVN } from '../../utils/format';
import { Badge, Button, ErrorState, PageLoading, SearchInput, Empty } from '../../components/ui';
import DishModal, { TAGS } from './DishModal';

function DishRow({ it, rank, onOpen, onQuickAdd }) {
  return (
    <div className={`dish ${it.available ? '' : 'soldout'}`} onClick={() => onOpen(it)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen(it)}>
      <div style={{ position: 'relative', flex: 'none' }}>
        <img src={it.imageUrl} alt={it.name} loading="lazy" />
        {rank && (
          <span className="badge badge-brand" style={{ position: 'absolute', top: 6, left: 6 }}>
            #{rank}
          </span>
        )}
      </div>
      <div className="dish-body">
        <div className="dish-name">{it.name}</div>
        <div className="dish-desc">{it.description}</div>
        {it.ingredients?.length > 0 && <div className="dish-ing">Gồm: {it.ingredients.join(', ')}</div>}
        <div className="row wrap">
          {it.tags?.map((t) => TAGS[t] && <Badge key={t} tone={TAGS[t][1]}>{TAGS[t][0]}</Badge>)}
          {!it.available && <Badge tone="danger">Hết món</Badge>}
          {rank && <span className="xs muted">{it.soldLast30Days} phần/30 ngày</span>}
        </div>
        <div className="row-between" style={{ marginTop: 'auto' }}>
          <span className="price">{money(it.price)}</span>
          {it.available && (
            <Button
              size="sm"
              icon={Plus}
              aria-label={`Thêm ${it.name}`}
              onClick={(e) => {
                e.stopPropagation();
                onQuickAdd(it);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default function MenuPage() {
  const { add, totals } = useGuest();
  const toast = useToast();
  const navigate = useNavigate();
  const menu = useAsync(() => publicApi.menu(), []);
  const best = useAsync(() => publicApi.bestSellers(8), []);
  const [q, setQ] = useState('');
  const [active, setActive] = useState('best');
  const [picked, setPicked] = useState(null);

  useRealtime({
    'menu_item.updated': (m) => {
      menu.setData((d) => d && { ...d, items: d.items.map((x) => (x.id === m.id ? { ...x, ...m } : x)) });
      best.setData((d) => d && d.map((x) => (x.id === m.id ? { ...x, ...m } : x)));
    },
  });

  const categories = useMemo(() => (menu.data ? menu.data.categories.filter((c) => menu.data.items.some((i) => i.categoryId === c.id)) : []), [menu.data]);

  // Chỉ hiện món của mục đang chọn; khi tìm kiếm thì tìm trên toàn bộ thực đơn
  const view = useMemo(() => {
    if (!menu.data) return { title: '', items: [] };
    if (q.trim()) {
      const k = stripVN(q);
      return { title: `Kết quả cho "${q.trim()}"`, items: menu.data.items.filter((i) => stripVN(`${i.name} ${(i.ingredients || []).join(' ')}`).includes(k)) };
    }
    if (active === 'best') return { title: 'Bán chạy', items: best.data || [], ranked: true };
    const c = categories.find((x) => x.id === active);
    return { title: c?.name || '', subtitle: c?.description, items: menu.data.items.filter((i) => i.categoryId === active) };
  }, [menu.data, best.data, categories, active, q]);

  if (menu.loading) return <PageLoading />;
  if (menu.error) return <ErrorState error={menu.error} onRetry={menu.reload} />;

  const choose = (id) => {
    setActive(id);
    setQ('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const quickAdd = (item) => {
    add(item, 1, '');
    toast.success(`Đã thêm ${item.name}`);
  };

  return (
    <div className="cust-body" style={{ paddingTop: 12 }}>
      <div className="stack" style={{ position: 'sticky', top: 61, zIndex: 20, background: 'var(--surface-100)', paddingBottom: 8 }}>
        <SearchInput value={q} onChange={setQ} placeholder="Tìm món hoặc nguyên liệu: phở, tôm..." />
        <div className="chips" role="tablist" aria-label="Phân loại món">
          <button role="tab" aria-selected={!q && active === 'best'} className={`chip ${!q && active === 'best' ? 'active' : ''}`} onClick={() => choose('best')}>
            <Flame size={14} /> Bán chạy
          </button>
          {categories.map((c) => (
            <button key={c.id} role="tab" aria-selected={!q && active === c.id} className={`chip ${!q && active === c.id ? 'active' : ''}`} onClick={() => choose(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <div className="section-title" style={{ marginTop: 8 }}>
        {view.ranked && <Flame size={20} color="var(--brand)" />}
        {view.title}
        <span className="small muted" style={{ fontWeight: 500 }}>
          · {view.items.length} món
        </span>
      </div>
      {view.subtitle && <p className="small muted">{view.subtitle}</p>}

      {view.items.length === 0 ? (
        <Empty title={q ? 'Không tìm thấy món phù hợp' : 'Chưa có món trong mục này'} />
      ) : (
        view.items.map((it, idx) => <DishRow key={it.id} it={it} rank={view.ranked ? idx + 1 : null} onOpen={setPicked} onQuickAdd={quickAdd} />)
      )}

      {totals.count > 0 && (
        <div className="cart-bar">
          <Button size="lg" onClick={() => navigate('/cart')}>
            <span className="row">
              <ShoppingBag size={20} /> {totals.count} món
            </span>
            <span>Xem giỏ · {money(totals.amount)}</span>
          </Button>
        </div>
      )}

      <DishModal
        item={picked}
        onClose={() => setPicked(null)}
        onPick={(it) => setPicked(menu.data.items.find((x) => x.id === it.id) || it)}
        onAdd={(item, qty, note) => {
          add(item, qty, note);
          toast.success(`Đã thêm ${qty} × ${item.name}`);
          setPicked(null);
        }}
      />
    </div>
  );
}
