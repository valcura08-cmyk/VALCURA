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
  addToCart: (item: AddToCartInput, paymentPlan?: CartPaymentPlan) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  updatePaymentPlan: (productId: string, plan: CartPaymentPlan) => void;
  updateAllPaymentPlans: (plan: CartPaymentPlan) => void;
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
          const normalized = parsed.map((i: any) => {
            const unitSell =
              Number(i.fullUnitPrice) > 0 && Number(i.fullUnitPrice) !== 399
                ? Number(i.fullUnitPrice)
                : DEFAULT_SELLING_PRICE;
            const unitStd =
              Number(i.standardUnitPrice) > 0
                ? Number(i.standardUnitPrice)
                : Math.max(DEFAULT_STANDARD_PRICE, unitSell);

            return {
              ...i,
              image:
                i.image && !String(i.image).includes('perfume-front')
                  ? i.image
                  : '/products/cacao-citrine-1-v3.jpg',
              standardUnitPrice: unitStd,
              fullUnitPrice: unitSell,
              depositUnitPrice: unitSell,
              balanceUnitPrice: 0,
              reserveTotalUnitPrice: unitSell,
              paymentPlan: 'standard_full' as CartPaymentPlan,
            };
          });
          setItems(normalized);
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

  const addToCart = (item: AddToCartInput, _paymentPlan: CartPaymentPlan = 'standard_full') => {
    const unitSell =
      Number(item.fullUnitPrice) > 0 ? Number(item.fullUnitPrice) : DEFAULT_SELLING_PRICE;
    const unitStd =
      Number(item.standardUnitPrice) > 0
        ? Number(item.standardUnitPrice)
        : Math.max(DEFAULT_STANDARD_PRICE, unitSell);

    setItems((prev) => {
      const existing = prev.find((i) => i.productId === item.productId);
      if (existing) {
        return prev.map((i) =>
          i.productId === item.productId
            ? {
                ...i,
                quantity: Math.min(10, i.quantity + item.quantity),
                paymentPlan: 'standard_full',
                standardUnitPrice: unitStd,
                fullUnitPrice: unitSell,
                depositUnitPrice: unitSell,
                balanceUnitPrice: 0,
                reserveTotalUnitPrice: unitSell,
              }
            : i
        );
      }
      return [
        ...prev,
        {
          ...item,
          paymentPlan: 'standard_full',
          standardUnitPrice: unitStd,
          fullUnitPrice: unitSell,
          depositUnitPrice: unitSell,
          balanceUnitPrice: 0,
          reserveTotalUnitPrice: unitSell,
        },
      ];
    });
    setIsCartOpen(true);
  };

  const updateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, quantity: Math.min(10, quantity) } : i))
    );
  };

  const updatePaymentPlan = (productId: string, plan: CartPaymentPlan) => {
    setItems((prev) =>
      prev.map((i) => (i.productId === productId ? { ...i, paymentPlan: plan } : i))
    );
  };

  const updateAllPaymentPlans = (plan: CartPaymentPlan) => {
    setItems((prev) => prev.map((i) => ({ ...i, paymentPlan: plan })));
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
        updateQuantity,
        updatePaymentPlan,
        updateAllPaymentPlans,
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
