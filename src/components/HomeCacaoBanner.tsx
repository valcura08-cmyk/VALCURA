'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShoppingBag, ArrowRight, Check, Bell, Loader2 } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { Product } from '@/lib/db';

interface HomeCacaoBannerProps {
  initialProduct: Product | null;
}

export default function HomeCacaoBanner({ initialProduct }: HomeCacaoBannerProps) {
  const router = useRouter();
  const { addToCart, setDirectCheckoutSelection } = useCart();

  const [product, setProduct] = useState<Product | null>(initialProduct);
  const [addedToBag, setAddedToBag] = useState(false);

  // Restock waitlist state if Cacao Citrine is sold out
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifyLoading, setNotifyLoading] = useState(false);
  const [notifyStatus, setNotifyStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/products?id=cacao-citrine', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.success && json.product) {
          setProduct(json.product);
        }
      })
      .catch(() => {
        // Fallback smoothly to SSR product
      });
    return () => {
      active = false;
    };
  }, []);

  const fullPrice = product?.fullPrice || 499;
  const standardPrice = product?.standardPrice || 599;
  const inventory = product?.inventory ?? 10;
  const isAvailable = Boolean(product ? product.isAvailable && product.inventory > 0 : true);
  const isPreorder = Boolean(product?.isPreorder);
  const canOrder = isAvailable || isPreorder;
  const productImage = product?.images?.[0] || '/products/cacao-citrine-1-v3.jpg';

  const handleAddToBag = () => {
    if (!canOrder) return;
    addToCart(
      {
        productId: product?.id || 'cacao-citrine',
        name: product?.name || 'Cacao Citrine',
        slug: product?.slug || 'cacao-citrine',
        image: productImage,
        category: product?.category || 'For All (Unisex)',
        volume: product?.volume || '50 ML',
        quantity: 1,
        paymentPlan: 'standard_full',
        standardUnitPrice: standardPrice,
        fullUnitPrice: fullPrice,
      },
      'standard_full',
      { openDrawer: false }
    );
    setAddedToBag(true);
    window.setTimeout(() => setAddedToBag(false), 2000);
  };

  const handleBuyNow = () => {
    if (!canOrder) return;
    setDirectCheckoutSelection([
      {
        productId: product?.id || 'cacao-citrine',
        name: product?.name || 'Cacao Citrine',
        slug: product?.slug || 'cacao-citrine',
        image: productImage,
        category: product?.category || 'For All (Unisex)',
        volume: product?.volume || '50 ML',
        quantity: 1,
        paymentPlan: 'standard_full',
        standardUnitPrice: standardPrice,
        fullUnitPrice: fullPrice,
      },
    ]);
    router.push('/checkout');
  };

  const handleRestockNotify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyEmail.trim()) return;
    setNotifyLoading(true);
    setNotifyStatus(null);
    try {
      const res = await fetch('/api/notify-restock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: notifyEmail.trim(),
          product: product?.name || 'Cacao Citrine',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotifyStatus({ ok: false, msg: json.error || 'Could not register.' });
      } else {
        setNotifyStatus({ ok: true, msg: 'Added to restock alerts ✓' });
        setNotifyEmail('');
      }
    } catch {
      setNotifyStatus({ ok: false, msg: 'Network error. Please retry.' });
    } finally {
      setNotifyLoading(false);
    }
  };

  const stockLabel = !canOrder
    ? 'Sold Out'
    : isPreorder && !isAvailable
    ? 'Pre-Order Open'
    : inventory <= 5
    ? `Only ${inventory} left`
    : 'In Stock';

  return (
    <section
      aria-label="Cacao Aveil Featured Campaign"
      className="px-3 sm:px-6 lg:px-8 w-full max-w-6xl mx-auto -mt-1 sm:-mt-2 mb-4 sm:mb-6"
    >
      <div className="rounded-xl sm:rounded-2xl overflow-hidden border border-[#E8DFD3] shadow-[0_12px_36px_-12px_rgba(17,13,9,0.18)] hover:border-[#8C6D42] transition-colors duration-500 bg-[#23140B] group">
        {/* Campaign Artwork with aligned clickable destinations */}
        <div className="relative w-full aspect-[1024/419] bg-[#23140B] overflow-hidden">
          <Image
            src="/brand/home-banner-cacao-aveil-v2.jpg"
            alt="VALCURA Cacao Aveil — Pure indulgence, bottled. Cacao Citrine Eau de Parfum 50 ml"
            fill
            sizes="(max-width: 768px) 100vw, 1152px"
            className="object-cover object-center transition-transform duration-700 group-hover:scale-[1.01]"
            priority
          />

          {/* Main Banner Surface -> Opens Cacao Citrine Fragrance Page */}
          <Link
            href="/product/cacao-citrine"
            className="absolute inset-0 z-10 cursor-pointer"
            aria-label="View Cacao Citrine 50 ML Eau de Parfum"
          />

          {/* Precision Hotspot aligned over the 'EXPLORE NOW' CTA inside artwork -> Cacao Aveil Collection */}
          <Link
            href="/collections/cacaoaveil"
            className="absolute left-[6%] bottom-[8%] w-[21%] h-[16%] z-20 rounded hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Explore Cacao Aveil Collection"
          />
        </div>

        {/* Live Backend-Connected Action Strip */}
        <div className="bg-[#18100A] text-[#FAF7F2] border-t border-[#3A271B] px-3.5 sm:px-6 py-2.5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Left: Real-time Price & Backend Inventory Status */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Link
              href="/product/cacao-citrine"
              className="flex items-center gap-2 hover:text-[#DFCBB5] transition-colors"
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  !canOrder
                    ? 'bg-rose-400'
                    : isPreorder && !isAvailable
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
                }`}
              />
              <span className="font-serif text-xs sm:text-sm tracking-wide font-medium">
                {product?.name || 'Cacao Citrine'}
              </span>
              <span className="text-[10px] uppercase tracking-widest text-[#CBB79E]">
                · {product?.volume || '50 ML'}
              </span>
            </Link>

            <div className="flex items-baseline gap-1.5 text-xs">
              <span className="font-semibold text-[#FAF7F2]">₹{fullPrice}</span>
              {standardPrice > fullPrice && (
                <span className="text-[10px] text-[#9E8A74] line-through">
                  ₹{standardPrice}
                </span>
              )}
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#2B1D13] border border-[#473122] text-[#DFCBB5]">
                {stockLabel}
              </span>
            </div>
          </div>

          {/* Right: Direct Cart, Express Checkout & Restock API Actions */}
          {canOrder ? (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/collections/cacaoaveil"
                className="px-3 py-1.5 rounded-lg border border-[#4A3424] hover:border-[#C5A880] text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#DFCBB5] hover:text-white transition-colors"
              >
                Explore Collection
              </Link>

              <button
                type="button"
                onClick={handleAddToBag}
                className="px-3 py-1.5 rounded-lg bg-[#2A1C12] hover:bg-[#3A271A] border border-[#563C29] text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[#FAF7F2] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {addedToBag ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Added ✓</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-3.5 h-3.5 text-[#DFCBB5]" />
                    <span>Add to Bag</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleBuyNow}
                className="px-3.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#DFCBB5] text-[#110D09] text-[10px] sm:text-[11px] uppercase tracking-[0.15em] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Buy Now · ₹{fullPrice}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <form onSubmit={handleRestockNotify} className="flex items-center gap-2">
              <input
                type="email"
                required
                value={notifyEmail}
                onChange={(e) => setNotifyEmail(e.target.value)}
                placeholder="Email for restock alert"
                className="px-3 py-1.5 rounded-lg bg-[#2A1C12] border border-[#4A3424] text-xs text-[#FAF7F2] placeholder:text-[#9E8A74] focus:outline-none focus:border-[#DFCBB5]"
              />
              <button
                type="submit"
                disabled={notifyLoading}
                className="px-3 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#DFCBB5] text-[#110D09] text-[10px] uppercase tracking-[0.14em] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {notifyLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Bell className="w-3.5 h-3.5" />
                )}
                <span>Notify Me</span>
              </button>
              {notifyStatus && (
                <span
                  className={`text-[11px] ${
                    notifyStatus.ok ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {notifyStatus.msg}
                </span>
              )}
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
