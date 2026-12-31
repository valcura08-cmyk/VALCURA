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
        className="flex items-center shrink-0 pr-8 sm:pr-12 whitespace-nowrap"
      >
        <span className="text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.22em] text-[#8C6D42]">
          Flat 20% Off
        </span>
        <span className="mx-1.5 sm:mx-2 font-serif italic text-[13px] sm:text-[14px] text-[#3B2E22] tracking-wide">
          on New Year&apos;s Eve
        </span>
        <span
          className="ml-8 sm:ml-12 inline-block w-4 h-px bg-[#8C6D42]/35"
          aria-hidden="true"
        />
      </div>
    ));

  return (
    <div className="w-full bg-[#FAF7F2]">
      <Link
        href="/product/cacao-citrine"
        aria-label="Flat 20% Off on New Year's Eve — Shop Cacao Citrine"
        className="pookie-band group relative block w-full overflow-hidden border-y border-[#E6DAC8] bg-[#F4ECE0]/85 hover:bg-[#EFE5D5] transition-colors duration-500 py-1.5 sm:py-2"
      >
        <span
          className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-16 z-10 bg-gradient-to-r from-[#F4ECE0] to-transparent"
          aria-hidden="true"
        />
        <span
          className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-16 z-10 bg-gradient-to-l from-[#F4ECE0] to-transparent"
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
