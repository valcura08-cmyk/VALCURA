import React from 'react';
import { notFound } from 'next/navigation';
import { getDb } from '@/lib/db';
import { getEffectiveProducts } from '@/lib/cloudDb';
import MoodDetailPageClient from './MoodDetailPageClient';

export const dynamic = 'force-dynamic';

interface Props {
  params: { slug: string };
}

export function generateStaticParams() {
  const db = getDb();
  return db.moods.map((m) => ({ slug: m.slug }));
}

export default async function MoodRecommendationPage({ params }: Props) {
  const db = getDb();
  const mood = db.moods.find((m) => m.slug === params.slug);

  if (!mood) {
    notFound();
  }

  const allProducts = await getEffectiveProducts();
  const productIds =
    mood.recommendedProductIds || (mood.recommendedProductId ? [mood.recommendedProductId] : []);
  const recommendedProducts = allProducts.filter((p) => productIds.includes(p.id));

  return <MoodDetailPageClient mood={mood} recommendedProducts={recommendedProducts} />;
}
