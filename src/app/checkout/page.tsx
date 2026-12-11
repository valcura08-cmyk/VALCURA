import React from 'react';
import { getDb } from '@/lib/db';
import CheckoutClient from '@/components/CheckoutClient';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Secure Checkout | VALCURA',
  description:
    'Complete your VALCURA Eau de Parfum order securely via Razorpay (UPI, Cards, NetBanking, Wallets).',
};

export default function CheckoutPage() {
  const db = getDb();
  return <CheckoutClient products={db.products} />;
}
