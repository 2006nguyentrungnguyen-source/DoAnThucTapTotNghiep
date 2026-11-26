import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, Send, Sparkles, ShoppingBag } from 'lucide-react';
import { publicApi } from '../../api';
import { useGuest } from '../../store/GuestContext';
import { useToast } from '../../store/ToastContext';
import { money } from '../../utils/format';
import { Button, Empty, Textarea } from '../../components/ui';

export default function CartPage() {
  const { cart, totals, setQty, setNote, remove, clear, add } = useGuest();
  const toast = useToast();
  const navigate = useNavigate();
  const [orderNote, setOrderNote] = useState('');
  const [sending, setSending] = useState(false);
  const [problems, setProblems] = useState({});
  const [suggest, setSuggest] = useState([]);
  const ids = cart.map((c) => c.menuItemId).join(',');

  useEffect(() => {
    if (!ids) return setSuggest([]);
    publicApi
      .together(ids.split(',').map(Number), 6)
      .then(setSuggest)
      .catch(() => {});
  }, [ids]);

  const submit = async () => {
    setSending(true);
    setProblems({});
    try {
      const order = await publicApi.placeOrder({
        items: cart.map((c) => ({ menuItemId: c.menuItemId, quantity: c.quantity, note: c.note })),
        note: orderNote,
      });
      clear();
      toast.success(`Đã gửi đơn ${order.code}. Nhân viên sẽ xác nhận trong giây lát.`);
      navigate('/orders');
    } catch (e) {
      if (e.code === 'ITEM_UNAVAILABLE' || e.status === 422) {
        const map = {};
        e.details.forEach((d) => {
          const idx = Number((d.field.match(/items\[(\d+)\]/) || [])[1]);
          if (!Number.isNaN(idx) && cart[idx]) map[cart[idx].key] = d.message;
        });
        setProblems(map);
      }
      toast.error(e);
    } finally {
      setSending(false);
    }
  };

  if (!cart.length)
    return (
      <div className="cust-body">
        <Empty icon={ShoppingBag} title="Giỏ hàng trống">
          <Link to="/menu" className="btn btn-primary">
            Xem thực đơn
          </Link>
        </Empty>
      </div>
    );

  return (
    <div className="cust-body stack">
      <h2>Giỏ hàng</h2>
      <div className="card card-tight">
        {cart.map((c) => (
          <div key={c.key} className="dish" style={{ alignItems: 'flex-start' }}>
            <img src={c.imageUrl} alt="" style={{ width: 64, height: 64 }} />
            <div className="dish-body">
              <div className="row-between">
                <span className="dish-name">{c.name}</span>
                <Button variant="ghost" size="sm" icon={Trash2} onClick={() => remove(c.key)} aria-label="Xóa món" />
              </div>
              <input className="input" style={{ height: 34, fontSize: 13 }} placeholder="Ghi chú: ít cay, không hành..." maxLength={200} value={c.note} onChange={(e) => setNote(c.key, e.target.value)} />
              {problems[c.key] && <span className="field-error">{problems[c.key]}</span>}
              <div className="row-between">
                <span className="price">{money(c.price * c.quantity)}</span>
                <div className="qty">
                  <button onClick={() => setQty(c.key, c.quantity - 1)} aria-label="Giảm">
                    <Minus size={15} />
                  </button>
                  <span>{c.quantity}</span>
                  <button onClick={() => setQty(c.key, c.quantity + 1)} aria-label="Tăng">
                    <Plus size={15} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {suggest.length > 0 && (
        <div className="stack">
          <div className="row bold">
            <Sparkles size={18} color="var(--saffron)" /> Gọi thêm cho trọn vị
          </div>
          <div className="hscroll">
            {suggest.map((s) => (
              <div key={s.id} className="mini-dish">
                <img src={s.imageUrl} alt="" />
                <div className="p stack" style={{ gap: 4 }}>
                  <div className="small bold">{s.name}</div>
                  <div className="xs muted">{Math.round(s.confidence * 100)}% khách gọi kèm</div>
                  <div className="row-between">
                    <span className="small price">{money(s.price)}</span>
                    <Button size="sm" icon={Plus} onClick={() => add(s, 1, '')} aria-label={`Thêm ${s.name}`} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <Textarea label="Ghi chú cho cả đơn" placeholder="VD: lên món khai vị trước" maxLength={300} value={orderNote} onChange={(e) => setOrderNote(e.target.value)} />
      <div className="card card-tight row-between">
        <span>
          Tạm tính ({totals.count} món)
          <div className="xs muted">Chưa gồm phí phục vụ, VAT và khuyến mãi</div>
        </span>
        <span className="price" style={{ fontSize: 'var(--fs-xl)' }}>
          {money(totals.amount)}
        </span>
      </div>
      <Button size="lg" block icon={Send} loading={sending} onClick={submit}>
        Gửi đơn cho nhà hàng
      </Button>
    </div>
  );
}
