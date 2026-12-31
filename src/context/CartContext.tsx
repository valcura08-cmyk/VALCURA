'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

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
  addToCart: (
    item: AddToCartInput,
    paymentPlan?: CartPaymentPlan,
    options?: { openDrawer?: boolean }
  ) => void;
  setDirectCheckoutSelection: (selection: AddToCartInput[]) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  totalQuantity: number;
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
  const unitSell =
    Number(raw.fullUnitPrice) > 0 ? Number(raw.fullUnitPrice) : DEFAULT_SELLING_PRICE;
  const unitStd =
    Number(raw.standardUnitPrice) > 0
      ? Number(raw.standardUnitPrice)
      : Math.max(DEFAULT_STANDARD_PRICE, unitSell);

  const resolvedImage =
    raw.productId === 'cacao-citrine' && (!raw.image || raw.image.includes('cacao-citrine-'))
      ? '/products/cacao-citrine-1-v5.jpg'
      : raw.image || '/products/cacao-citrine-1-v5.jpg';

  return {
    productId: raw.productId,
    name: raw.name,
    slug: raw.slug || raw.productId,
    image: resolvedImage,
    category: raw.category,
    volume: raw.volume,
    quantity: Math.max(1, Math.min(10, Number(raw.quantity) || 1)),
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
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    try {
      const stored = localStorage.getItem('valcura_cart');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setItems(
            parsed
              .filter((i: any) => i && typeof i.productId === 'string' && !i.productId.startsWith('addon-'))
              .map((i: any) => normalizeCartItem(i))
          );
        }
      }
    } catch (e) {
      console.error('Failed to load cart from storage', e);
    }
  }, []);

  useEffect(() => {
    if (isMounted) {
      try {
        localStorage.setItem('valcura_cart', JSON.stringify(items));
      } catch (e) {
        console.error('Failed to save cart to storage', e);
      }
    }
  }, [items, isMounted]);

  const addToCart = (
    item: AddToCartInput,
    _paymentPlan: CartPaymentPlan = 'standard_full',
    options?: { openDrawer?: boolean }
  ) => {
    const normalized = normalizeCartItem(item);
    setItems((prev) => {
      const existing = prev.find((i) => i.productId === normalized.productId);
      if (existing) {
        return prev.map((i) =>
          i.productId === normalized.productId
            ? {
                ...normalized,
                quantity: Math.min(10, i.quantity + normalized.quantity),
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

  const setDirectCheckoutSelection = (selection: AddToCartInput[]) => {
    setItems(selection.map((entry) => normalizeCartItem(entry)));
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.productId === productId ? { ...i, quantity: Math.min(10, quantity) } : i
      )
    );
  };

  const removeFromCart = (productId: string) => {
    setItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const clearCart = () => {
    setItems([]);
  };

  const totalQuantity = items.reduce((acc, i) => acc + i.quantity, 0);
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
        addToCart,
        setDirectCheckoutSelection,
        updateQuantity,
        removeFromCart,
        clearCart,
        isCartOpen,
        setIsCartOpen,
        totalQuantity,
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
