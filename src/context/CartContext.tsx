'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { getAddonById, isAddonProductId } from '@/lib/addons';

export type CartPaymentPlan =
  | 'preorder_full'
  | 'preorder_deposit'
  | 'standard_full'
  | 'full'
  | 'deposit';

export interface CartItem {
  productId: string;
  name: string;
  slug: string;
  image: string;
  category: string;
  volume: string;
  quantity: number;
  isAddon?: boolean;
  paymentPlan: CartPaymentPlan;
  standardUnitPrice: number;
  fullUnitPrice: number;
  depositUnitPrice: number;
  balanceUnitPrice: number;
  reserveTotalUnitPrice: number;
}

export type AddToCartInput = Omit<
  CartItem,
  | 'standardUnitPrice'
  | 'fullUnitPrice'
  | 'depositUnitPrice'
  | 'balanceUnitPrice'
  | 'reserveTotalUnitPrice'
> & {
  standardUnitPrice?: number;
  fullUnitPrice?: number;
};

interface CartContextType {
  items: CartItem[];
  giftNote: string;
  setGiftNote: (note: string) => void;
  addToCart: (
    item: AddToCartInput,
    paymentPlan?: CartPaymentPlan,
    options?: { openDrawer?: boolean }
  ) => void;
  setDirectCheckoutSelection: (selection: AddToCartInput[], note?: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  totalQuantity: number;
  bottleQuantity: number;
  subtotalPayableToday: number;
  totalRemainingBalance: number;
  totalOrderPlanValue: number;
  totalStandardValue: number;
  totalSavings: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const DEFAULT_STANDARD_PRICE = 599;
const DEFAULT_SELLING_PRICE = 499;

function normalizeCartItem(raw: AddToCartInput): CartItem {
  const addonSpec = getAddonById(raw.productId);
  const isAddon = Boolean(raw.isAddon || addonSpec);
  const maxQty = addonSpec ? addonSpec.maxQuantity : 10;
  const qty = Math.max(1, Math.min(maxQty, Number(raw.quantity) || 1));

  const unitSell = addonSpec
    ? addonSpec.fullPrice
    : Number(raw.fullUnitPrice) > 0
    ? Number(raw.fullUnitPrice)
    : DEFAULT_SELLING_PRICE;

  const unitStd = addonSpec
    ? addonSpec.standardPrice
    : Number(raw.standardUnitPrice) > 0
    ? Number(raw.standardUnitPrice)
    : Math.max(DEFAULT_STANDARD_PRICE, unitSell);

  return {
    productId: raw.productId,
    name: addonSpec ? addonSpec.name : raw.name,
    slug: raw.slug || (addonSpec ? 'cacao-citrine' : raw.productId),
    image: addonSpec ? addonSpec.image : raw.image || '/products/cacao-citrine-1-v3.jpg',
    category: addonSpec ? addonSpec.category : raw.category,
    volume: addonSpec ? addonSpec.volume : raw.volume,
    quantity: qty,
    isAddon,
    paymentPlan: 'standard_full',
    standardUnitPrice: unitStd,
    fullUnitPrice: unitSell,
    depositUnitPrice: unitSell,
    balanceUnitPrice: 0,
    reserveTotalUnitPrice: unitSell,
  };
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [giftNote, setGiftNoteState] = useState('');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    try {
      const stored = localStorage.getItem('valcura_cart');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setItems(parsed.map((i: any) => normalizeCartItem(i)));
        }
      }
      const storedNote = localStorage.getItem('valcura_gift_note');
      if (typeof storedNote === 'string') {
        setGiftNoteState(storedNote.slice(0, 160));
      }
    } catch (e) {
      console.error('Failed to load cart from storage', e);
    }
  }, []);

  useEffect(() => {
    if (isMounted) {
      try {
        localStorage.setItem('valcura_cart', JSON.stringify(items));
        localStorage.setItem('valcura_gift_note', giftNote);
      } catch (e) {
        console.error('Failed to save cart to storage', e);
      }
    }
  }, [items, giftNote, isMounted]);

  const setGiftNote = (note: string) => {
    setGiftNoteState(note.slice(0, 160));
  };

  const addToCart = (
    item: AddToCartInput,
    _paymentPlan: CartPaymentPlan = 'standard_full',
    options?: { openDrawer?: boolean }
  ) => {
    const normalized = normalizeCartItem(item);
    const maxQty = getAddonById(normalized.productId)?.maxQuantity || 10;

    setItems((prev) => {
      const existing = prev.find((i) => i.productId === normalized.productId);
      if (existing) {
        return prev.map((i) =>
          i.productId === normalized.productId
            ? {
                ...normalized,
                quantity: Math.min(maxQty, i.quantity + normalized.quantity),
              }
            : i
        );
      }
      return [...prev, normalized];
    });

    if (options?.openDrawer !== false) {
      setIsCartOpen(true);
    }
  };

  const setDirectCheckoutSelection = (selection: AddToCartInput[], note?: string) => {
    setItems(selection.map((entry) => normalizeCartItem(entry)));
    if (typeof note === 'string') {
      setGiftNoteState(note.slice(0, 160));
    }
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    const maxQty = getAddonById(productId)?.maxQuantity || 10;
    setItems((prev) =>
      prev.map((i) =>
        i.productId === productId ? { ...i, quantity: Math.min(maxQty, quantity) } : i
      )
    );
  };

  const removeFromCart = (productId: string) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const clearCart = () => {
    setItems([]);
    setGiftNoteState('');
  };

  const totalQuantity = items.reduce((acc, i) => acc + i.quantity, 0);
  const bottleQuantity = items
    .filter((i) => !i.isAddon && !isAddonProductId(i.productId))
    .reduce((acc, i) => acc + i.quantity, 0);
  const subtotalPayableToday = items.reduce(
    (acc, i) => acc + i.quantity * (i.fullUnitPrice || DEFAULT_SELLING_PRICE),
    0
  );
  const totalRemainingBalance = 0;
  const totalOrderPlanValue = subtotalPayableToday;
  const totalStandardValue = items.reduce(
    (acc, i) => acc + i.quantity * (i.standardUnitPrice || DEFAULT_STANDARD_PRICE),
    0
  );
  const totalSavings = Math.max(0, totalStandardValue - totalOrderPlanValue);

  return (
    <CartContext.Provider
      value={{
        items,
        giftNote,
        setGiftNote,
        addToCart,
        setDirectCheckoutSelection,
        updateQuantity,
        removeFromCart,
        clearCart,
        isCartOpen,
        setIsCartOpen,
        totalQuantity,
        bottleQuantity,
        subtotalPayableToday,
        totalRemainingBalance,
        totalOrderPlanValue,
        totalStandardValue,
        totalSavings,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
