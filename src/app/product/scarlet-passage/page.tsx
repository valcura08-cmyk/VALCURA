import React from 'react';
import { getEffectiveProducts } from '@/lib/cloudDb';
import ProductDetailClient from '@/components/ProductDetailClient';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Scarlet Passage (50 ML Eau de Parfum) | VALCURA',
  description:
    'Discover Scarlet Passage from Postcard from Elsewhere — a 50 ML unisex Eau de Parfum blending crimson saffron and blood orange with Damascus rose, pomegranate, and velvet amber.',
};

export default async function ScarletPassageProductPage() {
  const products = await getEffectiveProducts();
  const product = products.find((p) => p.id === 'scarlet-passage') || {
    id: 'scarlet-passage',
    slug: 'scarlet-passage',
    name: 'Scarlet Passage',
    collection: 'Postcard from Elsewhere',
    category: 'Unisex',
    volume: '50 ML',
    status: 'Available' as const,
    isAvailable: true,
    isPreorder: false,
    isComingSoon: false,
    standardPrice: 599,
    fullPrice: 499,
    reserveTotal: 499,
    depositToday: 499,
    balanceRemaining: 0,
    images: ['/products/scarlet-passage.jpg', '/editorial/postcard-from-elsewhere.jpg'],
    shortDescription:
      'Sun-warmed saffron & blood orange folding into spiced Damascus rose, pomegranate skin, and velvet amber.',
    notes: [
      'Crimson Saffron & Blood Orange',
      'Spiced Damask Rose & Pomegranate',
      'Velvet Amber & Warm Cedar',
    ],
    inventory: 100,
    featured: true,
  };

  return <ProductDetailClient product={product} />;
}
