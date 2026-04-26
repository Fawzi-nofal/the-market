import type { NextPage, GetServerSideProps } from 'next';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useQuery } from '@tanstack/react-query';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import Layout from '../../components/Layout';
import { useCartStore } from '../../store/cart.store';
import { productsApi } from '../../lib/api';

const EMOJI_MAP: Record<string, string> = {
  'AVO-001': '🥑', 'STR-002': '🍓', 'MLK-003': '🥛', 'BRD-004': '🍞',
  'GDA-005': '🧀', 'BRC-006': '🥦', 'GRP-007': '🍇', 'CAR-008': '🥕',
  'EGG-009': '🥚', 'OJU-010': '🧃', 'TOM-011': '🍅', 'CHK-012': '🍗',
};

const ProductPage: NextPage = () => {
  const router = useRouter();
  const { id } = router.query;
  const lang = router.locale ?? 'he';
  const { items, addItem, updateQty } = useCartStore();

  const { data: product, isLoading, isError } = useQuery({
    queryKey: ['product', id],
    queryFn: () => productsApi.getOne(id as string).then(r => r.data),
    enabled: !!id,
  });

  if (isLoading) return (
    <Layout>
      <div style={{ maxWidth: '700px', margin: '40px auto', padding: '0 16px' }}>
        <div style={{ height: '300px', background: '#ddeeff', borderRadius: '20px', animation: 'pulse 1.5s ease-in-out infinite' }} />
      </div>
      <style>{`@keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }`}</style>
    </Layout>
  );

  if (isError || !product) return (
    <Layout>
      <div style={{ textAlign: 'center', padding: '60px 20px', color: '#99bbdd' }}>
        <div style={{ fontSize: '48px', marginBottom: '12px' }}>📦</div>
        <p>{lang === 'he' ? 'מוצר לא נמצא' : 'Product not found'}</p>
      </div>
    </Layout>
  );

  // Localize
  const translations = product.translations ?? [];
  const getName = (l: string) => translations.find((t: any) => t.lang === l && t.field === 'name')?.value;
  const getDesc = (l: string) => translations.find((t: any) => t.lang === l && t.field === 'description')?.value;
  const name = getName(lang) ?? getName('he') ?? getName('en') ?? product.name ?? product.sku;
  const desc = getDesc(lang) ?? getDesc('he') ?? getDesc('en') ?? product.description ?? '';
  const emoji = EMOJI_MAP[product.sku] ?? '🛒';
  const price = Number(product.priceIls);
  const outOfStock = product.stockQty === 0;
  const cartItem = items[product.id];

  const T = {
    addToCart:  { en: 'Add to cart',     he: 'הוסף לסל',       ar: 'أضف للسلة' },
    outOfStock: { en: 'Out of stock',    he: 'אזל המלאי',      ar: 'نفد المخزون' },
    organic:    { en: 'Organic',         he: 'אורגני',         ar: 'عضوي' },
    inStock:    { en: 'In stock',        he: 'במלאי',          ar: 'متوفر' },
    units:      { en: 'units',           he: 'יחידות',         ar: 'وحدة' },
    back:       { en: '← Back',          he: '← חזרה',         ar: '← رجوع' },
    qty:        { en: 'Quantity',        he: 'כמות',           ar: 'الكمية' },
  };
  const t = (k: keyof typeof T) => (T[k] as any)[lang] ?? (T[k] as any).en;

  return (
    <>
      <Head><title>{name} — The Market</title></Head>
      <Layout>
        <div style={{ maxWidth: '700px', margin: '0 auto', padding: '20px 16px' }}>

          {/* Back button */}
          <button
            onClick={() => router.back()}
            style={{ background: 'none', border: 'none', color: '#0066cc', fontSize: '14px', fontWeight: 600, cursor: 'pointer', marginBottom: '16px', padding: 0 }}>
            {t('back')}
          </button>

          <div style={{ background: '#fff', borderRadius: '20px', overflow: 'hidden', border: '0.5px solid #d0e4f7' }}>

            {/* Image */}
            <div style={{ background: '#f0f7ff', height: '260px', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
              {product.imageUrl ? (
                <img src={product.imageUrl} style={{ maxHeight: '220px', maxWidth: '90%', objectFit: 'contain' }} />
              ) : (
                <span style={{ fontSize: '100px' }}>{emoji}</span>
              )}
              {product.isOrganic && (
                <div style={{ position: 'absolute', top: '14px', insetInlineStart: '14px', background: '#e8f4ff', color: '#0044aa', fontSize: '12px', fontWeight: 700, padding: '4px 12px', borderRadius: '20px', border: '1px solid #b0d4f7' }}>
                  🌿 {t('organic')}
                </div>
              )}
              {outOfStock && (
                <div style={{ position: 'absolute', inset: 0, background: 'rgba(255,255,255,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', fontWeight: 700, color: '#888' }}>
                  {t('outOfStock')}
                </div>
              )}
            </div>

            {/* Info */}
            <div style={{ padding: '24px 20px' }}>
              <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#003380', marginBottom: '6px', letterSpacing: '-0.3px' }}>
                {name}
              </h1>

              {desc && (
                <p style={{ fontSize: '14px', color: '#557799', lineHeight: 1.6, marginBottom: '16px' }}>
                  {desc}
                </p>
              )}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
                <span style={{ fontSize: '28px', fontWeight: 800, color: '#0066cc' }}>₪{price.toFixed(1)}</span>
                <span style={{ fontSize: '13px', color: outOfStock ? '#a32d2d' : '#1a7a4a', fontWeight: 600, background: outOfStock ? '#fce8e8' : '#e8f5ee', padding: '4px 12px', borderRadius: '20px' }}>
                  {outOfStock ? t('outOfStock') : `${product.stockQty} ${t('units')} ${t('inStock')}`}
                </span>
              </div>

              {/* Cart controls */}
              {!outOfStock && (
                cartItem ? (
                  <div>
                    <p style={{ fontSize: '13px', color: '#557799', marginBottom: '10px', fontWeight: 500 }}>{t('qty')}</p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <button
                        style={{ background: '#e8f4ff', color: '#0066cc', border: '1.5px solid #0066cc', width: '40px', height: '40px', borderRadius: '50%', fontSize: '22px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}
                        onClick={() => updateQty(product.id, cartItem.quantity - 1)}>−</button>
                      <span style={{ fontSize: '20px', fontWeight: 800, color: '#003380', minWidth: '30px', textAlign: 'center' }}>{cartItem.quantity}</span>
                      <button
                        style={{ background: '#e8f4ff', color: '#0066cc', border: '1.5px solid #0066cc', width: '40px', height: '40px', borderRadius: '50%', fontSize: '22px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}
                        onClick={() => updateQty(product.id, cartItem.quantity + 1)}>+</button>
                      <span style={{ fontSize: '16px', fontWeight: 700, color: '#0066cc', marginInlineStart: 'auto' }}>
                        ₪{(price * cartItem.quantity).toFixed(1)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <button
                    style={{ width: '100%', background: '#0066cc', color: '#fff', border: 'none', borderRadius: '14px', padding: '14px', fontSize: '16px', fontWeight: 800, cursor: 'pointer', letterSpacing: '-0.2px' }}
                    onClick={() => addItem({ productId: product.id, quantity: 1, price, name, emoji })}>
                    🛒 {t('addToCart')}
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      </Layout>
    </>
  );
};

export const getServerSideProps: GetServerSideProps = async ({ locale }) => ({
  props: { ...(await serverSideTranslations(locale ?? 'he', ['common'])) },
});

export default ProductPage;