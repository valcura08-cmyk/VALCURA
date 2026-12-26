'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { X, Trash2, ArrowRight, ShieldCheck } from 'lucide-react';
import { useCart } from '@/context/CartContext';

export default function CartDrawer() {
  const {
    items,
    isCartOpen,
    setIsCartOpen,
    updateQuantity,
    removeFromCart,
    subtotalPayableToday,
    totalStandardValue,
    totalSavings,
    totalQuantity,
  } = useCart();

  useEffect(() => {
    if (!isCartOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCartOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCartOpen, setIsCartOpen]);

  if (!isCartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden animate-fade-in">
      <div
        className="absolute inset-0 bg-black/35 backdrop-blur-sm transition-opacity"
        onClick={() => setIsCartOpen(false)}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-[#FAF7F2] border-l border-[#E6DDD0] text-[#1C1611] shadow-2xl flex flex-col justify-between">
          {/* Header */}
          <div className="p-5 sm:p-6 border-b border-[#E6DDD0] flex items-center justify-between">
            <div>
              <h2 className="text-sm tracking-[0.2em] uppercase font-serif text-[#1C1611] font-semibold">
                Shopping Bag
              </h2>
              <p className="text-xs text-[#6E6459] mt-0.5">
                {items.length === 0
                  ? 'Your bag is empty'
                  : `${totalQuantity} bottle${totalQuantity === 1 ? '' : 's'} selected`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsCartOpen(false)}
              className="p-1.5 rounded-full text-[#1C1611]/60 hover:text-[#1C1611] hover:bg-[#EFE7DA] transition-colors cursor-pointer"
              aria-label="Close bag"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 divide-y divide-[#E6DDD0]">
            {items.length === 0 ? (
              <div className="py-16 text-center flex flex-col items-center justify-center space-y-4">
                <div className="w-14 h-14 rounded-full border border-[#DDD3C3] bg-white flex items-center justify-center">
                  <span className="font-serif text-xl text-[#1C1611]">V</span>
                </div>
                <p className="text-xs text-[#5E544A] leading-relaxed max-w-xs">
                  Your bag is currently empty. Discover Cacao Citrine &amp; Scarlet Passage (50 ML Eau de Parfum) at ₹499.
                </p>
                <div className="flex flex-col gap-2 w-full max-w-xs pt-1">
                  <Link
                    href="/shop"
                    onClick={() => setIsCartOpen(false)}
                    className="inline-flex items-center justify-center space-x-2 text-xs tracking-widest uppercase bg-[#1C1611] text-[#FAF7F2] px-5 py-3 hover:bg-[#7D613D] transition-all rounded-xl font-medium"
                  >
                    <span>Explore Fragrances · ₹499</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ) : (
              items.map((item) => (
                <div key={item.productId} className="pt-5 first:pt-0 space-y-3">
                  <div className="flex space-x-4">
                    <div className="relative w-20 h-24 bg-[#F3ECE1] border border-[#E6DDD0] rounded-xl overflow-hidden flex-shrink-0">
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        sizes="88px"
                        className="object-cover"
                      />
                    </div>

                    <div className="flex-1 flex flex-col justify-between min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[10px] tracking-wider uppercase text-[#8C6D42] font-medium block">
                            {item.category} · {item.volume}
                          </span>
                          <h3 className="text-base font-serif text-[#1C1611] truncate">
                            {item.name}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId)}
                          className="text-[#1C1611]/40 hover:text-red-600 transition-colors p-1 cursor-pointer"
                          title="Remove item"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        <div className="inline-flex items-center border border-[#DDD3C3] rounded-lg bg-white overflow-hidden">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                            className="w-7 h-7 text-xs text-[#1C1611] hover:bg-[#F5EFE6] transition-colors cursor-pointer"
                            aria-label={`Decrease quantity for ${item.name}`}
                          >
                            -
                          </button>
                          <span className="w-7 text-center text-xs font-medium text-[#1C1611]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                            className="w-7 h-7 text-xs text-[#1C1611] hover:bg-[#F5EFE6] transition-colors cursor-pointer"
                          >
                            +
                          </button>
                        </div>

                        <div className="text-right">
                          <span className="text-sm font-medium text-[#1C1611] block">
                            ₹{item.fullUnitPrice * item.quantity}
                          </span>
                          {item.standardUnitPrice > item.fullUnitPrice && (
                            <span className="text-[10px] text-[#8C8277] line-through block">
                              ₹{item.standardUnitPrice * item.quantity}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Cart Footer & Checkout */}
          {items.length > 0 && (
            <div className="p-5 sm:p-6 border-t border-[#E6DDD0] bg-[#F5EFE6] space-y-4">
              <div className="space-y-1.5 text-xs text-[#5E544A]">
                <div className="flex justify-between">
                  <span>MRP Total</span>
                  <span className="line-through text-[#8C8277]">₹{totalStandardValue}</span>
                </div>
                <div className="flex justify-between text-[#7D613D]">
                  <span>Launch Savings</span>
                  <span>- ₹{totalSavings}</span>
                </div>
                <div className="flex justify-between">
                  <span>Shipping</span>
                  <span className="text-[#4A6B53] font-medium">Complimentary</span>
                </div>
                <div className="flex justify-between items-baseline text-base font-serif text-[#1C1611] pt-2 border-t border-[#E2D8C9]">
                  <span className="font-semibold">Total</span>
                  <span className="text-[#1C1611] font-semibold text-xl">
                    ₹{subtotalPayableToday}
                  </span>
                </div>
              </div>

              <div className="pt-1">
                <Link
                  href="/checkout"
                  onClick={() => setIsCartOpen(false)}
                  className="w-full py-3.5 px-6 rounded-xl bg-[#1C1611] hover:bg-[#7D613D] text-[#FAF7F2] text-xs tracking-[0.18em] uppercase font-medium flex items-center justify-center space-x-2 transition-colors"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <div className="flex items-center justify-center space-x-2 text-[10px] text-[#6E6459] mt-3">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#8C6D42]" />
                  <span>Powered by Razorpay · 256-Bit SSL Encrypted</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
