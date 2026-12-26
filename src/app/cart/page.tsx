'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Trash2, ShieldCheck } from 'lucide-react';
import { useCart } from '@/context/CartContext';

export default function CartPage() {
  const {
    items,
    updateQuantity,
    removeFromCart,
    subtotalPayableToday,
    totalStandardValue,
    totalSavings,
  } = useCart();

  return (
    <div className="bg-[#FAF7F2] text-[#1C1611] min-h-screen pb-12 sm:pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <h1 className="text-2xl sm:text-3xl font-serif tracking-wide text-[#1C1611] pb-4 border-b border-[#E6DDD0]">
          Your Shopping Bag
        </h1>

        {items.length === 0 ? (
          <div className="py-16 text-center max-w-md mx-auto space-y-4">
            <div className="w-12 h-12 rounded-full border border-[#DDD3C3] bg-white mx-auto flex items-center justify-center">
              <span className="font-serif text-xl text-[#1C1611]">V</span>
            </div>
            <h2 className="text-lg sm:text-xl font-serif text-[#1C1611]">
              Your bag is currently empty
            </h2>
            <p className="text-xs text-[#5E544A] leading-relaxed">
              Discover Cacao Citrine &amp; Scarlet Passage (50 ML Eau de Parfum), available at ₹499 with complimentary pan-India delivery.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link href="/shop" className="btn-luxury-primary text-xs">
                Explore Fragrances · ₹499
              </Link>
              <Link href="/collections" className="btn-luxury-outline text-xs">
                Explore Collections
              </Link>
            </div>
          </div>
        ) : (
          <div className="pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
            <div className="lg:col-span-8 space-y-4">
              {items.map((item) => (
                <div
                  key={item.productId}
                  className="bg-white border border-[#E6DDD0] rounded-2xl p-4 sm:p-6 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row gap-5">
                    <div className="relative w-24 h-28 bg-[#F5EFE6] border border-[#E6DDD0] rounded-xl flex-shrink-0 overflow-hidden">
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        sizes="96px"
                        className="object-cover"
                      />
                    </div>

                    <div className="flex-1 flex flex-col justify-between">
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="text-[10px] tracking-widest uppercase text-[#8C6D42] font-medium">
                            {item.category} · {item.volume}
                          </span>
                          <h2 className="text-xl font-serif text-[#1C1611]">{item.name}</h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId)}
                          className="text-[#1C1611]/40 hover:text-red-600 transition-colors p-1 cursor-pointer"
                          title="Remove"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center space-x-4 pt-4">
                        <div className="inline-flex items-center border border-[#DDD3C3] rounded-lg bg-[#FAF7F2]">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                            className="w-8 h-8 text-xs hover:text-[#1C1611] cursor-pointer"
                          >
                            -
                          </button>
                          <span className="w-8 text-center text-xs text-[#1C1611] font-medium">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                            className="w-8 h-8 text-xs hover:text-[#1C1611] cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                        {item.standardUnitPrice > item.fullUnitPrice && (
                          <span className="text-xs text-[#8C8277] line-through">
                            MRP ₹{item.standardUnitPrice * item.quantity}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#EFE8DC] flex items-center justify-between text-xs">
                    <span className="text-[#5E544A]">Unit Price: ₹{item.fullUnitPrice}</span>
                    <span className="text-[#1C1611] font-semibold text-sm">
                      ₹{item.fullUnitPrice * item.quantity}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-4">
              <div className="bg-white border border-[#E6DDD0] rounded-2xl p-6 space-y-5 sticky top-24">
                <h3 className="text-xs tracking-[0.2em] uppercase text-[#8C6D42] border-b border-[#EFE8DC] pb-3 font-semibold">
                  Order Summary
                </h3>

                <div className="space-y-2.5 text-xs text-[#5E544A]">
                  <div className="flex justify-between">
                    <span>MRP List Total</span>
                    <span className="line-through text-[#8C8277]">₹{totalStandardValue}</span>
                  </div>
                  <div className="flex justify-between text-[#7D613D]">
                    <span>Launch Savings</span>
                    <span>- ₹{totalSavings}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Insured Shipping</span>
                    <span className="text-[#4A6B53] font-medium">Complimentary</span>
                  </div>
                  <div className="flex justify-between text-lg font-serif text-[#1C1611] pt-3 border-t border-[#EFE8DC] font-semibold">
                    <span>Total Payable</span>
                    <span>₹{subtotalPayableToday}</span>
                  </div>
                </div>

                <Link
                  href="/checkout"
                  className="w-full py-3.5 px-6 rounded-xl bg-[#1C1611] hover:bg-[#7D613D] text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-medium flex items-center justify-center space-x-2 transition-colors"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <div className="flex items-center space-x-2 text-[11px] text-[#6E6459] justify-center">
                  <ShieldCheck className="w-4 h-4 text-[#8C6D42]" />
                  <span>Powered by Razorpay · PCI-DSS Level 1</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
