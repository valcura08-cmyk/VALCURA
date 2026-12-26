import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import { getEffectiveProducts } from '@/lib/cloudDb';

export const dynamic = 'force-dynamic';

export default async function ShopAllFragrancesPage() {
  const products = await getEffectiveProducts();

  return (
    <div className="bg-white text-[#110D09] min-h-screen pb-10 sm:pb-14">
      {/* Editorial Front Banner */}
      <section className="relative w-full h-[160px] sm:h-[220px] lg:h-[260px] bg-[#110D09] overflow-hidden">
        <Image
          src="/editorial/explore-by-scents-banner-v4.jpg"
          alt="Explore By Scents - VALCURA"
          fill
          className="object-cover object-[center_20%] opacity-85"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
        <div className="absolute inset-0 flex items-center justify-center text-center p-3 sm:p-4">
          <div className="max-w-2xl mx-auto space-y-1.5 text-white">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif tracking-wide uppercase text-[#FAF7F2]">
              Explore By Scents
            </h1>
            <p className="text-[11px] sm:text-xs text-white/85 font-light max-w-lg mx-auto leading-relaxed">
              Discover our handcrafted 50 ML Eau de Parfum creations, fragrance notes, and lasting scent trail.
            </p>
          </div>
        </div>
      </section>

      {/* Catalogue Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8">
        <div className="flex items-center justify-between pb-2.5 mb-4 border-b border-[#E8E2D8] text-xs text-[#110D09]/60 font-mono">
          <span>Showing {products.length} Fragrance Profiles</span>
          <span className="hidden sm:inline">Editions: Cacaoaveil &amp; Postcard from Elsewhere</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          {products.map((product) => {
            const isAvailable = product.isAvailable && product.inventory > 0;
            const isOutOfStock = !product.isComingSoon && product.inventory === 0 && !product.isPreorder;
            const price = product.fullPrice || 499;
            const mrp = product.standardPrice || 599;

            if (isAvailable || product.isPreorder) {
              return (
                <div
                  key={product.id}
                  className="bg-white border border-[#E8DFD3] hover:border-[#8C6D42] rounded-2xl max-w-[270px] sm:max-w-[280px] w-full mx-auto flex flex-col justify-between overflow-hidden shadow-sm hover:shadow-md transition-all duration-300"
                >
                  <Link href={`/product/${product.slug}`} className="relative aspect-[16/10] max-h-40 sm:max-h-44 bg-[#F8F5F0] overflow-hidden block group">
                    <Image
                      src={product.images[0]}
                      alt={product.name}
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 33vw, 400px"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      priority
                    />
                    <div className="absolute top-2 left-2">
                      <span className="text-[8px] font-mono tracking-widest uppercase px-2 py-0.5 bg-emerald-950 text-emerald-200 border border-emerald-500/40 font-bold rounded-full shadow-sm">
                        {product.isPreorder ? 'Pre-order' : 'In Stock'} • {product.volume}
                      </span>
                    </div>
                  </Link>

                  <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between space-y-2.5">
                    <div className="space-y-0.5 text-center">
                      <span className="text-[9px] text-[#8C6D42] font-mono uppercase tracking-wider font-semibold block">
                        {product.collection} • {product.category}
                      </span>

                      <Link href={`/product/${product.slug}`}>
                        <h2 className="text-base sm:text-lg font-serif font-bold tracking-wide uppercase text-[#110D09] hover:text-[#8C6D42] transition-colors leading-tight">
                          {product.name}
                        </h2>
                      </Link>

                      <div className="pt-1.5 flex items-baseline justify-center space-x-2">
                        <span className="text-lg sm:text-xl font-serif text-[#110D09] font-bold">
                          ₹{price}
                        </span>
                        {mrp > price && (
                          <>
                            <span className="text-[10px] text-[#110D09]/40 line-through">
                              MRP ₹{mrp}
                            </span>
                            <span className="text-[9px] text-emerald-800 bg-emerald-50 px-1.5 py-0.5 border border-emerald-200 font-semibold rounded">
                              Save ₹{mrp - price}
                            </span>
                          </>
                        )}
                      </div>

                      <p className="text-[10px] text-[#6E6459] font-medium pt-0.5">
                        20% Oil Concentration · 8–10h Wear
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#E8E2D8] space-y-1.5">
                      <Link
                        href={`/product/${product.slug}`}
                        className="w-full py-2.5 px-3 bg-[#110D09] hover:bg-[#8C6D42] text-white text-[11px] font-serif font-bold uppercase tracking-[0.16em] rounded-xl transition-all shadow-sm hover:shadow-sm active:scale-[0.98] flex items-center justify-center space-x-1.5 cursor-pointer text-center"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Order Now • ₹{price}</span>
                      </Link>
                      <Link
                        href={`/product/${product.slug}`}
                        className="w-full py-1.5 px-3 bg-[#FAF6EE] hover:bg-[#EFE9DF] text-[#8C6D42] hover:text-[#110D09] border border-[#E8DFD3] text-[10px] font-mono font-bold uppercase tracking-wider rounded-lg transition-all active:scale-[0.98] flex items-center justify-center space-x-1 cursor-pointer text-center"
                      >
                        <span>View Details</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={product.id}
                className="bg-white border border-[#E8E2D8] rounded-xl max-w-[270px] sm:max-w-[280px] w-full mx-auto flex flex-col justify-between overflow-hidden shadow-sm transition-all duration-300"
              >
                <Link href={`/product/${product.slug}`} className="relative aspect-[16/10] max-h-40 sm:max-h-44 bg-[#F8F5F0] overflow-hidden block">
                  <Image
                    src={product.images[0]}
                    alt={product.name}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 33vw, 400px"
                    className={`object-cover opacity-90 ${
                      (product.collection || '').toLowerCase() === 'postcard from elsewhere'
                        ? 'blur-md scale-110'
                        : ''
                    }`}
                  />
                  {(product.collection || '').toLowerCase() === 'postcard from elsewhere' && (
                    <div className="absolute inset-0 bg-[#FAF7F2]/15 backdrop-blur-[1px]" />
                  )}
                  <div className="absolute top-2 left-2">
                    <span className="text-[8px] font-mono tracking-widest uppercase px-2 py-0.5 bg-white/90 text-[#110D09] border border-[#D5CDC2] font-bold rounded-full">
                      {product.category}
                    </span>
                  </div>
                </Link>

                <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between items-center text-center space-y-2.5">
                  <div className="space-y-1 pt-1">
                    <span className="text-[9px] text-[#8C6D42] font-mono uppercase tracking-wider font-semibold block">
                      {product.collection}
                    </span>
                    <Link href={`/product/${product.slug}`}>
                      <h2 className="text-base sm:text-lg font-serif font-bold tracking-wide uppercase text-[#110D09] hover:text-[#8C6D42] leading-tight">
                        {product.name}
                      </h2>
                    </Link>
                  </div>

                  <div className="w-full pt-2 border-t border-[#E8E2D8]">
                    <Link
                      href={`/product/${product.slug}`}
                      className="block w-full py-2 px-3 bg-[#FAF8F5] hover:bg-[#110D09] hover:text-white border border-[#D5CDC2] text-center text-[10px] font-mono font-bold tracking-luxury uppercase text-[#110D09] rounded-lg transition-colors"
                    >
                      {isOutOfStock ? 'Out of Stock • Notify Me' : 'Coming Soon'}
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
