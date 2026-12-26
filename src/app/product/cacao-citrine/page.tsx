import React from 'react';
import { getEffectiveProducts } from '@/lib/cloudDb';
import ProductDetailClient from '@/components/ProductDetailClient';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Cacao Citrine (50 ML Eau de Parfum) | VALCURA',
  description:
    'Discover Cacao Citrine by VALCURA — a 50 ML unisex Eau de Parfum blending sparkling citrus with creamy chocolate, vanilla, and fresh rose.',
};

export default async function CacaoCitrineProductPage() {
  const products = await getEffectiveProducts();
  const product = products.find((p) => p.id === 'cacao-citrine') || products[0];

  return <ProductDetailClient product={product} />;
}
