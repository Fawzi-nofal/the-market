import type { NextPage, GetServerSideProps } from 'next';
import Head from 'next/head';
import { useEffect } from 'react';
import { useRouter } from 'next/router';
import { useQuery } from '@tanstack/react-query';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import Layout from '../components/Layout';
import { useAuthStore } from '../store/auth.store';
import { ordersApi } from '../lib/api';

const AccountPage: NextPage = () => {
  const router = useRouter();
  const lang = router.locale ?? 'en';
  const { user, isAuthenticated, logout } = useAuthStore();

  useEffect(() => {
    if (!isAuthenticated) router.push('/login');
    else if (user?.role !== 'customer') router.push('/admin');
  }, [isAuthenticated, user]);

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: () => ordersApi.getAll().then((r) => r.data),
    enabled: isAuthenticated,
  });

  const STATUS_COLOR: Record<string, string> = {
    pending: '#888', paid: '#1a56db', packing: '#b45309', shipped: '#0f6e56', delivered: '#1a5c38', cancelled: '#a32d2d',
  };
  const STATUS_BG: Record<string, string> = {
    pending: '#f5f5f5', paid: '#e6f1fb', packing: '#fff8e8', shipped: '#e1f5ee', delivered: '#e8f5ee', cancelled: '#fce8e8',
  };

  const T = {
    title:   { en: 'My Account', he: 'החשבון שלי', ar: 'حسابي' },
    orders:  { en: 'My Orders', he: 'ההזמנות שלי', ar: 'طلباتي' },
    points:  { en: 'Loyalty Points', he: 'נקודות נאמנות', ar: 'نقاط الولاء' },
    noOrders:{ en: 'No orders yet', he: 'אין הזמנות עדיין', ar: 'لا توجد طلبات بعد' },
    logout:  { en: 'Logout', he: 'יציאה', ar: 'تسجيل الخروج' },
    admin:   { en: 'Admin Dashboard', he: 'לוח ניהול', ar: 'لوحة الإدارة' },
  };
  const t = (k: keyof typeof T) => (T[k] as any)[lang] ?? (T[k] as any).en;

  if (!isAuthenticated) return null;
  if (user?.role !== 'customer') { router.push('/admin'); return null; }

  const badgeStyle = (status: string): React.CSSProperties => ({
    background: STATUS_BG[status] ?? '#f5f5f5', color: STATUS_COLOR[status] ?? '#888',
    fontSize: '11px', fontWeight: 600, padding: '3px 10px', borderRadius: '10px',
  });

  const s: Record<string, React.CSSProperties> = {
    wrap: { maxWidth: '700px', margin: '0 auto', padding: '24px 16px' },
    card: { background: '#fff', border: '0.5px solid #e8e8e8', borderRadius: '14px', padding: '20px', marginBottom: '16px' },
    avatarRow: { display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px' },
    avatar: { width: '56px', height: '56px', borderRadius: '50%', background: '#e8f5ee', border: '2px solid #1a5c38', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px', fontWeight: 700, color: '#1a5c38', flexShrink: 0 },
    name: { fontSize: '17px', fontWeight: 600, color: '#1a1a1a' },
    email: { fontSize: '13px', color: '#888', marginTop: '2px' },
    points: { display: 'inline-flex', alignItems: 'center', gap: '5px', background: '#fff8e8', border: '0.5px solid #f4a923', borderRadius: '20px', padding: '3px 12px', fontSize: '13px', fontWeight: 600, color: '#7a4c00', marginTop: '8px' },
    heading: { fontSize: '16px', fontWeight: 600, color: '#1a1a1a', marginBottom: '14px' },
    orderRow: { display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 0', borderBottom: '0.5px solid #f0f0f0' },
    orderId: { fontSize: '13px', fontWeight: 600, color: '#1a1a1a', flex: 1 },
    orderTotal: { fontSize: '14px', fontWeight: 700, color: '#1a5c38' },
    logoutBtn: { background: 'none', border: '0.5px solid #ddd', borderRadius: '8px', padding: '8px 18px', fontSize: '13px', color: '#666', cursor: 'pointer' },
    adminBtn: { background: '#1a5c38', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 18px', fontSize: '13px', fontWeight: 600, cursor: 'pointer', marginInlineEnd: '8px' },
  };

  const initials = user ? (user.email[0] ?? '?').toUpperCase() : '?';

  return (
    <>
      <Head><title>{t('title')} — The Market</title></Head>
      <Layout>
        <div style={s.wrap}>
          {/* Profile card */}
          <div style={s.card}>
            <div style={s.avatarRow}>
              <div style={s.avatar}>{initials}</div>
              <div>
                <div style={s.name}>{user?.email}</div>
                <div style={s.email}>{user?.role}</div>
                <div style={s.points}>⭐ {user?.loyaltyPoints ?? 0} {t('points')}</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {user?.role !== 'customer' && (
                <button style={s.adminBtn} onClick={() => router.push('/admin')}>{t('admin')}</button>
              )}
              <button style={s.logoutBtn} onClick={() => { logout(); router.push('/'); }}>{t('logout')}</button>
            </div>
          </div>

          {/* Orders */}
          <div style={s.card}>
            <div style={s.heading}>{t('orders')}</div>
            {isLoading && <p style={{ color: '#888', fontSize: '14px' }}>Loading...</p>}
            {!isLoading && orders.length === 0 && (
              <p style={{ color: '#888', fontSize: '14px' }}>{t('noOrders')}</p>
            )}
            {orders.map((o: any) => (
              <div key={o.id} style={s.orderRow}>
                <div>
                  <div style={s.orderId}>#{o.id.slice(0, 8).toUpperCase()}</div>
                  <div style={{ fontSize: '11px', color: '#aaa', marginTop: '2px' }}>
                    {new Date(o.createdAt).toLocaleDateString(lang === 'he' ? 'he-IL' : lang === 'ar' ? 'ar' : 'en-US')}
                  </div>
                </div>
                <span style={badgeStyle(o.status)}>{o.status}</span>
                <span style={s.orderTotal}>₪{Number(o.totalIls).toFixed(1)}</span>
              </div>
            ))}
          </div>
        </div>
      </Layout>
    </>
  );
};

export const getServerSideProps: GetServerSideProps = async ({ locale }) => ({
  props: { ...(await serverSideTranslations(locale ?? 'en', ['common'])) },
});

export default AccountPage;
