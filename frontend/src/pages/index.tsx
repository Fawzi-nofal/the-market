import type { GetServerSideProps, NextPage } from 'next';
import Head from 'next/head';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/router';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import Layout from '../components/Layout';
import ProductCard from '../components/ProductCard';
import { productsApi } from '../lib/api';

const SECTIONS = [
  { slug: 'sales',       id: '11111111-0000-0000-0000-000000000008', emoji: '🔥', en: 'Sales',          he: 'מבצעים',          ar: 'عروض' },
  { slug: 'bestsellers', id: '11111111-0000-0000-0000-000000000010', emoji: '🏆', en: 'Best Sellers',   he: 'הנמכרים ביותר',  ar: 'الأكثر مبيعاً' },
  { slug: 'new',         id: '11111111-0000-0000-0000-000000000009', emoji: '🆕', en: 'New Arrivals',   he: 'חדש',             ar: 'جديد' },
  { slug: 'dairy-eggs',  id: '11111111-0000-0000-0000-000000000001', emoji: '🥛', en: 'Dairy & Eggs',   he: 'חלב וביצים',      ar: 'ألبان وبيض' },
  { slug: 'bakery',      id: '11111111-0000-0000-0000-000000000002', emoji: '🍞', en: 'Bread & Bakery', he: 'לחם ומאפים',      ar: 'خبز ومخبوزات' },
  { slug: 'dry-food',    id: '11111111-0000-0000-0000-000000000003', emoji: '🌾', en: 'Dry Food',       he: 'מזון יבש',        ar: 'طعام جاف' },
  { slug: 'beverages',   id: '11111111-0000-0000-0000-000000000004', emoji: '🧃', en: 'Beverages',      he: 'שתייה',           ar: 'مشروبات' },
  { slug: 'snacks',      id: '11111111-0000-0000-0000-000000000005', emoji: '🍿', en: 'Snacks & Sweets',he: 'חטיפים ומתוקים', ar: 'وجبات خفيفة' },
  { slug: 'frozen',      id: '11111111-0000-0000-0000-000000000006', emoji: '❄️', en: 'Frozen',         he: 'קפואים',          ar: 'مجمدات' },
  { slug: 'cleaning',    id: '11111111-0000-0000-0000-000000000007', emoji: '🧴', en: 'Cleaning',       he: 'ניקיון וטואלטיקה',ar: 'نظافة' },
];

function localizeProducts(items: any[], lang: string) {
  return items.map((p) => {
    const t = p.translations ?? [];
    const merged = [...t.filter((x: any) => x.lang === 'en'), ...t.filter((x: any) => x.lang === lang)];
    const out: any = { ...p };
    for (const tr of merged) out[tr.field] = tr.value;
    return out;
  });
}

function Section({ section, lang, onShowAll }: { section: typeof SECTIONS[0]; lang: string; onShowAll: (slug: string) => void }) {
  const label = (section as any)[lang] ?? section.en;
  const { data, isLoading } = useQuery({
    queryKey: ['products-section', section.id],
    queryFn: () => productsApi.getAll({ category: section.id, limit: 8 }).then(r => r.data.items ?? []),
  });
  const products = localizeProducts(data ?? [], lang);
  if (!isLoading && products.length === 0) return null;

  return (
    <div style={{ marginBottom: '36px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
        <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#003380', display: 'flex', alignItems: 'center', gap: '8px', letterSpacing: '-0.3px' }}>
          <span>{section.emoji}</span> {label}
        </h2>
        <button
          onClick={() => onShowAll(section.slug)}
          style={{ background: 'none', border: '1.5px solid #0066cc', borderRadius: '20px', padding: '5px 16px', fontSize: '12px', color: '#0066cc', cursor: 'pointer', fontWeight: 700 }}>
          {lang === 'he' ? '← הצג הכל' : lang === 'ar' ? 'عرض الكل ←' : 'Show all →'}
        </button>
      </div>
      {isLoading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '12px' }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} style={{ height: '210px', background: '#ddeeff', borderRadius: '16px', animation: 'pulse 1.5s ease-in-out infinite' }} />
          ))}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '12px' }}>
          {products.slice(0, 6).map((p: any) => <ProductCard key={p.id} product={p} lang={lang} />)}
        </div>
      )}
    </div>
  );
}

function CategoryPage({ categorySlug, lang }: { categorySlug: string; lang: string }) {
  const section = SECTIONS.find(s => s.slug === categorySlug);
  const label = section ? (section as any)[lang] ?? section.en : categorySlug;
  const { data, isLoading } = useQuery({
    queryKey: ['products-cat', categorySlug],
    queryFn: () => productsApi.getAll({ category: section?.id, limit: 50 }).then(r => r.data.items ?? []),
  });
  const products = localizeProducts(data ?? [], lang);

  return (
    <div style={{ padding: '20px 0' }}>
      <h2 style={{ fontSize: '20px', fontWeight: 800, marginBottom: '18px', color: '#003380', letterSpacing: '-0.3px' }}>
        {section?.emoji} {label}
      </h2>
      {isLoading ? (
        <p style={{ color: '#6699cc' }}>{lang === 'he' ? 'טוען...' : 'Loading...'}</p>
      ) : products.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', color: '#99bbdd' }}>
          <div style={{ fontSize: '48px', marginBottom: '12px' }}>📦</div>
          <p style={{ fontWeight: 500 }}>{lang === 'he' ? 'אין מוצרים בקטגוריה זו עדיין' : 'No products in this category yet'}</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '12px' }}>
          {products.map((p: any) => <ProductCard key={p.id} product={p} lang={lang} />)}
        </div>
      )}
    </div>
  );
}

const HomePage: NextPage = () => {
  const router = useRouter();
  const lang = router.locale ?? 'he';
  const queryQ = router.query.q as string | undefined;
  const [activeSlug, setActiveSlug] = useState<string | null>(null);

  const { data: searchData, isLoading: searchLoading } = useQuery({
    queryKey: ['search', queryQ],
    queryFn: () => productsApi.search(queryQ!, {}).then(r => r.data.items ?? []),
    enabled: !!queryQ,
  });

  const BANNER = {
    en: { tag: 'FRESH DAILY', title: 'Fresh Organic Produce', sub: 'From local farms to your door in under 2 hours' },
    he: { tag: 'טרי כל יום',  title: 'תוצרת אורגנית טרייה',  sub: 'מחוות מקומיות עד הדלת תוך פחות משעתיים' },
    ar: { tag: 'طازج يومياً', title: 'منتجات عضوية طازجة',   sub: 'من المزارع المحلية إلى بابك في أقل من ساعتين' },
  };
  const b = BANNER[lang as keyof typeof BANNER] ?? BANNER.he;

  const handleCategoryChange = (slug: string) => {
    if (slug === 'all') setActiveSlug(null);
    else setActiveSlug(slug);
  };

  return (
    <>
      <Head><title>The Market</title></Head>
      <Layout onCategoryChange={handleCategoryChange}>

        {!activeSlug && !queryQ && (
          <div style={{ background: '#003380', color: '#fff', padding: '32px 20px' }}>
            <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
              <p style={{ fontSize: '11px', fontWeight: 800, color: '#66ffcc', letterSpacing: '2px', textTransform: 'uppercase', marginBottom: '10px' }}>
                {b.tag}
              </p>
              <h1 style={{ fontSize: '28px', fontWeight: 800, marginBottom: '8px', letterSpacing: '-0.5px', lineHeight: 1.2 }}>
                {b.title}
              </h1>
              <p style={{ fontSize: '14px', color: 'rgba(255,255,255,0.6)', marginBottom: '20px' }}>
                {b.sub}
              </p>
              <button
                onClick={() => router.push('/login')}
                style={{ background: '#66ffcc', color: '#003380', border: 'none', borderRadius: '24px', padding: '11px 26px', fontSize: '14px', fontWeight: 800, cursor: 'pointer' }}>
                {lang === 'he' ? 'קנה עכשיו' : lang === 'ar' ? 'تسوق الآن' : 'Shop Now'}
              </button>
            </div>
          </div>
        )}

        <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '24px 16px' }}>

          {queryQ && (
            <>
              <p style={{ fontSize: '14px', color: '#336699', marginBottom: '16px', fontWeight: 500 }}>
                {lang === 'he' ? `תוצאות עבור "${queryQ}"` : `Results for "${queryQ}"`}
              </p>
              {searchLoading ? (
                <p style={{ color: '#6699cc' }}>Loading...</p>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '12px' }}>
                  {localizeProducts(searchData ?? [], lang).map((p: any) => (
                    <ProductCard key={p.id} product={p} lang={lang} />
                  ))}
                </div>
              )}
            </>
          )}

          {!queryQ && activeSlug && (
            <CategoryPage categorySlug={activeSlug} lang={lang} />
          )}

          {!queryQ && !activeSlug && (
            <>
              {SECTIONS.map(section => (
                <Section key={section.slug} section={section} lang={lang} onShowAll={(slug) => setActiveSlug(slug)} />
              ))}
            </>
          )}

        </div>
      </Layout>

      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }`}</style>
    </>
  );
};

export const getServerSideProps: GetServerSideProps = async ({ locale }) => ({
  props: { ...(await serverSideTranslations(locale ?? 'he', ['common'])) },
});

export default HomePage;