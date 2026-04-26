import React from 'react';
import { useCartStore } from '../store/cart.store';
import { useRouter } from 'next/dist/client/components/navigation';


const EMOJI_MAP: Record<string, string> = {
  'AVO-001': '🥑', 'STR-002': '🍓', 'MLK-003': '🥛', 'BRD-004': '🍞',
  'GDA-005': '🧀', 'BRC-006': '🥦', 'GRP-007': '🍇', 'CAR-008': '🥕',
  'EGG-009': '🥚', 'OJU-010': '🧃', 'TOM-011': '🍅', 'CHK-012': '🍗',
};

export interface Product {
  id: string; sku: string; name?: string; description?: string;
  priceIls: number; priceUsd?: number; stockQty: number;
  isOrganic?: boolean; isActive?: boolean; translations?: any[];
  imageUrl?: string;
}

function getEmoji(sku: string) { return EMOJI_MAP[sku] ?? '🛒'; }

export default function ProductCard({ product, lang = 'en' }: { product: Product; lang?: string }) {
  const { items, addItem, updateQty } = useCartStore();
  const cartItem = items[product.id];
  const name = product.name ?? product.sku;
  const price = Number(product.priceIls);
  const outOfStock = product.stockQty === 0;

  const s: Record<string, React.CSSProperties> = {
    card: { background: '#fff', border: '0.5px solid #e8e8e8', borderRadius: '14px', overflow: 'hidden', cursor: 'pointer', transition: 'border-color 0.15s', position: 'relative' },
    imgBox: { background: '#f5f5f3', height: '110px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '52px', position: 'relative' },
    organicBadge: { position: 'absolute', top: '6px', insetInlineStart: '6px', background: '#e8f4ff', color: '#0044aa', fontSize: '10px', fontWeight: 600, padding: '2px 7px', borderRadius: '8px' },
    outBadge: { position: 'absolute', inset: 0, background: 'rgba(255,255,255,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px', color: '#888', fontWeight: 500 },
    info: { padding: '10px 10px 12px' },
    name: { fontSize: '13px', fontWeight: 500, color: '#1a1a1a', lineHeight: 1.3, marginBottom: '6px', minHeight: '34px' },
    footer: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
    price: { fontSize: '15px', fontWeight: 700, color: '#0066cc' },
    addBtn: { background: '#0066cc', color: '#fff', border: 'none', width: '30px', height: '30px', borderRadius: '50%', fontSize: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1 },
    qtyWrap: { display: 'flex', alignItems: 'center', gap: '6px' },
    qtyBtn: { background: '#e8f4ff', color: '#0066cc', border: '0.5px solid #0066cc', width: '26px', height: '26px', borderRadius: '50%', fontSize: '16px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 },
    qtyNum: { fontSize: '14px', fontWeight: 700, color: '#0066cc', minWidth: '16px', textAlign: 'center' },
  };

  const outLabel = lang === 'he' ? 'אזל המלאי' : lang === 'ar' ? 'نفد المخزون' : 'Out of stock';
  const router = useRouter ? useRouter() : null;

  return (
     <div style={s.card} onClick={() => router?.push(`/product/${product.id}`)}>
      <div style={s.imgBox}>
        {product.imageUrl ? (
          <img src={product.imageUrl} style={{ width:'80px', height:'80px', objectFit:'cover', borderRadius:'8px' }} />
        ) : (
          <span>{getEmoji(product.sku)}</span>
        )}
        
        {product.isOrganic && <span style={s.organicBadge}>🌿 {lang === 'he' ? 'אורגני' : lang === 'ar' ? 'عضوي' : 'Organic'}</span>}
        {outOfStock && <div style={s.outBadge}>{outLabel}</div>}
      </div>
      <div style={s.info}>
        <div style={s.name}>{name}</div>
        <div style={s.footer}>
          <span style={s.price}>₪{price.toFixed(1)}</span>
          {!outOfStock && (
            cartItem ? (
              <div style={s.qtyWrap}>
                <button style={s.qtyBtn} onClick={() => updateQty(product.id, cartItem.quantity - 1)}>−</button>
                <span style={s.qtyNum}>{cartItem.quantity}</span>
                <button style={s.qtyBtn} onClick={() => updateQty(product.id, cartItem.quantity + 1)}>+</button>
              </div>
            ) : (
              <button style={s.addBtn} onClick={() => addItem({ productId: product.id, quantity: 1, price, name, emoji: getEmoji(product.sku) })}>+</button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
