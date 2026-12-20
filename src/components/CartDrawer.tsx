'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { X, Trash2, ArrowRight, ShieldCheck, Plus, Gift } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { CATALOG_ADDONS, isAddonProductId } from '@/lib/addons';

export default function CartDrawer() {
  const {
    items,
    giftNote,
    isCartOpen,
    setIsCartOpen,
    addToCart,
    updateQuantity,
    removeFromCart,
    subtotalPayableToday,
    totalStandardValue,
    totalSavings,
    bottleQuantity,
    totalQuantity,
  } = useCart();

  if (!isCartOpen) return null;

  const missingAddons = CATALOG_ADDONS.filter(
    (addon) => !items.some((item) => item.productId === addon.id)
  );

  const handleQuickAddAddon = (addonId: string) => {
    const addon = CATALOG_ADDONS.find((a) => a.id === addonId);
    if (!addon) return;
    addToCart(
      {
        productId: addon.id,
        name: addon.name,
        slug: 'cacao-citrine',
        image: addon.image,
        category: addon.category,
        volume: addon.volume,
        quantity: 1,
        isAddon: true,
        paymentPlan: 'standard_full',
        standardUnitPrice: addon.standardPrice,
        fullUnitPrice: addon.fullPrice,
      },
      'standard_full',
      { openDrawer: true }
    );
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden animate-fade-in">
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-sm transition-opacity"
        onClick={() => setIsCartOpen(false)}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white border-l border-[#E8E2D8] text-[#110D09] shadow-2xl flex flex-col justify-between">
          {/* Header */}
          <div className="p-5 sm:p-6 border-b border-[#E8E2D8] flex items-center justify-between bg-[#FAF7F2]">
            <div>
              <h2 className="text-sm tracking-luxury uppercase font-serif text-[#110D09] font-bold">
                Shopping Bag
              </h2>
              <p className="text-xs text-[#6E6459] mt-0.5">
                {items.length === 0
                  ? 'Your bag is empty'
                  : `${bottleQuantity} bottle${bottleQuantity === 1 ? '' : 's'}${
                      totalQuantity > bottleQuantity
                        ? ` · ${totalQuantity - bottleQuantity} add-on`
                        : ''
                    }`}
              </p>
            </div>
            <button
              onClick={() => setIsCartOpen(false)}
              className="p-1.5 rounded-full text-[#110D09]/60 hover:text-[#110D09] hover:bg-[#EFE7DA] transition-colors cursor-pointer"
              aria-label="Close bag"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
            {items.length === 0 ? (
              <div className="py-16 text-center flex flex-col items-center justify-center space-y-4">
                <div className="w-16 h-16 rounded-full border border-[#D5CDC2] bg-[#FAF7F2] flex items-center justify-center">
                  <span className="font-serif text-2xl text-[#110D09]">V</span>
                </div>
                <p className="text-xs text-[#554D45] leading-relaxed max-w-xs">
                  Your bag is currently empty. Discover Cacao Citrine (50 ML Eau de Parfum · 20% Oil) now at ₹499.
                </p>
                <div className="flex flex-col gap-2 w-full max-w-xs pt-1">
                  <Link
                    href="/product/cacao-citrine"
                    onClick={() => setIsCartOpen(false)}
                    className="inline-flex items-center justify-center space-x-2 text-xs tracking-luxury uppercase bg-[#110D09] text-white px-5 py-3 hover:bg-[#8C6D42] transition-all rounded-xl font-bold shadow-sm"
                  >
                    <span>Shop Cacao Citrine · ₹499</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href="/collections/cacaoaveil"
                    onClick={() => setIsCartOpen(false)}
                    className="inline-flex items-center justify-center space-x-2 text-xs tracking-luxury uppercase text-[#110D09] border border-[#C9BCAB] px-5 py-2.5 hover:bg-[#FAF6EE] transition-all rounded-xl font-bold"
                  >
                    <span>Explore Cacaoaveil</span>
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="divide-y divide-[#EFE8DC] space-y-4">
                  {items.map((item) => {
                    const isAddon = Boolean(item.isAddon || isAddonProductId(item.productId));
                    return (
                      <div key={item.productId} className="pt-4 first:pt-0 space-y-3">
                        <div className="flex space-x-3.5">
                          <div className="relative w-16 h-20 sm:w-20 sm:h-24 bg-[#F8F5F0] border border-[#E8DFD3] rounded-xl overflow-hidden flex-shrink-0 shadow-sm">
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
                                <span className="text-[10px] tracking-wider uppercase text-[#8C6D42] font-semibold block">
                                  {isAddon ? 'Atelier Add-On' : `${item.category} · ${item.volume}`}
                                </span>
                                <h3 className="text-sm sm:text-base font-serif font-bold text-[#110D09] truncate">
                                  {item.name}
                                </h3>
                              </div>
                              <button
                                onClick={() => removeFromCart(item.productId)}
                                className="text-[#110D09]/40 hover:text-red-600 transition-colors p-1 cursor-pointer"
                                title="Remove item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="flex items-center justify-between pt-2">
                              <div className="inline-flex items-center border border-[#D5CDC2] rounded-lg bg-[#FAF8F5] overflow-hidden">
                                <button
                                  onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                                  className="w-7 h-7 text-xs text-[#110D09] hover:bg-[#EFE7DA] transition-colors cursor-pointer"
                                >
                                  -
                                </button>
                                <span className="w-7 text-center text-xs font-bold text-[#110D09]">
                                  {item.quantity}
                                </span>
                                <button
                                  onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                                  className="w-7 h-7 text-xs text-[#110D09] hover:bg-[#EFE7DA] transition-colors cursor-pointer"
                                >
                                  +
                                </button>
                              </div>

                              <div className="text-right">
                                <span className="text-xs font-bold text-[#110D09] block">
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
                    );
                  })}
                </div>

                {giftNote && (
                  <div className="p-3 rounded-xl bg-[#FAF6EE] border border-[#E6DDD0] flex items-start gap-2.5 text-xs">
                    <Gift className="w-4 h-4 text-[#8C6D42] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <span className="font-semibold text-[#110D09] block">
                        Complimentary Gift Card Included
                      </span>
                      <p className="text-[11px] text-[#554D45] italic truncate">
                        &ldquo;{giftNote}&rdquo;
                      </p>
                    </div>
                  </div>
                )}

                {/* Quick Atelier Add-On Upsells */}
                {bottleQuantity > 0 && missingAddons.length > 0 && (
                  <div className="pt-3 border-t border-[#EFE8DC] space-y-2.5">
                    <span className="text-[10px] uppercase tracking-widest text-[#8C6D42] font-bold block">
                      Complete Your Ritual · Add-Ons
                    </span>
                    <div className="space-y-2">
                      {missingAddons.map((addon) => (
                        <div
                          key={addon.id}
                          className="p-2.5 rounded-xl bg-[#FAF8F4] border border-[#E6DDD0] flex items-center gap-2.5"
                        >
                          <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-[#F4ECE1] border border-[#E6DDD0] shrink-0">
                            <Image
                              src={addon.image}
                              alt={addon.name}
                              fill
                              sizes="44px"
                              className="object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-[#110D09] truncate">
                              {addon.name}
                            </p>
                            <div className="flex items-center gap-1.5 text-[10px]">
                              <span className="font-bold text-[#110D09]">₹{addon.fullPrice}</span>
                              <span className="text-[#8C8277] line-through">₹{addon.standardPrice}</span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleQuickAddAddon(addon.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#110D09] hover:text-white border border-[#C9BCAB] text-[10px] font-bold uppercase tracking-wider text-[#110D09] transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Cart Footer & Checkout */}
          {items.length > 0 && (
            <div className="p-5 sm:p-6 border-t border-[#E8E2D8] bg-[#FAF7F2] space-y-4">
              <div className="space-y-1.5 text-xs text-[#554D45]">
                <div className="flex justify-between">
                  <span>MRP Value</span>
                  <span className="line-through text-[#8C8277]">₹{totalStandardValue}</span>
                </div>
                <div className="flex justify-between text-[#8C6D42] font-medium">
                  <span>Launch Offer Savings</span>
                  <span>- ₹{totalSavings}</span>
                </div>
                <div className="flex justify-between">
                  <span>Insured Pan-India Delivery</span>
                  <span className="text-emerald-700 font-semibold uppercase text-[11px]">
                    Complimentary
                  </span>
                </div>
                <div className="flex justify-between items-baseline text-base font-serif text-[#110D09] pt-2 border-t border-[#E5DDD0]">
                  <span className="font-bold">Total Payable</span>
                  <span className="text-[#110D09] font-bold text-xl">
                    ₹{subtotalPayableToday}
                  </span>
                </div>
              </div>

              {bottleQuantity === 0 ? (
                <Link
                  href="/product/cacao-citrine"
                  onClick={() => setIsCartOpen(false)}
                  className="w-full btn-luxury-primary py-3.5 px-6 text-xs tracking-luxury uppercase font-medium flex items-center justify-center space-x-2"
                >
                  <span>Add Cacao Citrine Bottle First</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <div className="pt-1">
                  <Link
                    href="/checkout"
                    onClick={() => setIsCartOpen(false)}
                    className="w-full btn-luxury-primary py-3.5 px-6 text-xs tracking-luxury uppercase font-medium flex items-center justify-center space-x-2"
                  >
                    <span>Proceed to Checkout · ₹{subtotalPayableToday}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <div className="flex items-center justify-center space-x-2 text-[10px] text-[#6E6459] mt-3">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#8C6D42]" />
                    <span>Powered by Razorpay · 256-Bit SSL Encrypted</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
