import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, ArrowRight, ShoppingBag } from 'lucide-react';
import { getEffectiveProducts } from '@/lib/cloudDb';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Postcard from Elsewhere Collection | VALCURA',
  description:
    'Explore Postcard from Elsewhere by VALCURA — featuring Scarlet Passage (Available now) and Velvet Meridian (Coming Soon).',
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
          src="/editorial/postcard-from-elsewhere.jpg"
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
              Edition 02 · Warm Travel Notes
            </span>
            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-serif tracking-wide text-[#FAF7F2]">
              Postcard from Elsewhere
            </h1>
            <p className="text-[11px] sm:text-xs text-white/85 font-light max-w-lg mx-auto leading-relaxed">
              Scented dispatches of sun-warmed silk, spice markets at dusk, and horizons remembered long after return.
            </p>
          </div>

          <div className="h-4" />
        </div>
      </section>

      {/* Collection Fragrances Grid */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-9">
        <div className="flex items-center justify-between pb-3 mb-6 border-b border-[#EAE1D3] text-xs text-[#6E6358] font-mono">
          <span>Showing {collectionProducts.length} Fragrances</span>
          <span>Postcard from Elsewhere · 50 ML EDP</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8 max-w-2xl mx-auto">
          {collectionProducts.map((product) => {
            const isAvailable = product.isAvailable && product.inventory > 0;
            const price = product.fullPrice || 499;
            const mrp = product.standardPrice || 599;

            if (isAvailable || product.isPreorder) {
              return (
                <div
                  key={product.id}
                  className="bg-[#FDFBF8] border border-[#EAE1D3] hover:border-[#8C6D42] rounded-2xl w-full flex flex-col justify-between overflow-hidden shadow-sm hover:shadow-md transition-all duration-300"
                >
                  <Link
                    href={`/product/${product.slug}`}
                    className="relative aspect-[4/3] bg-[#F4EEE4] overflow-hidden block group"
                  >
                    <Image
                      src={product.images[0] || '/products/scarlet-passage.jpg'}
                      alt={product.name}
                      fill
                      sizes="(max-width: 640px) 100vw, 320px"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      priority
                    />
                    <div className="absolute top-2.5 left-2.5">
                      <span className="text-[9px] font-mono tracking-widest uppercase px-2.5 py-0.5 bg-[#1C1611]/90 text-[#FAF7F2] rounded-full font-medium">
                        In Stock · {product.volume}
                      </span>
                    </div>
                  </Link>

                  <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div className="space-y-1 text-center">
                      <span className="text-[10px] text-[#8C6D42] uppercase tracking-[0.18em] font-medium block">
                        {product.category} · Eau de Parfum
                      </span>

                      <Link href={`/product/${product.slug}`}>
                        <h2 className="text-lg sm:text-xl font-serif font-medium tracking-wide text-[#1C1611] hover:text-[#8C6D42] transition-colors">
                          {product.name}
                        </h2>
                      </Link>

                      <p className="text-xs text-[#6E6358] line-clamp-2 font-light">
                        {product.shortDescription}
                      </p>

                      <div className="pt-1.5 flex items-baseline justify-center space-x-2">
                        <span className="text-xl font-serif text-[#1C1611] font-semibold">
                          ₹{price}
                        </span>
                        {mrp > price && (
                          <>
                            <span className="text-xs text-[#9A8F82] line-through">
                              ₹{mrp}
                            </span>
                            <span className="text-[10px] text-[#7D613D] bg-[#F2ECE1] px-2 py-0.5 rounded-full font-medium">
                              Save ₹{mrp - price}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#EDE6DA] space-y-2">
                      <Link
                        href={`/product/${product.slug}`}
                        className="w-full py-2.5 px-4 bg-[#1C1611] hover:bg-[#7D613D] text-[#FAF7F2] text-[11px] uppercase tracking-[0.18em] font-medium rounded-xl transition-colors flex items-center justify-center space-x-1.5"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Shop Now · ₹{price}</span>
                      </Link>
                      <Link
                        href={`/product/${product.slug}`}
                        className="w-full py-2 px-4 bg-[#F5EFE6] hover:bg-[#ECE2D3] text-[#1C1611] border border-[#E2D8C9] text-[11px] uppercase tracking-wider font-medium rounded-xl transition-colors flex items-center justify-center space-x-1"
                      >
                        <span>View Notes &amp; Details</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            }

            return (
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
                    className="object-cover transition-transform duration-500 group-hover:scale-105 opacity-95"
                  />
                  <div className="absolute top-2.5 left-2.5">
                    <span className="text-[9px] font-mono tracking-widest uppercase px-2.5 py-0.5 bg-[#FAF7F2]/95 text-[#1C1611] border border-[#DED4C6] rounded-full font-medium">
                      {product.category} · {product.volume}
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
                      {product.shortDescription || 'In slow maceration — second signature release.'}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#EDE6DA]">
                    <span className="w-full py-2.5 px-4 bg-[#F5EFE6] group-hover:bg-[#ECE2D3] border border-[#E2D8C9] text-[#7D613D] text-[11px] uppercase tracking-[0.18em] font-medium rounded-xl transition-colors flex items-center justify-center space-x-1.5">
                      <span>Coming Soon</span>
                      <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
