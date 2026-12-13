'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Script from 'next/script';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Lock,
  ShieldCheck,
  AlertCircle,
  Loader2,
  ArrowRight,
  Smartphone,
  CreditCard,
  Building2,
} from 'lucide-react';
import { Order } from '@/lib/db';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, any>) => {
      open: () => void;
      on: (event: string, cb: (resp: any) => void) => void;
    };
  }
}

export default function PayBalancePortalPage({
  params,
}: {
  params: { orderId: string };
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [verifyContact, setVerifyContact] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);

  const fetchOrder = async (contactOverride?: string) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams();
      if (token) qs.set('token', token);
      if (contactOverride) qs.set('verify', contactOverride);

      const res = await fetch(
        `/api/orders/${encodeURIComponent(params.orderId)}?${qs.toString()}`
      );
      if (res.status === 401) {
        setNeedsVerification(true);
        setLoading(false);
        return;
      }
      if (!res.ok) throw new Error('Order not found');
      const data = await res.json();
      setOrder(data);
      setNeedsVerification(false);
    } catch (e: any) {
      setErrorMsg(e.message || 'Could not locate the requested order.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.orderId, token]);

  const handlePayRemainingBalance = async () => {
    if (!order) return;
    if (!window.Razorpay) {
      setErrorMsg('Razorpay gateway is loading. Please try again in a moment.');
      return;
    }

    setProcessing(true);
    setErrorMsg('');

    try {
      const rzpRes = await fetch('/api/payment/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          valcuraOrderId: order.id,
          orderToken: token,
          paymentPurpose: 'balance',
        }),
      });

      const rzpData = await rzpRes.json();
      if (!rzpRes.ok || !rzpData.success) {
        throw new Error(rzpData.error || 'Failed to initialize Razorpay balance payment.');
      }

      const rzp = new window.Razorpay({
        key: rzpData.keyId,
        amount: rzpData.amount,
        currency: rzpData.currency || 'INR',
        name: 'VALCURA',
        description: `Balance Settlement • Order #${order.id}`,
        image:
          typeof window !== 'undefined'
            ? `${window.location.origin}/brand/valcura-emblem-dark.png`
            : 'https://www.valcura.shop/brand/valcura-emblem-dark.png',
        order_id: rzpData.rzpOrderId,
        prefill: {
          name: order.customer.fullName,
          email: order.customer.email,
          contact: order.customer.phone ? `+91${order.customer.phone}` : '',
        },
        theme: { color: '#110D09' },
        modal: {
          ondismiss: () => setProcessing(false),
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch('/api/payment/verify-payment', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                valcuraOrderId: order.id,
                orderToken: token,
                paymentPurpose: 'balance',
              }),
            });

            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.success) {
              throw new Error(verifyData.error || 'Balance verification failed.');
            }

            setPaymentSuccess(true);
            router.push(verifyData.redirectUrl);
          } catch (err: any) {
            setErrorMsg(err.message || 'Verification failed.');
          } finally {
            setProcessing(false);
          }
        },
      });

      rzp.on('payment.failed', (resp: any) => {
        setProcessing(false);
        setErrorMsg(resp?.error?.description || 'Payment failed.');
      });

      rzp.open();
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to launch payment gateway.');
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-[#FAF7F2] text-[#110D09] min-h-screen py-24 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#8C6D42]" />
        <p className="text-xs text-[#554D45] mt-4 font-mono">Loading secure balance portal...</p>
      </div>
    );
  }

  if (needsVerification) {
    return (
      <div className="bg-[#FAF7F2] text-[#110D09] min-h-screen py-20 px-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white border border-[#E8DFD3] rounded-2xl p-8 space-y-4 shadow-md text-center">
          <Lock className="w-8 h-8 text-[#8C6D42] mx-auto" />
          <h1 className="text-xl font-serif font-bold uppercase">Verify Your Order</h1>
          <p className="text-xs text-[#554D45]">
            Enter the email or 10-digit mobile number used for order{' '}
            <strong className="font-mono">{params.orderId}</strong>.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchOrder(verifyContact);
            }}
            className="space-y-3"
          >
            <input
              type="text"
              required
              value={verifyContact}
              onChange={(e) => setVerifyContact(e.target.value)}
              placeholder="Checkout Email or Mobile"
              className="w-full bg-[#FAF8F5] border border-[#D5CDC2] rounded-xl px-3.5 py-2.5 text-xs font-mono"
            />
            <button type="submit" className="w-full btn-luxury-primary text-xs">
              Verify &amp; Continue
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="bg-[#FAF7F2] text-[#110D09] min-h-screen py-24 px-4 text-center">
        <h1 className="text-2xl font-serif text-[#110D09]">Order Not Found</h1>
        <p className="text-xs text-[#554D45] mt-2">
          Unable to locate order reference {params.orderId}.
        </p>
        <Link href="/" className="btn-luxury-primary mt-6 inline-block text-xs">
          Return to Home
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF7F2] text-[#110D09] min-h-screen pb-24">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="text-center space-y-3 mb-8">
          <div className="inline-flex items-center space-x-2 text-xs tracking-luxury uppercase text-[#8C6D42] font-mono font-medium">
            <Lock className="w-3.5 h-3.5" />
            <span>Powered by Razorpay • Secure Balance Portal</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif uppercase tracking-wide text-[#110D09]">
            Finalize Your Fragrance Allocation
          </h1>
          <p className="text-xs sm:text-sm text-[#554D45] font-mono">
            Order Reference: <strong className="text-[#110D09]">{order.id}</strong>
          </p>
        </div>

        {paymentSuccess || order.remainingBalance <= 0 ? (
          <div className="bg-white border border-emerald-400 rounded-2xl p-8 sm:p-10 text-center space-y-5 shadow-md">
            <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-500 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-700" />
            </div>
            <h2 className="text-2xl font-serif uppercase tracking-wide text-[#110D09]">
              Order Paid in Full
            </h2>
            <p className="text-xs sm:text-sm text-[#554D45] max-w-md mx-auto">
              Your order is fully settled and marked Ready for Fulfilment.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
              <Link
                href={`/order-confirmation/${order.id}${token ? `?token=${encodeURIComponent(token)}` : ''}`}
                className="btn-luxury-outline text-xs"
              >
                View Order Receipt
              </Link>
              <Link href="/" className="btn-luxury-primary text-xs">
                Return to Home
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-[#E8DFD3] rounded-2xl p-6 sm:p-10 shadow-md space-y-6">
            {errorMsg && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-700 flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="bg-[#FAF8F5] border border-[#E8DFD3] rounded-xl p-5 space-y-2.5 font-mono text-xs">
              <div className="flex justify-between text-[#554D45]">
                <span>Amount Paid Previously:</span>
                <span>₹{order.amountPaidToday}</span>
              </div>
              <div className="flex justify-between text-[#554D45]">
                <span>Total Order Value:</span>
                <span>₹{order.totalOrderValue}</span>
              </div>
              <div className="flex justify-between text-base font-serif text-[#110D09] pt-2.5 border-t border-[#E8DFD3] font-bold">
                <span>Balance Payable Now:</span>
                <span>₹{order.remainingBalance}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-[10px] font-mono text-[#554D45]">
              <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DFD3] space-y-1">
                <Smartphone className="w-4 h-4 text-[#8C6D42] mx-auto" />
                <span>UPI / QR</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DFD3] space-y-1">
                <CreditCard className="w-4 h-4 text-[#8C6D42] mx-auto" />
                <span>Cards</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DFD3] space-y-1">
                <Building2 className="w-4 h-4 text-[#8C6D42] mx-auto" />
                <span>NetBanking</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handlePayRemainingBalance}
              disabled={processing}
              className="w-full btn-luxury-primary py-4 text-xs sm:text-sm flex items-center justify-center gap-2"
            >
              {processing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Connecting to Razorpay...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-[#DFCBB5]" />
                  <span>Pay ₹{order.remainingBalance} via Razorpay</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
