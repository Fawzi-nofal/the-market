import type { NextPage, GetServerSideProps } from 'next';
import Head from 'next/head';
import { useState } from 'react';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import Layout from '../components/Layout';
import { useCartStore } from '../store/cart.store';
import { useAuthStore } from '../store/auth.store';
import { couponsApi, ordersApi } from '../lib/api';

const CartPage: NextPage = () => {
  const router = useRouter();
  const lang = router.locale ?? 'en';
  const { items, updateQty, removeItem, total, clear } = useCartStore();
  const { isAuthenticated } = useAuthStore();
  const [coupon, setCoupon]     = useState('');
  const [discount, setDiscount] = useState(0);
  const [couponMsg, setCouponMsg] = useState('');
  const [couponOk, setCouponOk]   = useState(false);
  const [placing, setPlacing]     = useState(false);

  const cartItems = Object.values(items);
  const subtotal  = total();
  const delivFee  = subtotal - discount >= 80 ? 0 : 15;
  const grandTotal = subtotal - discount + delivFee;

  const T = {
    title:    { en: 'My Cart', he: 'הסל שלי', ar: 'سلة التسوق' },
    empty:    { en: 'Your cart is empty', he: 'הסל שלך ריק', ar: 'سلتك فارغة' },
    shop:     { en: 'Start Shopping', he: 'התחל קנייה', ar: 'ابدأ التسوق' },
    subtotal: { en: 'Subtotal', he: 'סכום ביניים', ar: 'المجموع الفرعي' },
    delivery: { en: 'Delivery', he: 'משלוח', ar: 'التوصيل' },
    free:     { en: 'Free', he: 'חינם', ar: 'مجاني' },
    discount: { en: 'Discount', he: 'הנחה', ar: 'خصم' },
    total:    { en: 'Total', he: 'סה״כ', ar: 'الإجمالي' },
    checkout: { en: 'Place Order', he: 'בצע הזמנה', ar: 'تأكيد الطلب' },
    apply:    { en: 'Apply', he: 'החל', ar: 'تطبيق' },
    couponPh: { en: 'Coupon code (try SAVE10)', he: 'קוד קופון (נסה SAVE10)', ar: 'رمز الكوبون (SAVE10)' },
    loginMsg: { en: 'Login to place an order', he: 'התחבר כדי לבצע הזמנה', ar: 'سجل الدخول لإتمام الطلب' },
    ordered:  { en: 'Order placed! 🎉', he: 'הזמנה בוצעה! 🎉', ar: 'تم الطلب! 🎉' },
  };
  const t = (k: keyof typeof T) => (T[k] as any)[lang] ?? (T[k] as any).en;

  const applyCoupon = async () => {
    try {
      const res = await couponsApi.validate(coupon, subtotal);
      if (res.data.valid) {
        setDiscount(res.data.discount);
        setCouponMsg('✓ ' + (lang === 'he' ? 'קופון הוחל!' : lang === 'ar' ? 'تم تطبيق الكوبون!' : 'Coupon applied!'));
        setCouponOk(true);
      } else {
        setCouponMsg('✗ ' + res.data.message);
        setCouponOk(false);
        setDiscount(0);
      }
    } catch {
      setCouponMsg(lang === 'he' ? 'שגיאה בבדיקת הקופון' : 'Error checking coupon');
      setCouponOk(false);
    }
  };

  const placeOrder = async () => {
    if (!isAuthenticated) { router.push('/login'); return; }
    setPlacing(true);
    try {
      await ordersApi.create({
        items: cartItems.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        couponCode: couponOk ? coupon : undefined,
      });
      clear();
      alert(t('ordered'));
      router.push('/account');
    } catch (e: any) {
      alert(e?.response?.data?.message ?? 'Error placing order');
    } finally { setPlacing(false); }
  };

  const couponMsgStyle = (ok: boolean): React.CSSProperties => ({ fontSize: '12px', color: ok ? '#1a5c38' : '#dc3545', marginBottom: '10px' });

  const s: Record<string, React.CSSProperties> = {
    wrap: { maxWidth: '700px', margin: '0 auto', padding: '24px 16px' },
    heading: { fontSize: '20px', fontWeight: 600, marginBottom: '20px', color: '#1a1a1a' },
    item: { background: '#fff', border: '0.5px solid # e8f4ff', borderRadius: '12px', padding: '14px', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '12px' },
    emoji: { fontSize: '38px', width: '52px', height: '52px', background: '#f5f5f3', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    itemInfo: { flex: 1 },
    itemName: { fontSize: '14px', fontWeight: 500, color: '#1a1a1a', marginBottom: '4px' },
    itemPrice: { fontSize: '15px', fontWeight: 700, color: '#0066cc' },
    qtyWrap: { display: 'flex', alignItems: 'center', gap: '8px' },
    qtyBtn: { background: '#e8f4ff', color: '#0066cc', border: '0.5px solid #0066cc', width: '28px', height: '28px', borderRadius: '50%', fontSize: '16px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 },
    qtyNum: { fontSize: '14px', fontWeight: 700, color: '#0066cc', minWidth: '18px', textAlign: 'center' },
    delBtn: { background: 'none', border: 'none', color: '#ccc', cursor: 'pointer', fontSize: '18px', padding: '4px' },
    summary: { background: '#fff', border: '0.5px solid #e8e8e8', borderRadius: '12px', padding: '16px', marginTop: '16px' },
    row: { display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#555', marginBottom: '10px' },
    totalRow: { display: 'flex', justifyContent: 'space-between', fontSize: '17px', fontWeight: 700, color: '#1a1a1a', borderTop: '0.5px solid #e8e8e8', paddingTop: '12px', marginTop: '4px' },
    totalVal: { color: '#0066cc' },
    couponRow: { display: 'flex', gap: '8px', marginBottom: '14px' },
    couponInput: { flex: 1, background: '#f8f8f6', border: '0.5px solid #e0e0e0', borderRadius: '8px', padding: '9px 12px', fontSize: '13px', outline: 'none' },
    couponBtn: { background: '#0066cc', color: '#fff', border: 'none', borderRadius: '8px', padding: '9px 16px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' },
    checkoutBtn: { width: '100%', background: '#0066cc', color: '#fff', border: 'none', borderRadius: '10px', padding: '14px', fontSize: '16px', fontWeight: 700, cursor: 'pointer', marginTop: '8px', opacity: placing ? 0.7 : 1 },
    empty: { textAlign: 'center', padding: '60px 20px', color: '#999' },
  };

  return (
    <>
      <Head><title>{t('title')} — The Market</title></Head>
      <Layout>
        <div style={s.wrap}>
          <h1 style={s.heading}>{t('title')}</h1>

          {cartItems.length === 0 ? (
            <div style={s.empty}>
              <div style={{ fontSize: '64px', marginBottom: '16px' }}>🛒</div>
              <p style={{ fontSize: '18px', fontWeight: 500, marginBottom: '8px' }}>{t('empty')}</p>
              <button onClick={() => router.push('/')} style={{ background: '#0066cc', color: '#fff', border: 'none', borderRadius: '8px', padding: '10px 24px', fontSize: '14px', fontWeight: 600, cursor: 'pointer', marginTop: '16px' }}>
                {t('shop')}
              </button>
            </div>
          ) : (
            <>
              {cartItems.map((item) => (
                <div key={item.productId} style={s.item}>
                  <div style={s.emoji}>{item.emoji ?? '🛒'}</div>
                  <div style={s.itemInfo}>
                    <div style={s.itemName}>{item.name}</div>
                    <div style={s.itemPrice}>₪{(item.price * item.quantity).toFixed(1)}</div>
                  </div>
                  <div style={s.qtyWrap}>
                    <button style={s.qtyBtn} onClick={() => updateQty(item.productId, item.quantity - 1)}>−</button>
                    <span style={s.qtyNum}>{item.quantity}</span>
                    <button style={s.qtyBtn} onClick={() => updateQty(item.productId, item.quantity + 1)}>+</button>
                  </div>
                  <button style={s.delBtn} onClick={() => removeItem(item.productId)}>✕</button>
                </div>
              ))}

              <div style={s.summary}>
                <div style={s.couponRow}>
                  <input style={s.couponInput} placeholder={t('couponPh')} value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} />
                  <button style={s.couponBtn} onClick={applyCoupon}>{t('apply')}</button>
                </div>
                {couponMsg && <div style={couponMsgStyle(couponOk)}>{couponMsg}</div>}

                <div style={s.row}><span>{t('subtotal')}</span><span>₪{subtotal.toFixed(1)}</span></div>
                {discount > 0 && <div style={{ ...s.row, color: '#0066cc' }}><span>{t('discount')}</span><span>−₪{discount.toFixed(1)}</span></div>}
                <div style={s.row}><span>{t('delivery')}</span><span>{delivFee === 0 ? t('free') : `₪${delivFee}`}</span></div>
                <div style={s.totalRow}><span>{t('total')}</span><span style={s.totalVal}>₪{grandTotal.toFixed(1)}</span></div>

                {!isAuthenticated && (
                  <p style={{ fontSize: '12px', color: '#888', textAlign: 'center', marginTop: '10px' }}>{t('loginMsg')}</p>
                )}
                <button style={s.checkoutBtn} onClick={placeOrder} disabled={placing}>
                  {placing ? '...' : t('checkout')} →
                </button>
              </div>
            </>
          )}
        </div>
      </Layout>
    </>
  );
};

export const getServerSideProps: GetServerSideProps = async ({ locale }) => ({
  props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) },
});

export default CartPage;
