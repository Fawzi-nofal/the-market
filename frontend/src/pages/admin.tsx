import type { NextPage, GetServerSideProps } from 'next';
import Head from 'next/head';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useQuery } from '@tanstack/react-query';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { useAuthStore } from '../store/auth.store';
import api, { adminApi } from '../lib/api';
import { useQueryClient } from '@tanstack/react-query';
import { ordersApi } from '../lib/api';

type Screen = 'dashboard' | 'orders' | 'inventory' | 'users' | 'products';

const STATUS_BG: Record<string, string> = {
  pending: '#f5f5f5', paid: '#e6f1fb', packing: '#fff8e8',
  shipped: '#e1f5ee', delivered: '#e8f5ee', cancelled: '#fce8e8',
};
const STATUS_COLOR: Record<string, string> = {
  pending: '#888', paid: '#1a56db', packing: '#b45309',
  shipped: '#0f6e56', delivered: '#1a5c38', cancelled: '#a32d2d',
};
const SKU_EMOJI: Record<string, string> = {
  'AVO-001': '🥑', 'STR-002': '🍓', 'MLK-003': '🥛', 'BRD-004': '🍞',
  'GDA-005': '🧀', 'BRC-006': '🥦', 'GRP-007': '🍇', 'CAR-008': '🥕',
  'EGG-009': '🥚', 'OJU-010': '🧃', 'TOM-011': '🍅', 'CHK-012': '🍗',
};
const CAT_NAMES: Record<string, string> = {
  '11111111-0000-0000-0000-000000000001': '🥛 חלב וביצים',
  '11111111-0000-0000-0000-000000000002': '🍞 לחם ומאפים',
  '11111111-0000-0000-0000-000000000003': '🌾 מזון יבש',
  '11111111-0000-0000-0000-000000000004': '🧃 שתייה',
  '11111111-0000-0000-0000-000000000005': '🍿 חטיפים',
  '11111111-0000-0000-0000-000000000006': '❄️ קפואים',
  '11111111-0000-0000-0000-000000000007': '🧴 ניקיון',
  '11111111-0000-0000-0000-000000000008': '🔥 מבצעים',
  '11111111-0000-0000-0000-000000000009': '🆕 חדש',
  '11111111-0000-0000-0000-000000000010': '🏆 נמכרים',
};

const navItemStyle = (active: boolean): React.CSSProperties => ({
  display: 'flex', alignItems: 'center', gap: '9px', padding: '9px 12px',
  borderRadius: '8px', cursor: 'pointer',
  background: active ? 'rgba(255,255,255,0.18)' : 'transparent',
  color: active ? '#fff' : 'rgba(255,255,255,0.7)',
  fontSize: '13px', fontWeight: active ? 600 : 400,
  border: 'none', width: '100%', textAlign: 'left', margin: '2px 0',
});
const TH: React.CSSProperties = {
  color: '#aaa', fontWeight: 500, padding: '6px 8px',
  textAlign: 'left', borderBottom: '0.5px solid #f0f0f0', fontSize: '11px',
};
const TD: React.CSSProperties = {
  padding: '9px 8px', borderBottom: '0.5px solid #f8f8f6',
  color: '#555', verticalAlign: 'middle',
};

function Badge({ status }: { status: string }) {
  return (
    <span style={{
      background: STATUS_BG[status] ?? '#f5f5f5',
      color: STATUS_COLOR[status] ?? '#888',
      fontSize: '11px', fontWeight: 600, padding: '3px 10px', borderRadius: '10px',
    }}>{status}</span>
  );
}

function MetricCard({ label, value, delta }: { label: string; value: string | number; delta?: string }) {
  return (
    <div style={{ background: '#f8f8f6', borderRadius: '10px', padding: '14px' }}>
      <div style={{ fontSize: '12px', color: '#888', marginBottom: '6px' }}>{label}</div>
      <div style={{ fontSize: '22px', fontWeight: 700, color: '#1a5c38' }}>{value}</div>
      {delta && <div style={{ fontSize: '11px', color: '#aaa', marginTop: '4px' }}>{delta}</div>}
    </div>
  );
}

const EMPTY_FORM = {
  sku: '', nameEn: '', nameHe: '', nameAr: '', descEn: '',
  priceIls: '', stockQty: '', category: '11111111-0000-0000-0000-000000000001',
  isOrganic: false, imageBase64: '', mimeType: '', imagePreview: '',
};

const AdminPage: NextPage = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const lang = router.locale ?? 'he';
  const { user, isAuthenticated, logout } = useAuthStore();
  const [screen, setScreen] = useState<Screen>('dashboard');
  const [showModal, setShowModal] = useState(false);
  const [editProduct, setEditProduct] = useState<any>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) { router.push('/login'); return; }
    if (user?.role === 'customer') router.push('/account');
  }, [isAuthenticated, user]);

  const enabled = isAuthenticated && user?.role !== 'customer';

  const { data: metrics, isLoading: mLoading } = useQuery({
    queryKey: ['admin-metrics'],
    queryFn: () => adminApi.metrics().then(r => r.data),
    enabled,
  });
  const { data: orders = [], isLoading: oLoading } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: () => adminApi.orders().then(r => r.data),
    enabled: screen === 'orders' && enabled,
  });
  const { data: inventory = [], isLoading: iLoading } = useQuery({
    queryKey: ['admin-inv'],
    queryFn: () => adminApi.inventory().then(r => r.data),
    enabled: screen === 'inventory' && enabled,
  });
  const { data: users = [], isLoading: uLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => adminApi.users().then(r => r.data),
    enabled: screen === 'users' && enabled,
  });
  const { data: products = [], isLoading: pLoading, refetch: refetchProducts } = useQuery({
    queryKey: ['admin-products'],
    queryFn: () => api.get('/products?limit=100').then(r => r.data.items ?? []),
    enabled: screen === 'products' && enabled,
  });

  if (!isAuthenticated || user?.role === 'customer') return null;

  const today = metrics?.today ?? { revenue: 0, orders: 0, avgOrder: '0' };
  const recentO = metrics?.recentOrders ?? [];
  const lowStock = metrics?.lowStock ?? [];

  const PAGES: { key: Screen; icon: string; label: string }[] = [
    { key: 'dashboard', icon: '◼', label: lang === 'he' ? 'לוח בקרה' : 'Dashboard' },
    { key: 'orders',    icon: '◈', label: lang === 'he' ? 'הזמנות'   : 'Orders' },
    { key: 'products',  icon: '▦', label: lang === 'he' ? 'מוצרים'   : 'Products' },
    { key: 'inventory', icon: '▤', label: lang === 'he' ? 'מלאי'     : 'Inventory' },
    { key: 'users',     icon: '◎', label: lang === 'he' ? 'משתמשים'  : 'Users' },
  ];

  const openEdit = (p: any) => {
      const get = (l: string, f: string) => p.translations?.find((t: any) => t.lang === l && t.field === f)?.value ?? '';
      const nameHe = get('he', 'name')|| p.name || '';
      const nameAr = get('ar', 'name') || '';
      const nameEn = get('en', 'name') || '';
      const descEn = get('en', 'description') || p.description || '';
      setEditProduct(p);
      setForm({
        sku: p.sku, priceIls: String(p.priceIls), stockQty: String(p.stockQty),
        category: p.categoryId ?? '11111111-0000-0000-0000-000000000001',
        isOrganic: p.isOrganic ?? false,
        nameEn, nameHe, nameAr, descEn,
        imageBase64: '', mimeType: '', imagePreview: '',
      });
      setShowModal(true);
    };
  const handleSave = async () => {
    setSaving(true);
    try {
      const body = {
        sku: form.sku,
        priceIls: Number(form.priceIls),
        stockQty: Number(form.stockQty),
        categoryId: form.category,
        isOrganic: form.isOrganic,
        translations: {
          en: { name: form.nameEn, description: form.descEn },
          he: { name: form.nameHe },
          ar: { name: form.nameAr },
        },
      };
      let savedId = editProduct?.id;
      if (editProduct) {
        await api.put(`/products/${editProduct.id}`, body);
      } else {
        const res = await api.post('/products', body);
        savedId = res.data.id;
      }
      if (form.imageBase64 && savedId) {
        await api.post(`/products/${savedId}/image`, {
          imageBase64: form.imageBase64,
          mimeType: form.mimeType,
        });
      }
      setShowModal(false);
      setEditProduct(null);
      setForm(EMPTY_FORM);
      refetchProducts();
    } catch (e: any) {
      alert(e?.response?.data?.message ?? 'Error saving product');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    await api.delete(`/products/${deleteConfirm}`);
    setDeleteConfirm(null);
    refetchProducts();
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      setForm(prev => ({
        ...prev,
        imageBase64: result.split(',')[1],
        mimeType: file.type,
        imagePreview: result,
      }));
    };
    reader.readAsDataURL(file);
  };

  return (
    <>
      <Head><title>Admin — The Market</title></Head>
      <div style={{ display: 'flex', minHeight: '100vh', background: '#f8f8f6' }}>

        {/* ── Sidebar ── */}
        <div style={{ width: '200px', background: '#1a5c38', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
          <div style={{ padding: '18px 16px 14px', borderBottom: '0.5px solid rgba(255,255,255,0.12)' }}>
            <div style={{ fontSize: '16px', fontWeight: 700, color: '#fff' }}>
              The <span style={{ color: '#f4a923' }}>Market</span>
            </div>
            <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)', marginTop: '2px' }}>
              {lang === 'he' ? 'לוח ניהול' : 'Admin Dashboard'}
            </div>
          </div>
          <div style={{ padding: '10px 8px' }}>
            {PAGES.map(p => (
              <button key={p.key} style={navItemStyle(screen === p.key)} onClick={() => setScreen(p.key)}>
                <span style={{ fontSize: '14px' }}>{p.icon}</span> {p.label}
              </button>
            ))}
          </div>
          <div style={{ marginTop: 'auto', padding: '12px', borderTop: '0.5px solid rgba(255,255,255,0.12)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px' }}>
              <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', fontWeight: 600, color: '#fff' }}>
                {(user?.email?.[0] ?? 'A').toUpperCase()}
              </div>
              <div>
                <div style={{ fontSize: '11px', color: '#fff', fontWeight: 500 }}>{user?.role}</div>
                <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.5)' }}>{user?.email?.split('@')[0]}</div>
              </div>
            </div>
          </div>
        </div>

        {/* ── Main ── */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>

          {/* Topbar */}
          <div style={{ background: '#fff', borderBottom: '0.5px solid #e8e8e8', padding: '12px 20px', display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <span style={{ fontSize: '16px', fontWeight: 600, color: '#1a1a1a', flex: 1 }}>
              {PAGES.find(p => p.key === screen)?.label}
            </span>
            <button style={{ background: 'none', border: '0.5px solid #ddd', borderRadius: '8px', padding: '6px 14px', fontSize: '12px', color: '#555', cursor: 'pointer' }}
              onClick={() => router.push('/')}>
              {lang === 'he' ? '← חזרה לחנות' : '← Back to site'}
            </button>
            <button style={{ background: 'none', border: '0.5px solid #ddd', borderRadius: '8px', padding: '6px 14px', fontSize: '12px', color: '#a32d2d', cursor: 'pointer' }}
              onClick={() => { logout(); router.push('/'); }}>
              {lang === 'he' ? 'יציאה' : 'Logout'}
            </button>
          </div>

          {/* Content */}
          <div style={{ flex: 1, padding: '20px', overflowY: 'auto' }}>

            {/* ── DASHBOARD ── */}
            {screen === 'dashboard' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '12px', marginBottom: '20px' }}>
                  <MetricCard label={lang === 'he' ? 'הכנסות היום' : 'Revenue today'}
                    value={mLoading ? '...' : `₪${Number(today.revenue).toLocaleString()}`} delta={lang === 'he' ? 'חי מהמסד' : 'Live from DB'} />
                  <MetricCard label={lang === 'he' ? 'הזמנות היום' : 'Orders today'}
                    value={mLoading ? '...' : today.orders} />
                  <MetricCard label={lang === 'he' ? 'ממוצע הזמנה' : 'Avg order'}
                    value={mLoading ? '...' : `₪${today.avgOrder}`} />
                  <MetricCard label={lang === 'he' ? 'סה״כ לקוחות' : 'Total customers'}
                    value={mLoading ? '...' : metrics?.totalCustomers ?? 0} />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '14px', marginBottom: '20px' }}>
                  <div style={{ background: '#fff', border: '0.5px solid #e8e8e8', borderRadius: '14px', padding: '16px' }}>
                    <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>
                      {lang === 'he' ? 'הזמנות אחרונות' : 'Recent orders'}
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                      <thead>
                        <tr>
                          <th style={TH}>{lang === 'he' ? 'הזמנה' : 'Order'}</th>
                          <th style={TH}>{lang === 'he' ? 'לקוח' : 'Customer'}</th>
                          <th style={TH}>{lang === 'he' ? 'סה״כ' : 'Total'}</th>
                          <th style={TH}>{lang === 'he' ? 'סטטוס' : 'Status'}</th>
                          <th style={TH}>{lang === 'he' ? 'זמן' : 'Time'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentO.slice(0, 8).map((o: any) => (
                          <tr key={o.id}>
                            <td style={{ ...TD, fontWeight: 600, color: '#1a1a1a', fontFamily: 'monospace' }}>#{o.id.slice(0, 6).toUpperCase()}</td>
                            <td style={TD}>{o.email}</td>
                            <td style={{ ...TD, fontWeight: 600, color: '#1a5c38' }}>₪{Number(o.total_ils).toFixed(1)}</td>
                            <td style={TD}>
                              
                              <select
                                value={o.status}
                                style={{ border: `1.5px solid ${STATUS_COLOR[o.status]??'#ddd'}`, borderRadius: '8px', padding: '3px 8px', fontSize: '11px', fontWeight: 600, color: STATUS_COLOR[o.status]??'#888', background: STATUS_BG[o.status]??'#f5f5f5', cursor: 'pointer', outline: 'none' }}
                                onChange={async (e) => {
                                  await ordersApi.updateStatus(o.id, e.target.value);
                                  queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
                                }}>
                                {['pending','paid','packing','shipped','delivered','cancelled'].map(s => (
                                  <option key={s} value={s}>{s}</option>
                                ))}
                              </select>
                            </td>
                            <td style={{ ...TD, color: '#aaa' }}>{o.created_at ? new Date(o.created_at).toLocaleTimeString('he-IL') : '—'}</td>
                          </tr>
                        ))}
                        {recentO.length === 0 && !mLoading && (
                          <tr><td colSpan={5} style={{ ...TD, textAlign: 'center', color: '#aaa', padding: '20px' }}>
                            {lang === 'he' ? 'אין הזמנות עדיין' : 'No orders yet'}
                          </td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div style={{ background: '#fff', border: '0.5px solid #e8e8e8', borderRadius: '14px', padding: '16px' }}>
                    <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>
                      {lang === 'he' ? 'התראות מלאי' : 'Low stock alerts'}
                    </div>
                    {lowStock.length === 0 && (
                      <p style={{ color: '#aaa', fontSize: '13px' }}>
                        {lang === 'he' ? 'כל המוצרים במלאי ✓' : 'All products well stocked ✓'}
                      </p>
                    )}
                    {lowStock.map((p: any) => {
                      const pct = Math.round(p.stock_qty / (p.low_stock_threshold || 1) * 100);
                      const color = p.stock_qty === 0 ? '#a32d2d' : '#b45309';
                      return (
                        <div key={p.id} style={{ marginBottom: '12px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                            <span style={{ fontWeight: 500, color: '#1a1a1a' }}>{SKU_EMOJI[p.sku] ?? '📦'} {p.sku}</span>
                            <span style={{ color, fontWeight: 600 }}>{p.stock_qty} {lang === 'he' ? 'נשאר' : 'left'}</span>
                          </div>
                          <div style={{ height: '4px', background: '#f0f0f0', borderRadius: '2px', marginTop: '4px', overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${Math.min(pct, 100)}%`, background: color, borderRadius: '2px' }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {(metrics?.statusBreakdown?.length ?? 0) > 0 && (
                  <div style={{ background: '#fff', border: '0.5px solid #e8e8e8', borderRadius: '14px', padding: '16px' }}>
                    <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>
                      {lang === 'he' ? 'פילוח סטטוס הזמנות' : 'Order status breakdown'}
                    </div>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                      {metrics.statusBreakdown.map((sb: any) => (
                        <div key={sb.status} style={{ background: STATUS_BG[sb.status] ?? '#f5f5f5', borderRadius: '10px', padding: '10px 16px', textAlign: 'center' }}>
                          <div style={{ fontSize: '20px', fontWeight: 700, color: STATUS_COLOR[sb.status] ?? '#888' }}>{sb.count}</div>
                          <div style={{ fontSize: '11px', color: '#888', marginTop: '2px' }}>{sb.status}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ── ORDERS ── */}
            {screen === 'orders' && (
              <div style={{ background: '#fff', border: '0.5px solid #e8e8e8', borderRadius: '14px', padding: '16px' }}>
                <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>
                  {lang === 'he' ? `כל ההזמנות (${orders.length})` : `All orders (${orders.length})`}
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                  <thead>
                    <tr>
                      <th style={TH}>{lang === 'he' ? 'מזהה' : 'Order ID'}</th>
                      <th style={TH}>{lang === 'he' ? 'לקוח' : 'Customer'}</th>
                      <th style={TH}>{lang === 'he' ? 'סה״כ' : 'Total'}</th>
                      <th style={TH}>{lang === 'he' ? 'סטטוס' : 'Status'}</th>
                      <th style={TH}>{lang === 'he' ? 'תאריך' : 'Date'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {oLoading && <tr><td colSpan={5} style={{ ...TD, textAlign: 'center', padding: '30px' }}>{lang === 'he' ? 'טוען...' : 'Loading...'}</td></tr>}
                    {orders.map((o: any) => (
                      <tr key={o.id}>
                        <td style={{ ...TD, fontWeight: 600, color: '#1a1a1a', fontFamily: 'monospace' }}>#{o.id.slice(0, 8).toUpperCase()}</td>
                        <td style={TD}>{o.email}</td>
                        <td style={{ ...TD, fontWeight: 600, color: '#1a5c38' }}>₪{Number(o.total_ils).toFixed(1)}</td>
                        <td style={TD}><Badge status={o.status} /></td>
                        <td style={{ ...TD, color: '#aaa' }}>{new Date(o.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                    {!oLoading && orders.length === 0 && (
                      <tr><td colSpan={5} style={{ ...TD, textAlign: 'center', padding: '30px', color: '#aaa' }}>
                        {lang === 'he' ? 'אין הזמנות עדיין' : 'No orders yet'}
                      </td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* ── PRODUCTS ── */}
            {screen === 'products' && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <span style={{ fontSize: '14px', color: '#888' }}>{products.length} {lang === 'he' ? 'מוצרים' : 'products'}</span>
                  <button style={{ background: '#1a5c38', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 18px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
                    onClick={() => { setEditProduct(null); setForm(EMPTY_FORM); setShowModal(true); }}>
                    {lang === 'he' ? '+ הוסף מוצר' : '+ Add product'}
                  </button>
                </div>

                <div style={{ background: '#fff', border: '0.5px solid #e8e8e8', borderRadius: '14px', padding: '16px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                    <thead>
                      <tr>
                        <th style={TH}>{lang === 'he' ? 'מוצר' : 'Product'}</th>
                        <th style={TH}>{lang === 'he' ? 'מק״ט' : 'SKU'}</th>
                        <th style={TH}>{lang === 'he' ? 'קטגוריה' : 'Category'}</th>
                        <th style={TH}>{lang === 'he' ? 'מחיר' : 'Price'}</th>
                        <th style={TH}>{lang === 'he' ? 'מלאי' : 'Stock'}</th>
                        <th style={TH}>{lang === 'he' ? 'אורגני' : 'Organic'}</th>
                        <th style={TH}>{lang === 'he' ? 'פעולות' : 'Actions'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pLoading && <tr><td colSpan={7} style={{ ...TD, textAlign: 'center', padding: '30px' }}>{lang === 'he' ? 'טוען...' : 'Loading...'}</td></tr>}
                      {products.map((p: any) => {
                        const name = p.name ?? p.translations?.find((t: any) => t.lang === 'he' && t.field === 'name')?.value ?? p.sku;
                        return (
                          <tr key={p.id}>
                            <td style={{ ...TD, fontWeight: 500, color: '#1a1a1a' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                {p.imageUrl
                                  ? <img src={p.imageUrl} style={{ width: '32px', height: '32px', borderRadius: '6px', objectFit: 'cover' }} />
                                  : <span style={{ fontSize: '22px' }}>{SKU_EMOJI[p.sku] ?? '📦'}</span>}
                                {name}
                              </div>
                            </td>
                            <td style={{ ...TD, fontFamily: 'monospace', color: '#888' }}>{p.sku}</td>
                            <td style={TD}>{CAT_NAMES[p.categoryId] ?? '—'}</td>
                            <td style={{ ...TD, fontWeight: 600, color: '#1a5c38' }}>₪{Number(p.priceIls).toFixed(1)}</td>
                            <td style={{ ...TD, fontWeight: 600, color: p.stockQty === 0 ? '#a32d2d' : p.stockQty <= p.lowStockThreshold ? '#b45309' : '#1a5c38' }}>{p.stockQty}</td>
                            <td style={TD}>{p.isOrganic ? '🌿' : '—'}</td>
                            <td style={{ ...TD }}>
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <button style={{ background: '#e8f5ee', color: '#1a5c38', border: '0.5px solid #1a5c38', borderRadius: '6px', padding: '3px 10px', fontSize: '11px', cursor: 'pointer' }}
                                  onClick={() => openEdit(p)}>
                                  {lang === 'he' ? 'עריכה' : 'Edit'}
                                </button>
                                <button style={{ background: '#fce8e8', color: '#a32d2d', border: '0.5px solid #a32d2d', borderRadius: '6px', padding: '3px 10px', fontSize: '11px', cursor: 'pointer' }}
                                  onClick={() => setDeleteConfirm(p.id)}>
                                  {lang === 'he' ? 'מחק' : 'Delete'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Delete modal */}
                {deleteConfirm && (
                  <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                    <div style={{ background: '#fff', borderRadius: '14px', padding: '28px', width: '340px', textAlign: 'center' }}>
                      <div style={{ fontSize: '32px', marginBottom: '12px' }}>🗑️</div>
                      <div style={{ fontSize: '16px', fontWeight: 600, marginBottom: '8px' }}>
                        {lang === 'he' ? 'למחוק מוצר?' : 'Delete product?'}
                      </div>
                      <div style={{ fontSize: '13px', color: '#888', marginBottom: '20px' }}>
                        {lang === 'he' ? 'פעולה זו אינה ניתנת לביטול.' : 'This action cannot be undone.'}
                      </div>
                      <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                        <button style={{ background: 'none', border: '0.5px solid #ddd', borderRadius: '8px', padding: '8px 20px', cursor: 'pointer' }}
                          onClick={() => setDeleteConfirm(null)}>
                          {lang === 'he' ? 'ביטול' : 'Cancel'}
                        </button>
                        <button style={{ background: '#a32d2d', color: '#fff', border: 'none', borderRadius: '8px', padding: '8px 20px', cursor: 'pointer' }}
                          onClick={handleDelete}>
                          {lang === 'he' ? 'מחק' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Add/Edit modal */}
                {showModal && (
                  <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                    <div style={{ background: '#fff', borderRadius: '16px', padding: '28px', width: '520px', maxHeight: '90vh', overflowY: 'auto' }}>
                      <div style={{ fontSize: '17px', fontWeight: 600, marginBottom: '20px' }}>
                        {editProduct ? (lang === 'he' ? 'עריכת מוצר' : 'Edit product') : (lang === 'he' ? 'הוסף מוצר' : 'Add product')}
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                        {[
                          { label: 'SKU', key: 'sku' },
                          { label: lang === 'he' ? 'מחיר (₪)' : 'Price (₪)', key: 'priceIls' },
                          { label: lang === 'he' ? 'כמות במלאי' : 'Stock qty', key: 'stockQty' },
                          { label: 'Name (EN)', key: 'nameEn' },
                          { label: 'שם (עברית)', key: 'nameHe' },
                          { label: 'اسم (عربي)', key: 'nameAr' },
                        ].map(f => (
                          <div key={f.key}>
                            <div style={{ fontSize: '12px', fontWeight: 500, color: '#555', marginBottom: '4px' }}>{f.label}</div>
                            <input
                              style={{ width: '100%', border: '0.5px solid #ddd', borderRadius: '7px', padding: '8px 10px', fontSize: '13px', outline: 'none' }}
                              value={(form as any)[f.key]}
                              onChange={e => setForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                            />
                          </div>
                        ))}

                        <div style={{ gridColumn: '1/-1' }}>
                          <div style={{ fontSize: '12px', fontWeight: 500, color: '#555', marginBottom: '4px' }}>Description (EN)</div>
                          <textarea
                            style={{ width: '100%', border: '0.5px solid #ddd', borderRadius: '7px', padding: '8px 10px', fontSize: '13px', outline: 'none', resize: 'vertical', minHeight: '60px' }}
                            value={form.descEn}
                            onChange={e => setForm(prev => ({ ...prev, descEn: e.target.value }))}
                          />
                        </div>

                        <div>
                          <div style={{ fontSize: '12px', fontWeight: 500, color: '#555', marginBottom: '4px' }}>
                            {lang === 'he' ? 'קטגוריה' : 'Category'}
                          </div>
                          <select
                            style={{ width: '100%', border: '0.5px solid #ddd', borderRadius: '7px', padding: '8px 10px', fontSize: '13px', outline: 'none' }}
                            value={form.category}
                            onChange={e => setForm(prev => ({ ...prev, category: e.target.value }))}>
                            <option value="11111111-0000-0000-0000-000000000001">🥛 מוצרי חלב וביצים</option>
                            <option value="11111111-0000-0000-0000-000000000002">🍞 לחם ומאפים</option>
                            <option value="11111111-0000-0000-0000-000000000003">🌾 מזון יבש</option>
                            <option value="11111111-0000-0000-0000-000000000004">🧃 שתייה</option>
                            <option value="11111111-0000-0000-0000-000000000005">🍿 חטיפים ומתוקים</option>
                            <option value="11111111-0000-0000-0000-000000000006">❄️ קפואים</option>
                            <option value="11111111-0000-0000-0000-000000000007">🧴 ניקיון וטואלטיקה</option>
                            <option value="11111111-0000-0000-0000-000000000008">🔥 מבצעים</option>
                            <option value="11111111-0000-0000-0000-000000000009">🆕 חדש</option>
                            <option value="11111111-0000-0000-0000-000000000010">🏆 הנמכרים ביותר</option>
                          </select>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '20px' }}>
                          <input type="checkbox" id="organic" checked={form.isOrganic}
                            onChange={e => setForm(prev => ({ ...prev, isOrganic: e.target.checked }))} />
                          <label htmlFor="organic" style={{ fontSize: '13px', cursor: 'pointer' }}>🌿 {lang === 'he' ? 'אורגני' : 'Organic'}</label>
                        </div>

                        <div style={{ gridColumn: '1/-1' }}>
                          <div style={{ fontSize: '12px', fontWeight: 500, color: '#555', marginBottom: '6px' }}>
                            {lang === 'he' ? 'תמונת מוצר' : 'Product image'}
                          </div>
                          {(form.imagePreview || editProduct?.imageUrl) && (
                            <img
                              src={form.imagePreview || editProduct?.imageUrl}
                              style={{ width: '80px', height: '80px', borderRadius: '10px', objectFit: 'cover', marginBottom: '8px', display: 'block', border: '0.5px solid #e8e8e8' }}
                            />
                          )}
                          <input type="file" accept="image/*" style={{ fontSize: '12px' }} onChange={handleImageChange} />
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '20px' }}>
                        <button
                          style={{ background: 'none', border: '0.5px solid #ddd', borderRadius: '8px', padding: '9px 20px', cursor: 'pointer', fontSize: '13px' }}
                          onClick={() => { setShowModal(false); setEditProduct(null); setForm(EMPTY_FORM); }}>
                          {lang === 'he' ? 'ביטול' : 'Cancel'}
                        </button>
                        <button
                          style={{ background: '#1a5c38', color: '#fff', border: 'none', borderRadius: '8px', padding: '9px 20px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, opacity: saving ? 0.7 : 1 }}
                          onClick={handleSave}
                          disabled={saving}>
                          {saving ? (lang === 'he' ? 'שומר...' : 'Saving...') : editProduct ? (lang === 'he' ? 'שמור שינויים' : 'Save changes') : (lang === 'he' ? 'הוסף מוצר' : 'Add product')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── INVENTORY ── */}
            {screen === 'inventory' && (
              <div style={{ background: '#fff', border: '0.5px solid #e8e8e8', borderRadius: '14px', padding: '16px' }}>
                <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>
                  {lang === 'he' ? `רמות מלאי (${inventory.length} מוצרים)` : `Stock levels (${inventory.length} products)`}
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                  <thead>
                    <tr>
                      <th style={TH}>{lang === 'he' ? 'מוצר' : 'Product'}</th>
                      <th style={TH}>{lang === 'he' ? 'מלאי' : 'Stock'}</th>
                      <th style={TH}>{lang === 'he' ? 'סף' : 'Threshold'}</th>
                      <th style={TH}>{lang === 'he' ? 'מחיר' : 'Price'}</th>
                      <th style={TH}>{lang === 'he' ? 'סטטוס' : 'Status'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {iLoading && <tr><td colSpan={5} style={{ ...TD, textAlign: 'center', padding: '30px' }}>{lang === 'he' ? 'טוען...' : 'Loading...'}</td></tr>}
                    {inventory.map((p: any) => {
                      const st = p.stock_qty === 0 ? 'out' : p.stock_qty <= p.low_stock_threshold ? 'low' : 'ok';
                      const stColor = st === 'out' ? '#a32d2d' : st === 'low' ? '#b45309' : '#1a5c38';
                      const stLabel = st === 'out'
                        ? (lang === 'he' ? 'אזל המלאי' : 'Out of stock')
                        : st === 'low'
                        ? (lang === 'he' ? 'מלאי נמוך' : 'Low stock')
                        : (lang === 'he' ? 'במלאי' : 'In stock');
                      return (
                        <tr key={p.id}>
                          <td style={{ ...TD, fontWeight: 500, color: '#1a1a1a' }}>{SKU_EMOJI[p.sku] ?? '📦'} {p.sku}</td>
                          <td style={{ ...TD, fontWeight: 700, color: stColor }}>{p.stock_qty}</td>
                          <td style={{ ...TD, color: '#aaa' }}>{p.low_stock_threshold}</td>
                          <td style={{ ...TD, fontWeight: 600, color: '#1a5c38' }}>₪{Number(p.price_ils).toFixed(1)}</td>
                          <td style={TD}><span style={{ color: stColor, fontWeight: 600, fontSize: '12px' }}>{stLabel}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* ── USERS ── */}
            {screen === 'users' && (
              <div style={{ background: '#fff', border: '0.5px solid #e8e8e8', borderRadius: '14px', padding: '16px' }}>
                <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>
                  {lang === 'he' ? `כל המשתמשים (${users.length})` : `All users (${users.length})`}
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                  <thead>
                    <tr>
                      <th style={TH}>{lang === 'he' ? 'אימייל' : 'Email'}</th>
                      <th style={TH}>{lang === 'he' ? 'שם' : 'Name'}</th>
                      <th style={TH}>{lang === 'he' ? 'תפקיד' : 'Role'}</th>
                      <th style={TH}>{lang === 'he' ? 'נקודות' : 'Points'}</th>
                      <th style={TH}>{lang === 'he' ? 'הצטרף' : 'Joined'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {uLoading && <tr><td colSpan={5} style={{ ...TD, textAlign: 'center', padding: '30px' }}>{lang === 'he' ? 'טוען...' : 'Loading...'}</td></tr>}
                    {users.map((u: any) => (
                      <tr key={u.id}>
                        <td style={{ ...TD, color: '#1a56db' }}>{u.email}</td>
                        <td style={TD}>{u.first_name ?? '—'}</td>
                        <td style={TD}>
                          <span style={{ background: u.role !== 'customer' ? '#e8f5ee' : '#f5f5f5', color: u.role !== 'customer' ? '#1a5c38' : '#888', fontSize: '11px', fontWeight: 600, padding: '2px 8px', borderRadius: '8px' }}>
                            {u.role}
                          </span>
                        </td>
                        <td style={{ ...TD, fontWeight: 600, color: '#b45309' }}>⭐ {u.loyalty_points}</td>
                        <td style={{ ...TD, color: '#aaa' }}>{new Date(u.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

          </div>
        </div>
      </div>
    </>
  );
};

export const getServerSideProps: GetServerSideProps = async ({ locale }) => ({
  props: { ...(await serverSideTranslations(locale ?? 'he', ['common'])) },
});

export default AdminPage;
