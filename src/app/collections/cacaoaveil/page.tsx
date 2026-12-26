import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import { getEffectiveProducts } from '@/lib/cloudDb';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Cacaoaveil | VALCURA',
  description:
    'Explore the 3 fragrances in our inaugural Cacaoaveil Collection: Cacao Citrine, Silken Sambac, and Roasted Zest.',
};

export default async function CacaoaveilCollectionPage() {
  const allProducts = await getEffectiveProducts();
  const products = allProducts.filter(
    (p) =>
      p.collection === 'Cacaoaveil' ||
      p.collection === 'Cacaoveil' ||
      p.collection === 'Cacao Collection' ||
      p.collection?.toLowerCase().includes('cacao')
  );

  return (
    <div className="bg-[#FAF7F2] text-[#110D09] min-h-screen pb-10 sm:pb-14">
      {/* Editorial Collection Header Banner */}
      <section className="relative w-full overflow-hidden border-b border-[#E8DFD3]">
        <div className="relative aspect-[21/9] sm:aspect-[16/5] min-h-[160px] sm:min-h-[220px] w-full">
          <Image
            src="/editorial/cacao-collection-citrus.jpg"
            alt="Cacaoaveil by VALCURA"
            fill
            sizes="100vw"
            className="object-cover"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/30" />

          <div className="absolute inset-0 flex flex-col justify-end pb-4 sm:pb-6 px-4 sm:px-6 lg:px-8 text-center text-white">
            <div className="max-w-2xl mx-auto space-y-1">
              <span className="text-[9px] tracking-luxury uppercase text-[#E8D7C3] font-mono font-bold block">
                Inaugural Trilogy
              </span>
              <h1 className="text-2xl sm:text-4xl md:text-5xl font-serif font-bold tracking-wide uppercase text-white drop-shadow-md">
                Cacaoaveil
              </h1>
              <p className="text-[11px] sm:text-xs text-white/90 font-light max-w-lg mx-auto leading-relaxed drop-shadow-sm">
                Where rich creamy chocolate and vanilla comfort meet luminous citrus vitality.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8">
        <div className="flex items-center justify-between pb-2.5 mb-4 border-b border-[#E8DFD3] text-xs font-mono text-[#110D09]/60">
          <span>Showing {products.length} Fragrances</span>
          <span className="font-semibold text-[#8C6D42]">The Cacaoaveil Trilogy • 50 ML</span>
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
                  className="bg-[#FAF6EE] border border-[#E8DFD3] hover:border-[#8C6D42] rounded-2xl flex flex-col justify-between overflow-hidden shadow-sm hover:shadow-md transition-all duration-300"
                >
                  <Link
                    href={`/product/${product.slug}`}
                    className="relative aspect-[16/10] max-h-40 sm:max-h-44 bg-[#F4ECE1] overflow-hidden block group"
                  >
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
                        {product.category} • Eau de Parfum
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
                            <span className="text-[9px] font-semibold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                              Save ₹{mrp - price}
                            </span>
                          </>
                        )}
                      </div>

                      <p className="text-[10px] text-[#6E6459] font-medium pt-0.5">
                        20% Oil Concentration · 8–10h Wear
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#E8DFD3]/80 space-y-1.5">
                      <Link
                        href={`/product/${product.slug}`}
                        className="w-full py-2.5 px-3 bg-[#110D09] hover:bg-[#8C6D42] text-white text-[11px] font-serif font-bold uppercase tracking-[0.16em] rounded-xl transition-all shadow-sm hover:shadow-sm active:scale-[0.98] flex items-center justify-center space-x-1.5 cursor-pointer text-center"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Order Now • ₹{price}</span>
                      </Link>
                      <Link
                        href={`/product/${product.slug}`}
                        className="w-full py-1.5 px-3 bg-[#FAF8F5] hover:bg-[#FAF6EE] text-[#8C6D42] hover:text-[#110D09] border border-[#E8DFD3] text-[10px] font-mono font-bold uppercase tracking-wider rounded-lg transition-all active:scale-[0.98] flex items-center justify-center space-x-1 cursor-pointer text-center"
                      >
                        <span>Explore Fragrance</span>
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
                className="bg-[#FAF6EE] border border-[#E8DFD3] rounded-2xl flex flex-col justify-between overflow-hidden shadow-sm hover:border-[#110D09] transition-all duration-300"
              >
                <Link
                  href={`/product/${product.slug}`}
                  className="relative aspect-[16/10] max-h-40 sm:max-h-44 bg-[#F4ECE1] overflow-hidden block group"
                >
                  <Image
                    src={product.images[0]}
                    alt={product.name}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 33vw, 400px"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute top-2 left-2">
                    <span className="text-[8px] font-mono tracking-widest uppercase px-2 py-0.5 bg-amber-900 text-white font-bold rounded-full shadow-sm">
                      {isOutOfStock ? 'Out of Stock' : 'Coming Soon'}
                    </span>
                  </div>
                </Link>

                <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between space-y-2.5">
                  <div className="space-y-0.5 text-center">
                    <span className="text-[9px] text-[#8C6D42] font-mono uppercase tracking-wider font-semibold block">
                      {product.category}
                    </span>
                    <Link href={`/product/${product.slug}`}>
                      <h2 className="text-base sm:text-lg font-serif font-bold tracking-wide uppercase text-[#110D09] hover:text-[#8C6D42] transition-colors leading-tight">
                        {product.name}
                      </h2>
                    </Link>
                    <p className="text-[11px] text-[#110D09]/60 font-light mt-1">
                      {product.shortDescription}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#E8DFD3]/80">
                    <Link
                      href={`/product/${product.slug}`}
                      className="w-full py-2 bg-[#F3EFE8] hover:bg-[#110D09] hover:text-white text-[#110D09] text-[10px] sm:text-xs font-mono font-semibold uppercase tracking-wider rounded-xl transition-all duration-200 block text-center"
                    >
                      {isOutOfStock ? 'Notify Me →' : 'View Teaser →'}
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
