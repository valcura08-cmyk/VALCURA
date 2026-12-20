'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Trash2, ShieldCheck, Gift } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { isAddonProductId } from '@/lib/addons';

export default function CartPage() {
  const {
    items,
    giftNote,
    bottleQuantity,
    updateQuantity,
    removeFromCart,
    subtotalPayableToday,
    totalStandardValue,
    totalSavings,
  } = useCart();

  return (
    <div className="bg-white text-[#110D09] min-h-screen pb-10 sm:pb-14">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
        <h1 className="text-2xl sm:text-3xl font-serif uppercase tracking-wide text-[#110D09] pb-3 border-b border-[#E8E2D8]">
          Your Shopping Bag
        </h1>

        {items.length === 0 ? (
          <div className="py-12 sm:py-16 text-center max-w-md mx-auto space-y-4">
            <div className="w-12 h-12 rounded-full border border-[#D5CDC2] mx-auto flex items-center justify-center">
              <span className="font-serif text-xl text-[#110D09]">V</span>
            </div>
            <h2 className="text-lg sm:text-xl font-serif uppercase tracking-wide text-[#110D09]">
              Your bag is currently empty
            </h2>
            <p className="text-xs text-[#110D09]/70 font-light">
              Discover Cacao Citrine (50 ML Eau de Parfum), now available at ₹499 (MRP ₹599) with complimentary insured delivery.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
              <Link href="/product/cacao-citrine" className="btn-luxury-primary text-xs">
                Shop Cacao Citrine • ₹499
              </Link>
              <Link href="/collections/cacaoaveil" className="btn-luxury-outline text-xs">
                Explore Cacaoaveil
              </Link>
            </div>
          </div>
        ) : (
          <div className="pt-4 space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
              {/* Items Column */}
              <div className="lg:col-span-8 space-y-3">
                {items.map((item) => {
                  const isAddon = Boolean(item.isAddon || isAddonProductId(item.productId));
                  return (
                    <div
                      key={item.productId}
                      className="bg-white border border-[#E8DFD3] rounded-2xl p-4 sm:p-6 space-y-4 shadow-sm transition-all"
                    >
                      <div className="flex flex-col sm:flex-row gap-6">
                        <div className="relative w-28 h-36 bg-[#F8F5F0] border border-[#E8E2D8] rounded-xl flex-shrink-0 overflow-hidden">
                          <Image
                            src={item.image}
                            alt={item.name}
                            fill
                            className="object-cover"
                          />
                        </div>

                        <div className="flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-start justify-between">
                              <div>
                                <span className="text-[10px] tracking-widest uppercase text-[#8C6D42] font-semibold">
                                  {isAddon ? 'Atelier Add-On' : `${item.category} • ${item.volume}`}
                                </span>
                                <h2 className="text-2xl font-serif tracking-wide text-[#110D09]">
                                  {item.name}
                                </h2>
                              </div>
                              <button
                                type="button"
                                onClick={() => removeFromCart(item.productId)}
                                className="text-[#110D09]/40 hover:text-red-600 transition-colors p-1 cursor-pointer"
                                title="Remove"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center space-x-4 pt-4">
                            <div className="inline-flex items-center border border-[#D5CDC2] rounded-lg bg-[#FAF8F5] overflow-hidden">
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                                className="w-8 h-8 text-xs hover:text-[#110D09] cursor-pointer"
                              >
                                -
                              </button>
                              <span className="w-8 text-center text-xs text-[#110D09] font-semibold">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                                className="w-8 h-8 text-xs hover:text-[#110D09] cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                            {item.standardUnitPrice > item.fullUnitPrice && (
                              <span className="text-xs text-[#110D09]/50 line-through">
                                MRP ₹{item.standardUnitPrice * item.quantity}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#E8E2D8] flex items-center justify-between text-xs">
                        <span className="text-[#110D09]/70">
                          {isAddon ? 'Add-On Price' : 'Unit Price'}: ₹{item.fullUnitPrice}
                        </span>
                        <span className="text-[#110D09] font-bold text-sm">
                          Total: ₹{item.fullUnitPrice * item.quantity}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {giftNote && (
                  <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#E8DFD3] flex items-start gap-3 text-xs">
                    <Gift className="w-4 h-4 text-[#8C6D42] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-[#110D09] block">
                        Complimentary Atelier Gift Card Message
                      </span>
                      <p className="text-[#554D45] italic mt-0.5">&ldquo;{giftNote}&rdquo;</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Order Summary & Checkout Box */}
              <div className="lg:col-span-4">
                <div className="bg-white border border-[#E8DFD3] rounded-2xl p-6 sm:p-8 space-y-6 sticky top-28 shadow-md">
                  <h3 className="text-xs tracking-luxury uppercase text-[#8C6D42] border-b border-[#E8DFD3] pb-3 font-semibold">
                    Order Summary
                  </h3>

                  <div className="space-y-3 text-xs text-[#110D09]/80">
                    <div className="flex justify-between">
                      <span>MRP List Total</span>
                      <span className="line-through text-[#110D09]/40">₹{totalStandardValue}</span>
                    </div>
                    <div className="flex justify-between text-[#8C6D42] font-medium">
                      <span>Launch Savings</span>
                      <span>- ₹{totalSavings}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Insured Shipping</span>
                      <span className="text-emerald-700 uppercase text-[10px] tracking-wider font-semibold">
                        Complimentary
                      </span>
                    </div>
                    <div className="flex justify-between text-lg font-serif text-[#110D09] pt-3 border-t border-[#E8E2D8] font-bold">
                      <span>Total Payable</span>
                      <span>₹{subtotalPayableToday}</span>
                    </div>
                  </div>

                  {bottleQuantity === 0 ? (
                    <Link
                      href="/product/cacao-citrine"
                      className="w-full btn-luxury-primary flex items-center justify-center space-x-2 py-4"
                    >
                      <span>Add Cacao Citrine Bottle First</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  ) : (
                    <div className="pt-1">
                      <Link
                        href="/checkout"
                        className="w-full btn-luxury-primary flex items-center justify-center space-x-2 py-4"
                      >
                        <span>Proceed to Checkout</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  )}

                  <div className="flex items-center space-x-2 text-[11px] text-[#110D09]/50 font-light justify-center">
                    <ShieldCheck className="w-4 h-4 text-[#8C6D42]" />
                    <span>Powered by Razorpay • PCI-DSS Level 1</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
