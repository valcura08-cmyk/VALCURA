import React from 'react';
import { getEffectiveProducts } from '@/lib/cloudDb';
import CheckoutClient from '@/components/CheckoutClient';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Secure Checkout | VALCURA',
  description:
    'Complete your VALCURA Eau de Parfum order securely via Razorpay (UPI, Cards, NetBanking, Wallets).',
};

export default async function CheckoutPage() {
  const products = await getEffectiveProducts();
  return <CheckoutClient products={products} />;
}
