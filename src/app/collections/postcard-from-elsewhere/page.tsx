import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { getEffectiveProducts } from '@/lib/cloudDb';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Postcard from Elsewhere Collection (Coming Soon) | VALCURA',
  description:
    'Postcard from Elsewhere by VALCURA — Coming Soon. Featuring Scarlet Passage and Velvet Meridian in private formulation.',
};

export default async function PostcardCollectionPage() {
  const allProducts = await getEffectiveProducts();
  const collectionProducts = allProducts.filter(
    (p) => (p.collection || '').toLowerCase() === 'postcard from elsewhere'
  );

  return (
    <div className="bg-[#FAF7F2] text-[#1C1611] min-h-screen pb-14 sm:pb-16">
      {/* Warm Soft Collection Hero */}
      <section className="relative w-full h-[180px] sm:h-[230px] lg:h-[270px] bg-[#1C1611] overflow-hidden">
        <Image
          src="/editorial/postcard-from-elsewhere-clean.jpg"
          alt="Postcard from Elsewhere - VALCURA Collection"
          fill
          className="object-cover object-center opacity-80"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/15" />
        <div className="relative z-10 h-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col justify-between py-4 sm:py-6 text-white">
          <Link
            href="/collections"
            className="inline-flex items-center space-x-1.5 text-[11px] font-mono tracking-wider uppercase text-white/80 hover:text-white transition-colors w-fit"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Collections</span>
          </Link>

          <div className="text-center max-w-2xl mx-auto space-y-1.5 pb-1">
            <span className="text-[10px] tracking-[0.22em] uppercase text-[#E8DFD3] font-mono block">
              Edition 02 · Coming Soon
            </span>
            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-serif tracking-wide text-[#FAF7F2]">
              Postcard from Elsewhere
            </h1>
            <p className="text-[11px] sm:text-xs text-white/85 font-light max-w-lg mx-auto leading-relaxed">
              Scented dispatches of sun-warmed silk and spice markets — arriving soon.
            </p>
          </div>

          <div className="h-4" />
        </div>
      </section>

      {/* Collection Fragrances Grid (Coming Soon + Blurred Perfume Reveals) */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-9">
        <div className="flex items-center justify-between pb-3 mb-6 border-b border-[#EAE1D3] text-xs text-[#6E6358] font-mono">
          <span>{collectionProducts.length} Upcoming Releases</span>
          <span>Postcard from Elsewhere · Coming Soon</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8 max-w-2xl mx-auto">
          {collectionProducts.map((product) => (
            <Link
              key={product.id}
              href={`/product/${product.slug}`}
              className="group bg-[#FDFBF8] border border-[#EAE1D3] hover:border-[#8C6D42] rounded-2xl w-full flex flex-col justify-between overflow-hidden shadow-sm hover:shadow-md transition-all duration-300"
            >
              <div className="relative aspect-[4/3] bg-[#F4EEE4] overflow-hidden">
                <Image
                  src={product.images[0] || '/products/velvet-meridian-teaser.jpg'}
                  alt={product.name}
                  fill
                  sizes="(max-width: 640px) 100vw, 320px"
                  className="object-cover blur-md scale-110 opacity-90 transition-transform duration-500 group-hover:scale-115"
                />
                <div className="absolute inset-0 bg-[#FAF7F2]/20 backdrop-blur-[2px]" />
                <div className="absolute top-2.5 left-2.5">
                  <span className="text-[9px] font-mono tracking-widest uppercase px-2.5 py-0.5 bg-[#FAF7F2]/95 text-[#1C1611] border border-[#DED4C6] rounded-full font-medium">
                    {product.category} · {product.volume}
                  </span>
                </div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="px-4 py-1.5 rounded-full bg-[#FAF7F2]/90 border border-[#DED4C6] text-[10px] font-mono uppercase tracking-[0.2em] text-[#7D613D] font-semibold shadow-sm">
                    Coming Soon
                  </span>
                </div>
              </div>

              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3 text-center">
                <div className="space-y-1">
                  <span className="text-[10px] text-[#8C6D42] uppercase tracking-[0.18em] font-medium block">
                    Postcard from Elsewhere
                  </span>
                  <h2 className="text-lg sm:text-xl font-serif font-medium tracking-wide text-[#1C1611] group-hover:text-[#8C6D42] transition-colors">
                    {product.name}
                  </h2>
                  <p className="text-xs text-[#6E6358] line-clamp-2 font-light">
                    {product.shortDescription || 'In slow maceration — arriving soon.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#EDE6DA]">
                  <span className="w-full py-2.5 px-4 bg-[#F5EFE6] group-hover:bg-[#1C1611] border border-[#E2D8C9] text-[#7D613D] group-hover:text-[#FAF7F2] text-[11px] uppercase tracking-[0.18em] font-medium rounded-xl transition-colors flex items-center justify-center space-x-1.5">
                    <span>Coming Soon · Preview</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
