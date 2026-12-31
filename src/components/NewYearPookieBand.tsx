'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

function CoquetteBowIcon() {
  return (
    <svg
      viewBox="0 0 24 20"
      className="w-3.5 h-3 sm:w-4 sm:h-3.5 shrink-0 text-[#B9466A]"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M11.6 9.5C9.2 6.6 5.2 4.3 3.2 5.4C1.5 6.4 1.9 10.6 4.4 11.4C6.6 12.1 9.4 11 11.6 9.5Z"
        fill="#F6B8C9"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M12.4 9.5C14.8 6.6 18.8 4.3 20.8 5.4C22.5 6.4 22.1 10.6 19.6 11.4C17.4 12.1 14.6 11 12.4 9.5Z"
        fill="#F6B8C9"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M11.2 10.6C9.4 13.1 7.6 15.8 6.2 18.2M12.8 10.6C14.6 13.1 16.4 15.8 17.8 18.2"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle cx="12" cy="9.6" r="2.1" fill="#FDE7EE" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

const REPEAT_COUNT = 4;

export default function NewYearPookieBand() {
  const pathname = usePathname();
  if (pathname?.startsWith('/admin')) return null;

  const renderTrackItems = (keyPrefix: string) =>
    Array.from({ length: REPEAT_COUNT }).map((_, idx) => (
      <div
        key={`${keyPrefix}-${idx}`}
        className="flex items-center shrink-0 gap-2 sm:gap-2.5 pr-7 sm:pr-10 whitespace-nowrap"
      >
        <CoquetteBowIcon />
        <span className="inline-flex items-center rounded-full bg-white/85 border border-[#E7B7C5] px-2.5 py-0.5 text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.14em] text-[#8E2949] shadow-[0_1px_2px_rgba(142,41,73,0.08)]">
          Flat 20% Off
        </span>
        <span className="font-serif italic text-[13px] sm:text-[15px] font-semibold tracking-wide text-[#4D1D2C]">
          on New Year&apos;s Eve
        </span>
        <span className="text-[10px] text-[#C24E72]/75 pl-1" aria-hidden="true">
          ✦
        </span>
      </div>
    ));

  return (
    <div className="w-full bg-[#FAF7F2] px-3 sm:px-6 lg:px-8 pt-2 sm:pt-2.5 pb-0.5">
      <Link
        href="/product/cacao-citrine"
        aria-label="Flat 20% Off on New Year's Eve — Shop Cacao Citrine"
        className="pookie-band group relative block w-full max-w-[820px] mx-auto overflow-hidden rounded-full bg-gradient-to-r from-[#FCE8EF] via-[#FFF4F7] to-[#FCE6EE] border border-[#E8B8C6] ring-1 ring-inset ring-white/75 shadow-[0_3px_12px_-4px_rgba(190,115,140,0.34)] hover:border-[#D493A7] transition-colors duration-300 py-1.5 sm:py-2"
      >
        {/* Soft ribbon edge fades */}
        <span
          className="pointer-events-none absolute inset-y-0 left-0 w-6 sm:w-10 z-10 bg-gradient-to-r from-[#FCE8EF] to-transparent"
          aria-hidden="true"
        />
        <span
          className="pointer-events-none absolute inset-y-0 right-0 w-6 sm:w-10 z-10 bg-gradient-to-l from-[#FCE6EE] to-transparent"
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
