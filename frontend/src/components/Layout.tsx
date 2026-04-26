import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useTranslation } from 'next-i18next';
import { useCartStore } from '../store/cart.store';
import { useAuthStore } from '../store/auth.store';

const LANGS = [{ code: 'en', label: 'EN' }, { code: 'he', label: 'עב' }, { code: 'ar', label: 'عر' }];

const langBtnStyle = (active: boolean): React.CSSProperties => ({
  padding: '3px 10px', borderRadius: '20px', fontSize: '11px', fontWeight: 500, cursor: 'pointer', border: 'none',
  background: active ? '#fff' : 'rgba(255,255,255,0.15)',
  color: active ? '#0066cc' : 'rgba(255,255,255,0.85)',
});

const navItemStyle = (active: boolean): React.CSSProperties => ({
  padding: '6px 14px', borderRadius: '20px', fontSize: '13px', fontWeight: active ? 700 : 400, cursor: 'pointer',
  whiteSpace: 'nowrap',
  border: active ? '1.5px solid #0066cc' : '1px solid #d0e4f7',
  background: active ? '#0066cc' : '#fff',
  color: active ? '#fff' : '#336699',
  display: 'flex', alignItems: 'center', gap: '5px',
  transition: 'all 0.15s',
});

const S: Record<string, React.CSSProperties> = {
  header: {
    background: '#0066cc',
    color: '#fff',
    padding: '10px 16px',
    display: 'flex', alignItems: 'center', gap: '10px',
    position: 'sticky', top: 0, zIndex: 100,
    flexWrap: 'wrap',
    borderBottom: '1px solid rgba(0,0,0,0.08)',
  },
  logo: { fontSize: '19px', fontWeight: 800, color: '#fff', whiteSpace: 'nowrap', letterSpacing: '-0.5px' },
  accent: { color: '#66ffcc' },
  searchWrap: {
    flex: 1, minWidth: '120px',
    background: '#fff',
    border: 'none',
    borderRadius: '20px',
    display: 'flex', alignItems: 'center', padding: '0 12px', gap: '6px',
  },
  searchInput: { background: 'none', border: 'none', outline: 'none', color: '#003380', fontSize: '13px', flex: 1, padding: '7px 0' },
  cartBtn: { position: 'relative', background: 'rgba(255,255,255,0.15)', border: '1px solid rgba(255,255,255,0.25)', borderRadius: '20px', cursor: 'pointer', color: '#fff', fontSize: '18px', padding: '4px 10px' },
  badge: {
    position: 'absolute', top: '-6px', right: '-6px',
    background: '#66ffcc', color: '#003380',
    fontSize: '10px', fontWeight: 800,
    width: '17px', height: '17px', borderRadius: '50%',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  nav: {
    background: '#fff',
    borderBottom: '2px solid #e8f4ff',
    padding: '10px 16px',
    display: 'flex', gap: '8px', overflowX: 'auto',
  },
  footer: {
    background: '#003380',
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
    padding: '24px 20px',
    fontSize: '13px',
    marginTop: '48px',
    borderTop: '1px solid rgba(102,255,204,0.15)',
  },
};

const CATS = [
  { key: 'all',         emoji: '🏠', en: 'All',              he: 'הכל',              ar: 'الكل' },
  { key: 'dairy-eggs',  emoji: '🥛', en: 'Dairy & Eggs',     he: 'חלב וביצים',       ar: 'ألبان وبيض' },
  { key: 'bakery',      emoji: '🍞', en: 'Bread & Bakery',   he: 'לחם ומאפים',       ar: 'خبز ومخبوزات' },
  { key: 'dry-food',    emoji: '🌾', en: 'Dry Food',         he: 'מזון יבש',         ar: 'طعام جاف' },
  { key: 'beverages',   emoji: '🧃', en: 'Beverages',        he: 'שתייה',            ar: 'مشروبات' },
  { key: 'snacks',      emoji: '🍿', en: 'Snacks & Sweets',  he: 'חטיפים ומתוקים',  ar: 'وجبات خفيفة' },
  { key: 'frozen',      emoji: '❄️', en: 'Frozen',           he: 'קפואים',           ar: 'مجمدات' },
  { key: 'cleaning',    emoji: '🧴', en: 'Cleaning',         he: 'ניקיון',           ar: 'نظافة' },
  { key: 'sales',       emoji: '🔥', en: '🔥 Sales',         he: '🔥 מבצעים',        ar: '🔥 عروض' },
  { key: 'new',         emoji: '🆕', en: '🆕 New',           he: '🆕 חדש',           ar: '🆕 جديد' },
  { key: 'bestsellers', emoji: '🏆', en: '🏆 Best Sellers',  he: '🏆 הנמכרים',       ar: '🏆 الأكثر' },
];

export default function Layout({ children, onCategoryChange }: { children: React.ReactNode; onCategoryChange?: (slug: string) => void }) {
  const router = useRouter();
  const { t } = useTranslation('common');
  const count = useCartStore((s) => s.count());
  const { isAuthenticated, user, logout } = useAuthStore();
  const [search, setSearch] = React.useState('');
  const [activecat, setActiveCat] = React.useState('all');
  const lang = router.locale ?? 'he';

  const switchLang = (l: string) => router.push(router.pathname, router.asPath, { locale: l });

  const handleSearch = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && search.trim()) router.push(`/?q=${encodeURIComponent(search.trim())}`);
  };

  const handleCat = (slug: string) => {
    setActiveCat(slug);
    onCategoryChange?.(slug);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f0f7ff' }}>
      <header style={S.header}>
        <Link href="/" style={S.logo}>The <span style={S.accent}>Market</span></Link>

        <div style={S.searchWrap}>
          <span style={{ fontSize: '13px', opacity: 0.7 }}>🔍</span>
          <input
            style={S.searchInput}
            placeholder={lang === 'he' ? 'חיפוש מוצרים...' : lang === 'ar' ? 'البحث...' : 'Search products...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleSearch}
          />
        </div>

        <div style={{ display: 'flex', gap: '4px' }}>
          {LANGS.map((l) => (
            <button key={l.code} style={langBtnStyle(lang === l.code)} onClick={() => switchLang(l.code)}>
              {l.label}
            </button>
          ))}
        </div>

        {isAuthenticated ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Link href="/account" style={{ fontSize: '12px', color: 'rgba(255,255,255,0.85)', whiteSpace: 'nowrap' }}>
              {user?.email}
            </Link>
            <button onClick={logout} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.55)', fontSize: '12px', cursor: 'pointer' }}>
              {lang === 'he' ? 'יציאה' : lang === 'ar' ? 'خروج' : 'Logout'}
            </button>
          </div>
        ) : (
          <Link href="/login" style={{ fontSize: '13px', fontWeight: 600, color: '#66ffcc', whiteSpace: 'nowrap' }}>
            {lang === 'he' ? 'כניסה' : lang === 'ar' ? 'دخول' : 'Login'}
          </Link>
        )}

        <button style={S.cartBtn} onClick={() => router.push('/cart')}>
          🛒
          {count > 0 && <span style={S.badge}>{count}</span>}
        </button>
      </header>

      <nav style={S.nav} className="scrollbar-hide">
        {CATS.map((c) => (
          <button key={c.key} style={navItemStyle(activecat === c.key)} onClick={() => handleCat(c.key)}>
            <span style={{ fontSize: '14px' }}>{c.emoji}</span>
            <span>{(c as any)[lang] ?? c.en}</span>
          </button>
        ))}
      </nav>

      <main>{children}</main>

      <footer style={S.footer}>
        © {new Date().getFullYear()} The Market —{' '}
        {lang === 'he' ? 'כל הזכויות שמורות' : lang === 'ar' ? 'جميع الحقوق محفوظة' : 'All rights reserved'}
      </footer>
    </div>
  );
}
