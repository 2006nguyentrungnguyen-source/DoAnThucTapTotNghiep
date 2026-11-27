import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, ArrowLeft } from 'lucide-react';
import { publicApi } from '../../api';
import { useGuest } from '../../store/GuestContext';
import { useToast } from '../../store/ToastContext';
import { Button, Stars, Textarea } from '../../components/ui';

export default function ReviewPage() {
  const { session, ended, leave } = useGuest();
  const toast = useToast();
  const navigate = useNavigate();
  const [v, setV] = useState({ rating: 0, foodRating: 0, serviceRating: 0, comment: '' });
  const [err, setErr] = useState({});
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);

  const submit = async () => {
    const e = {};
    ['rating', 'foodRating', 'serviceRating'].forEach((k) => !v[k] && (e[k] = 'Vui lòng chọn số sao'));
    setErr(e);
    if (Object.keys(e).length) return;
    setSending(true);
    try {
      await publicApi.review(v);
      setDone(true);
    } catch (ex) {
      if (ex.code === 'ALREADY_REVIEWED') setDone(true);
      toast.error(ex);
    } finally {
      setSending(false);
    }
  };

  if (done)
    return (
      <div className="cust">
        <div className="cust-body stack-lg center" style={{ paddingTop: 80, alignItems: 'center' }}>
          <CheckCircle2 size={64} color="var(--accent)" />
          <h2>Cảm ơn bạn đã đánh giá!</h2>
          <p className="muted">Ý kiến của bạn giúp nhà hàng phục vụ tốt hơn.</p>
          {ended ? (
            <Button onClick={() => { leave(); navigate('/'); }}>Hoàn tất</Button>
          ) : (
            <Button onClick={() => navigate('/menu')}>Quay lại thực đơn</Button>
          )}
        </div>
      </div>
    );

  const Row = ({ k, label }) => (
    <div className="stack" style={{ gap: 4 }}>
      <span className="bold small">{label}</span>
      <Stars size={30} value={v[k]} onChange={(n) => setV((s) => ({ ...s, [k]: n }))} />
      {err[k] && <span className="field-error">{err[k]}</span>}
    </div>
  );

  return (
    <div className="cust">
      <header className="cust-head row">
        <Button variant="ghost" icon={ArrowLeft} onClick={() => navigate(-1)} aria-label="Quay lại" />
        <strong>Đánh giá bữa ăn · Bàn {session?.table?.name || session?.tableName}</strong>
      </header>
      <div className="cust-body stack-lg">
        <Row k="rating" label="Hài lòng chung" />
        <Row k="foodRating" label="Chất lượng món ăn" />
        <Row k="serviceRating" label="Thái độ phục vụ" />
        <Textarea label="Góp ý thêm" maxLength={500} placeholder="Món bạn thích nhất, điều cần cải thiện..." value={v.comment} onChange={(e) => setV((s) => ({ ...s, comment: e.target.value }))} hint={`${v.comment.length}/500`} />
        <Button size="lg" block loading={sending} onClick={submit}>
          Gửi đánh giá
        </Button>
      </div>
    </div>
  );
}
