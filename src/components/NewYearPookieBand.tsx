'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const REPEAT_COUNT = 5;

export default function NewYearPookieBand() {
  const pathname = usePathname();
  if (pathname?.startsWith('/admin')) return null;

  const renderTrackItems = (keyPrefix: string) =>
    Array.from({ length: REPEAT_COUNT }).map((_, idx) => (
      <div
        key={`${keyPrefix}-${idx}`}
        className="flex items-center shrink-0 gap-2 sm:gap-2.5 pr-10 sm:pr-14 whitespace-nowrap"
      >
        <span className="inline-flex items-center rounded-full bg-white px-2.5 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.14em] text-[#B91C1C] shadow-sm">
          Flat 20% Off
        </span>
        <span className="font-serif italic text-[13px] sm:text-[15px] font-semibold tracking-wide text-white">
          on New Year&apos;s Eve
        </span>
      </div>
    ));

  return (
    <div className="w-full bg-[#FAF7F2] px-3 sm:px-6 lg:px-8 pt-2 sm:pt-2.5 pb-0.5">
      <Link
        href="/product/cacao-citrine"
        aria-label="Flat 20% Off on New Year's Eve — Shop Cacao Citrine"
        className="pookie-band group relative block w-full max-w-[820px] mx-auto overflow-hidden rounded-full bg-gradient-to-r from-[#B91C1C] via-[#DC2626] to-[#B91C1C] border border-[#991B1B] shadow-[0_4px_14px_-4px_rgba(185,28,28,0.48)] hover:from-[#991B1B] hover:via-[#B91C1C] hover:to-[#991B1B] transition-colors duration-300 py-1.5 sm:py-2"
      >
        {/* Smooth red edge fades */}
        <span
          className="pointer-events-none absolute inset-y-0 left-0 w-6 sm:w-10 z-10 bg-gradient-to-r from-[#B91C1C] to-transparent"
          aria-hidden="true"
        />
        <span
          className="pointer-events-none absolute inset-y-0 right-0 w-6 sm:w-10 z-10 bg-gradient-to-l from-[#B91C1C] to-transparent"
          aria-hidden="true"
        />

        <div className="animate-pookie-marquee items-center">
          <div className="flex items-center shrink-0">{renderTrackItems('a')}</div>
          <div className="flex items-center shrink-0" aria-hidden="true">
            {renderTrackItems('b')}
          </div>
        </div>
      </Link>
    </div>
  );
}
