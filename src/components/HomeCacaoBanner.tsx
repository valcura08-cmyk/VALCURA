'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Product } from '@/lib/db';

interface HomeCacaoBannerProps {
  initialProduct: Product | null;
}

export default function HomeCacaoBanner({ initialProduct }: HomeCacaoBannerProps) {
  const [product, setProduct] = useState<Product | null>(initialProduct);

  // Sync live backend stock & price cleanly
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
        // Fallback smoothly to SSR state
      });
    return () => {
      active = false;
    };
  }, []);

  const price = product?.fullPrice || 499;
  const available = Boolean(product ? product.isAvailable && product.inventory > 0 : true);
  const bannerLabel = `VALCURA Cacao Aveil — Cacao Citrine 50 ML · ₹${price} · ${
    available ? 'Available Now' : 'View Details'
  }`;

  return (
    <section
      aria-label="Cacao Aveil Featured Banner"
      className="px-3 sm:px-6 lg:px-8 w-full max-w-[820px] mx-auto pt-3 sm:pt-4 mb-2 sm:mb-3"
    >
      <div className="relative w-full aspect-[1024/365] rounded-xl sm:rounded-2xl overflow-hidden border border-[#E8DFD3] shadow-[0_10px_28px_-12px_rgba(17,13,9,0.16)] hover:border-[#8C6D42] transition-colors duration-500 bg-[#23140B] group">
        <Image
          src="/brand/home-banner-cacao-aveil-v3.jpg"
          alt={bannerLabel}
          fill
          sizes="(max-width: 768px) 100vw, 820px"
          className="object-cover object-center transition-transform duration-700 group-hover:scale-[1.01]"
          priority
        />

        {/* Whole Banner Click -> Live Cacao Citrine Product Page */}
        <Link
          href="/product/cacao-citrine"
          className="absolute inset-0 z-10 cursor-pointer"
          aria-label={bannerLabel}
          title={bannerLabel}
        />

        {/* Precision Hotspot over 'EXPLORE NOW' inside artwork -> Cacao Aveil Collection */}
        <Link
          href="/collections/cacaoaveil"
          className="absolute left-[6%] bottom-[3%] w-[21%] h-[18%] z-20 rounded hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Explore Cacao Aveil Collection"
          title="Explore Cacao Aveil Collection"
        />
      </div>
    </section>
  );
}
