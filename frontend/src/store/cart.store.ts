import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CartItem {
  productId: string;
  quantity: number;
  price: number;
  name: string;
  emoji?: string;
}

interface CartState {
  items: Record<string, CartItem>;
  addItem: (item: CartItem) => void;
  removeItem: (productId: string) => void;
  updateQty: (productId: string, qty: number) => void;
  clear: () => void;
  total: () => number;
  count: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: {},

      addItem: (item) => set((s) => ({
        items: {
          ...s.items,
          [item.productId]: {
            ...item,
            quantity: (s.items[item.productId]?.quantity ?? 0) + item.quantity,
          },
        },
      })),

      removeItem: (id) => set((s) => {
        const { [id]: _, ...rest } = s.items;
        return { items: rest };
      }),

      updateQty: (id, qty) => set((s) => {
        if (qty <= 0) { const { [id]: _, ...rest } = s.items; return { items: rest }; }
        return { items: { ...s.items, [id]: { ...s.items[id], quantity: qty } } };
      }),

      clear: () => set({ items: {} }),
      total: () => Object.values(get().items).reduce((s, i) => s + i.price * i.quantity, 0),
      count: () => Object.values(get().items).reduce((s, i) => s + i.quantity, 0),
    }),
    { name: 'market-cart' },
  ),
);
