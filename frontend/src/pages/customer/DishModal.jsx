import { useEffect, useState } from 'react';
import { Minus, Plus, Sparkles, Leaf } from 'lucide-react';
import { publicApi } from '../../api';
import { money } from '../../utils/format';
import { Button, Modal, Textarea, Badge } from '../../components/ui';

export const TAGS = { signature: ['Đặc biệt', 'brand'], spicy: ['Cay', 'danger'], healthy: ['Healthy', 'success'] };

export default function DishModal({ item, onClose, onAdd, onPick }) {
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [together, setTogether] = useState([]);

  useEffect(() => {
    setQty(1);
    setNote('');
    setTogether([]);
    if (item) publicApi.together([item.id], 4).then(setTogether).catch(() => {});
  }, [item]);

  if (!item) return null;
  return (
    <Modal
      open={!!item}
      title={item.name}
      onClose={onClose}
      footer={
        <div className="dish-foot">
          <div className="qty">
            <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Giảm">
              <Minus size={16} />
            </button>
            <span>{qty}</span>
            <button type="button" onClick={() => setQty((q) => Math.min(50, q + 1))} aria-label="Tăng">
              <Plus size={16} />
            </button>
          </div>
          <Button disabled={!item.available} onClick={() => onAdd(item, qty, note)}>
            {item.available ? `Thêm · ${money(item.price * qty)}` : 'Đã hết món'}
          </Button>
        </div>
      }
    >
      <div className="stack">
        <img className="dish-hero" src={item.imageUrl} alt={item.name} />
        <div className="row wrap">
          {item.tags?.map((t) => TAGS[t] && <Badge key={t} tone={TAGS[t][1]}>{TAGS[t][0]}</Badge>)}
          {item.soldLast30Days > 0 && <span className="xs muted">Đã bán {item.soldLast30Days} phần/30 ngày</span>}
        </div>
        <p className="muted">{item.description}</p>
        <div className="price" style={{ fontSize: 'var(--fs-xl)', color: 'var(--brand)' }}>
          {money(item.price)}
        </div>
        {item.ingredients?.length > 0 && (
          <div className="stack" style={{ gap: 8 }}>
            <div className="row bold small">
              <Leaf size={16} color="var(--accent)" /> Thành phần chính
            </div>
            <ul className="ingredients">
              {item.ingredients.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        )}
        <Textarea label="Ghi chú cho bếp" placeholder="VD: ít cay, không hành..." maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        {together.length > 0 && (
          <div className="stack">
            <div className="row bold small">
              <Sparkles size={16} color="var(--saffron)" /> Thường được gọi cùng
            </div>
            <div className="hscroll">
              {together.map((t) => (
                <button key={t.id} type="button" className="mini-dish" onClick={() => onPick(t)}>
                  <img src={t.imageUrl} alt="" />
                  <div className="p">
                    <div className="small bold">{t.name}</div>
                    <div className="xs price">{money(t.price)}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
