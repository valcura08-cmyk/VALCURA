import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export const metadata = {
  title: 'Scarlet Passage (Coming Soon) | VALCURA',
  description:
    'Scarlet Passage from Postcard from Elsewhere by VALCURA — Red and dark berries, jasmine and violet, over amber, musk, and woods. Coming Soon.',
};

export default function ScarletPassageProductPage() {
  return (
    <div className="bg-[#FAF7F2] text-[#1C1611] min-h-[calc(100vh-70px)] pb-16">
      {/* Soft Minimal Breadcrumb */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 text-xs text-[#6E6358] flex items-center justify-between border-b border-[#EDE6DA]">
        <div className="flex items-center space-x-2">
          <Link href="/" className="hover:text-[#1C1611] transition-colors">
            Home
          </Link>
          <span className="text-[#C9BFAF]">/</span>
          <Link
            href="/collections/postcard-from-elsewhere"
            className="hover:text-[#1C1611] transition-colors"
          >
            Postcard from Elsewhere
          </Link>
          <span className="text-[#C9BFAF]">/</span>
          <span className="text-[#1C1611] font-medium">Scarlet Passage</span>
        </div>

        <Link
          href="/collections/postcard-from-elsewhere"
          className="hover:text-[#8C6D42] transition-colors inline-flex items-center space-x-1 text-[11px] uppercase tracking-wider"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Collection</span>
        </Link>
      </div>

      {/* Soft Minimal Coming Soon Card with Light Teaser Blur */}
      <div className="max-w-xl mx-auto px-4 pt-10 sm:pt-14">
        <div className="bg-[#FDFBF8] border border-[#EAE1D3] rounded-2xl p-6 sm:p-10 text-center space-y-6 shadow-sm">
          <div className="relative w-56 sm:w-64 aspect-square mx-auto bg-[#F4EEE4] border border-[#EAE1D3] rounded-2xl overflow-hidden shadow-sm">
            <Image
              src="/products/scarlet-passage.jpg"
              alt="Scarlet Passage - Postcard from Elsewhere"
              fill
              sizes="(max-width: 640px) 224px, 256px"
              className="object-cover blur-[3px] scale-105 opacity-95"
              priority
            />
            <div className="absolute top-2.5 left-2.5">
              <span className="text-[10px] tracking-widest uppercase px-2.5 py-0.5 bg-[#FAF7F2]/95 text-[#1C1611] border border-[#DED4C6] rounded-full font-medium">
                Unisex · 50 ML
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <span className="text-[10px] tracking-[0.2em] uppercase text-[#8C6D42] font-medium block">
              Postcard from Elsewhere
            </span>

            <h1 className="text-3xl sm:text-4xl font-serif font-medium tracking-wide text-[#1C1611]">
              Scarlet Passage
            </h1>

            <div className="pt-1">
              <span className="inline-block py-1.5 px-5 bg-[#F5EFE6] border border-[#E2D8C9] text-[11px] tracking-[0.18em] uppercase text-[#7D613D] font-medium rounded-full">
                Coming Soon
              </span>
            </div>

            {/* Clean Pyramid Notes */}
            <div className="mt-4 pt-4 border-t border-[#EDE6DA] divide-y divide-[#EFE8DC] text-left font-serif text-sm max-w-md mx-auto">
              <div className="flex items-baseline gap-3 py-2">
                <span className="text-[10px] uppercase tracking-widest text-[#8C6D42] w-20 shrink-0 font-sans">
                  Top Notes
                </span>
                <span className="text-[#1C1611]">
                  Red and dark berries (strawberry, raspberry, blackberry, blueberry, blackcurrant)
                </span>
              </div>
              <div className="flex items-baseline gap-3 py-2">
                <span className="text-[10px] uppercase tracking-widest text-[#8C6D42] w-20 shrink-0 font-sans">
                  Heart Notes
                </span>
                <span className="text-[#1C1611]">Jasmine and violet</span>
              </div>
              <div className="flex items-baseline gap-3 py-2">
                <span className="text-[10px] uppercase tracking-widest text-[#8C6D42] w-20 shrink-0 font-sans">
                  Base Notes
                </span>
                <span className="text-[#1C1611]">Amber, musk, and woods</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#EDE6DA] flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/product/cacao-citrine"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#1C1611] hover:bg-[#7D613D] text-[#FAF7F2] text-xs tracking-[0.18em] uppercase py-3 px-6 rounded-xl font-medium transition-colors"
            >
              <span>Discover Cacao Citrine</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/collections/postcard-from-elsewhere"
              className="w-full sm:w-auto inline-flex items-center justify-center bg-[#F5EFE6] hover:bg-[#ECE2D3] text-[#1C1611] border border-[#E2D8C9] text-xs tracking-[0.16em] uppercase py-3 px-5 rounded-xl font-medium transition-colors"
            >
              View Collection
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
