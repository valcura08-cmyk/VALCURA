'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Script from 'next/script';
import { useRouter } from 'next/navigation';
import {
  Lock,
  ShieldCheck,
  Sparkles,
  Loader2,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Truck,
  CreditCard,
  Smartphone,
  Building2,
  Wallet,
  CheckCircle2,
  AlertCircle,
  Bell,
  ArrowRight,
  MapPin,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { Product } from '@/lib/db';
import { INDIA_STATES_AND_CITIES } from '@/data/indiaLocations';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, any>) => {
      open: () => void;
      on: (event: string, cb: (resp: any) => void) => void;
    };
  }
}

interface Props {
  products: Product[];
}

type PreferredMethod = 'all' | 'upi' | 'card' | 'netbanking' | 'wallet';

export default function CheckoutClient({ products }: Props) {
  const router = useRouter();
  const {
    items,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    totalQuantity,
  } = useCart();
  const { user, saveOrderToAccount } = useAuth();

  const cacaoCitrine = useMemo(
    () => products.find((p) => p.id === 'cacao-citrine') || products[0],
    [products]
  );

  // Check if checkout items (or flagship product) are open for live ordering
  const activeProductsForCart = useMemo(() => {
    if (items.length === 0) {
      return cacaoCitrine ? [cacaoCitrine] : [];
    }
    return items
      .map((item) => products.find((p) => p.id === item.productId))
      .filter((p): p is Product => Boolean(p));
  }, [items, products, cacaoCitrine]);

  const isStoreAcceptingOrders = useMemo(() => {
    if (activeProductsForCart.length === 0) return false;
    return activeProductsForCart.every((p) => p.isAvailable || p.isPreorder);
  }, [activeProductsForCart]);

  const unitPrice = cacaoCitrine?.fullPrice || 399;
  const mrpPrice = cacaoCitrine?.standardPrice || 599;
  const bottleCount = totalQuantity > 0 ? totalQuantity : 1;
  const totalPayableAmount = bottleCount * unitPrice;
  const standardTotalValue = bottleCount * mrpPrice;
  const totalSavings = Math.max(0, standardTotalValue - totalPayableAmount);

  // Shipping & Contact Form State
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [addressLine1, setAddressLine1] = useState(user?.address || '');
  const [addressLine2, setAddressLine2] = useState('');
  const [landmark, setLandmark] = useState('');
  const [selectedState, setSelectedState] = useState(user?.state || 'Delhi (NCT)');
  const [city, setCity] = useState(user?.city || '');
  const [pincode, setPincode] = useState(user?.pincode || '');

  const [preferredMethod, setPreferredMethod] = useState<PreferredMethod>('all');
  const [rzpScriptLoaded, setRzpScriptLoaded] = useState(false);
  const [processingStage, setProcessingStage] = useState<
    'idle' | 'creating_order' | 'opening_gateway' | 'verifying_payment' | 'success'
  >('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingOrder, setPendingOrder] = useState<{
    orderId: string;
    orderToken: string;
    fingerprint: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      if (!fullName && user.fullName) setFullName(user.fullName);
      if (!email && user.email) setEmail(user.email);
      if (!phone && user.phone) setPhone(user.phone);
      if (!addressLine1 && user.address) setAddressLine1(user.address);
      if (!selectedState && user.state) setSelectedState(user.state);
      if (!city && user.city) setCity(user.city);
      if (!pincode && user.pincode) setPincode(user.pincode);
    }
  }, [user, fullName, email, phone, addressLine1, selectedState, city, pincode]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      setRzpScriptLoaded(true);
    }
  }, []);

  const availableCities = useMemo(() => {
    const match = INDIA_STATES_AND_CITIES.find((s) => s.state === selectedState);
    return match ? match.cities : [];
  }, [selectedState]);

  const handleQuickAddCacaoCitrine = () => {
    if (!cacaoCitrine) return;
    addToCart({
      productId: cacaoCitrine.id,
      name: cacaoCitrine.name,
      slug: cacaoCitrine.slug,
      image: cacaoCitrine.images[0] || '/products/cacao-citrine-1-v3.jpg',
      category: cacaoCitrine.category,
      volume: cacaoCitrine.volume,
      quantity: 1,
      paymentPlan: 'preorder_full',
    });
  };

  const validateForm = (): string | null => {
    if (fullName.trim().length < 2) return 'Please enter your full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'Please enter a valid email address for your receipt and tracking updates.';
    }
    const cleanPhone = phone.replace(/\D/g, '').replace(/^91/, '').replace(/^0/, '');
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      return 'Please enter a valid 10-digit Indian mobile number.';
    }
    if (addressLine1.trim().length < 5) {
      return 'Please enter your complete house/flat number and street address.';
    }
    if (!selectedState.trim() || !city.trim()) {
      return 'Please select your State and enter your City.';
    }
    if (!/^[1-9]\d{5}$/.test(pincode.trim())) {
      return 'Please enter a valid 6-digit Indian PIN code.';
    }
    return null;
  };

  const handleRazorpayCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!isStoreAcceptingOrders) {
      setErrorMsg(
        'This batch slot is currently sold out. Please join the VIP restock waitlist to be notified the moment our next batch opens.'
      );
      return;
    }

    const validationError = validateForm();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    if (!window.Razorpay && !rzpScriptLoaded) {
      setErrorMsg(
        'Razorpay payment gateway is still loading. Please wait a moment and try again.'
      );
      return;
    }

    const cleanPhone = phone.replace(/\D/g, '').replace(/^91/, '').replace(/^0/, '');
    const orderItems =
      items.length > 0
        ? items.map((i) => ({
            productId: i.productId,
            name: i.name,
            quantity: i.quantity || 1,
            paymentPlan: 'preorder_full',
          }))
        : [
            {
              productId: cacaoCitrine?.id || 'cacao-citrine',
              name: cacaoCitrine?.name || 'Cacao Citrine',
              quantity: 1,
              paymentPlan: 'preorder_full',
            },
          ];

    const customerPayload = {
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: cleanPhone,
      addressLine1: addressLine1.trim(),
      addressLine2: addressLine2.trim(),
      landmark: landmark.trim(),
      city: city.trim(),
      state: selectedState.trim(),
      pincode: pincode.trim(),
    };
    const fingerprint = JSON.stringify({ customerPayload, orderItems });

    try {
      // Step 1: Reuse existing unpaid order if details didn't change (prevents duplicate orders on retry)
      let orderId = pendingOrder?.fingerprint === fingerprint ? pendingOrder.orderId : '';
      let orderToken = pendingOrder?.fingerprint === fingerprint ? pendingOrder.orderToken : '';

      if (!orderId || !orderToken) {
        setProcessingStage('creating_order');
        const orderRes = await fetch('/api/orders/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customer: customerPayload,
            items: orderItems,
          }),
        });

        const orderData = await orderRes.json();
        if (!orderRes.ok || !orderData.success) {
          throw new Error(orderData.error || 'Could not initialize your order.');
        }

        orderId = orderData.orderId;
        orderToken = orderData.orderToken;
        setPendingOrder({ orderId, orderToken, fingerprint });
      }

      // Step 2: Create Razorpay Order on server (amount computed strictly server-side)
      setProcessingStage('opening_gateway');
      const rzpRes = await fetch('/api/payment/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          valcuraOrderId: orderId,
          orderToken,
          paymentPurpose: 'initial',
        }),
      });

      const rzpData = await rzpRes.json();
      if (!rzpRes.ok || !rzpData.success) {
        // Clear cached order if server says order is no longer payable
        if (rzpRes.status === 400 || rzpRes.status === 404) {
          setPendingOrder(null);
        }
        throw new Error(rzpData.error || 'Could not initialize Razorpay gateway.');
      }

      if (!window.Razorpay) {
        throw new Error('Razorpay Checkout SDK failed to load. Please refresh and try again.');
      }

      // Step 3: Launch Official Razorpay Checkout Modal
      const rzpOptions: Record<string, any> = {
        key: rzpData.keyId,
        amount: rzpData.amount,
        currency: rzpData.currency || 'INR',
        name: 'VALCURA',
        description: `Order #${orderId} • ${bottleCount} × 50 ML Eau de Parfum`,
        image: '/brand/valcura-emblem-dark.png',
        order_id: rzpData.rzpOrderId,
        prefill: {
          name: fullName.trim(),
          email: email.trim().toLowerCase(),
          contact: `+91${cleanPhone}`,
        },
        notes: {
          valcuraOrderId: orderId,
          preferredMethod,
        },
        theme: {
          color: '#110D09',
          backdrop_color: 'rgba(17, 13, 9, 0.72)',
        },
        modal: {
          confirm_close: true,
          ondismiss: () => {
            setProcessingStage('idle');
            setErrorMsg('Payment window closed before completion. You can retry securely below.');
          },
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            setProcessingStage('verifying_payment');
            const verifyRes = await fetch('/api/payment/verify-payment', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                valcuraOrderId: orderId,
                orderToken,
                paymentPurpose: 'initial',
              }),
            });

            const verifyData = await verifyRes.json();
            if (!verifyRes.ok || !verifyData.success) {
              throw new Error(
                verifyData.error || 'Payment verification failed. Please contact support.'
              );
            }

            setProcessingStage('success');
            if (verifyData.order) {
              saveOrderToAccount(verifyData.order);
            }
            clearCart();
            router.push(
              verifyData.redirectUrl ||
                `/order-confirmation/${orderId}?token=${encodeURIComponent(orderToken)}`
            );
          } catch (verifyErr: any) {
            setProcessingStage('idle');
            setErrorMsg(
              verifyErr.message ||
                'Could not verify payment signature. If money was deducted, contact valcura08@gmail.com.'
            );
          }
        },
      };

      const rzpInstance = new window.Razorpay(rzpOptions);
      rzpInstance.on('payment.failed', (failResp: any) => {
        setProcessingStage('idle');
        const reason =
          failResp?.error?.description ||
          failResp?.error?.reason ||
          'Payment declined by bank or insufficient balance';
        setErrorMsg(
          `Payment failed (${reason}). No amount was captured and your order is NOT booked — you may retry with another UPI ID, card, or bank.`
        );
      });

      rzpInstance.open();
    } catch (err: any) {
      setProcessingStage('idle');
      setErrorMsg(err.message || 'Unable to process checkout. Please try again.');
    }
  };

  const methodOptions: Array<{
    id: PreferredMethod;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'upi',
      title: 'UPI & QR Code',
      subtitle: 'GPay, PhonePe, Paytm, BHIM, Cred',
      icon: <Smartphone className="w-4 h-4 text-[#8C6D42]" />,
    },
    {
      id: 'card',
      title: 'Credit & Debit Cards',
      subtitle: 'Visa, Mastercard, RuPay, Amex',
      icon: <CreditCard className="w-4 h-4 text-[#8C6D42]" />,
    },
    {
      id: 'netbanking',
      title: 'NetBanking',
      subtitle: 'HDFC, ICICI, SBI, Axis & 50+ Banks',
      icon: <Building2 className="w-4 h-4 text-[#8C6D42]" />,
    },
    {
      id: 'wallet',
      title: 'Wallets & Pay Later',
      subtitle: 'Amazon Pay, Simpl, LazyPay, EMI',
      icon: <Wallet className="w-4 h-4 text-[#8C6D42]" />,
    },
  ];

  const isBusy = processingStage !== 'idle';

  return (
    <div className="bg-[#FAF7F2] text-[#110D09] min-h-screen pb-14">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
        onLoad={() => setRzpScriptLoaded(true)}
      />

      {/* Top Security Strip */}
      <div className="border-b border-[#E8DFD3] bg-white/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/shop"
            className="text-xs tracking-luxury uppercase text-[#110D09] hover:text-[#8C6D42] font-semibold transition-colors"
          >
            ← Return to Fragrances
          </Link>

          <div className="flex items-center gap-2 text-[11px] font-mono text-[#554D45]">
            <Lock className="w-3.5 h-3.5 text-emerald-700" />
            <span>
              256-Bit SSL Encrypted •{' '}
              <strong className="text-[#110D09]">Powered by Razorpay</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        {/* Luxury Editorial Header */}
        <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-8 space-y-1.5">
          <span className="text-[10px] tracking-[0.28em] uppercase text-[#8C6D42] font-mono font-bold block">
            VALCURA Atelier Checkout
          </span>
          <h1 className="text-2xl sm:text-4xl font-serif font-bold uppercase tracking-wide text-[#110D09]">
            Secure Payment &amp; Delivery
          </h1>
          <p className="text-xs sm:text-sm text-[#554D45] font-light">
            Pay seamlessly via UPI, Credit/Debit Cards, NetBanking, or Wallets — protected by Razorpay bank-grade verification.
          </p>
        </div>

        {/* Batch Availability Notice if Out of Stock */}
        {!isStoreAcceptingOrders && (
          <div className="mb-6 bg-amber-50 border border-amber-300 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-amber-900 text-amber-100 flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <h2 className="text-xs sm:text-sm font-serif font-bold uppercase text-amber-950">
                  Current Batch Slot Sold Out
                </h2>
                <p className="text-xs text-amber-900/85 font-light">
                  Cacao Citrine is currently sold out for this slot. Join the priority waitlist so we notify you the instant the next slot opens.
                </p>
              </div>
            </div>
            <Link
              href="/product/cacao-citrine#notify"
              className="btn-luxury-primary py-2.5 px-5 text-[11px] shrink-0"
            >
              Notify Me For Next Slot →
            </Link>
          </div>
        )}

        <form onSubmit={handleRazorpayCheckout}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* LEFT COLUMN: Shipping + Razorpay Gateway */}
            <div className="lg:col-span-7 space-y-5">
              {/* STEP 1: Shipping & Contact */}
              <div className="bg-white border border-[#E8DFD3] rounded-2xl p-5 sm:p-7 shadow-xs space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#E8DFD3]">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#110D09] text-[#FAF7F2] text-[11px] font-mono font-bold flex items-center justify-center">
                      1
                    </span>
                    <div>
                      <h2 className="text-sm sm:text-base font-serif font-bold uppercase tracking-wide text-[#110D09]">
                        Delivery &amp; Contact Details
                      </h2>
                      <p className="text-[11px] text-[#554D45] font-light">
                        Where should we dispatch your sealed 50 ML flacon?
                      </p>
                    </div>
                  </div>
                  <MapPin className="w-4 h-4 text-[#8C6D42]" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#554D45] font-semibold mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Aarav Sharma"
                      className="w-full bg-[#FAF8F5] border border-[#D5CDC2] rounded-xl px-3.5 py-2.5 text-xs text-[#110D09] focus:outline-none focus:border-[#110D09] focus:bg-white transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#554D45] font-semibold mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full bg-[#FAF8F5] border border-[#D5CDC2] rounded-xl px-3.5 py-2.5 text-xs text-[#110D09] focus:outline-none focus:border-[#110D09] focus:bg-white transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#554D45] font-semibold mb-1">
                      Mobile Number (WhatsApp / Tracking) *
                    </label>
                    <div className="flex">
                      <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-[#D5CDC2] bg-[#F4ECE1] text-xs font-mono font-bold text-[#110D09]">
                        +91
                      </span>
                      <input
                        type="tel"
                        required
                        maxLength={10}
                        value={phone}
                        onChange={(e) =>
                          setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                        }
                        placeholder="9876543210"
                        className="w-full bg-[#FAF8F5] border border-[#D5CDC2] rounded-r-xl px-3.5 py-2.5 text-xs font-mono text-[#110D09] focus:outline-none focus:border-[#110D09] focus:bg-white transition-colors"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#554D45] font-semibold mb-1">
                      House / Flat No., Building &amp; Street *
                    </label>
                    <input
                      type="text"
                      required
                      value={addressLine1}
                      onChange={(e) => setAddressLine1(e.target.value)}
                      placeholder="e.g. 42, Roseview Apartments, MG Road"
                      className="w-full bg-[#FAF8F5] border border-[#D5CDC2] rounded-xl px-3.5 py-2.5 text-xs text-[#110D09] focus:outline-none focus:border-[#110D09] focus:bg-white transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#554D45] font-semibold mb-1">
                      Area / Locality (Optional)
                    </label>
                    <input
                      type="text"
                      value={addressLine2}
                      onChange={(e) => setAddressLine2(e.target.value)}
                      placeholder="Colony, Sector, Phase"
                      className="w-full bg-[#FAF8F5] border border-[#D5CDC2] rounded-xl px-3.5 py-2.5 text-xs text-[#110D09] focus:outline-none focus:border-[#110D09] focus:bg-white transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#554D45] font-semibold mb-1">
                      Landmark (Optional)
                    </label>
                    <input
                      type="text"
                      value={landmark}
                      onChange={(e) => setLandmark(e.target.value)}
                      placeholder="Near Park / Metro / Hospital"
                      className="w-full bg-[#FAF8F5] border border-[#D5CDC2] rounded-xl px-3.5 py-2.5 text-xs text-[#110D09] focus:outline-none focus:border-[#110D09] focus:bg-white transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#554D45] font-semibold mb-1">
                      State *
                    </label>
                    <select
                      required
                      value={selectedState}
                      onChange={(e) => {
                        setSelectedState(e.target.value);
                        setCity('');
                      }}
                      className="w-full bg-[#FAF8F5] border border-[#D5CDC2] rounded-xl px-3.5 py-2.5 text-xs text-[#110D09] focus:outline-none focus:border-[#110D09] focus:bg-white transition-colors"
                    >
                      {INDIA_STATES_AND_CITIES.map((item) => (
                        <option key={item.state} value={item.state}>
                          {item.state}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#554D45] font-semibold mb-1">
                      City *
                    </label>
                    <input
                      type="text"
                      required
                      list="valcura-city-list"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Select or type city"
                      className="w-full bg-[#FAF8F5] border border-[#D5CDC2] rounded-xl px-3.5 py-2.5 text-xs text-[#110D09] focus:outline-none focus:border-[#110D09] focus:bg-white transition-colors"
                    />
                    <datalist id="valcura-city-list">
                      {availableCities.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#554D45] font-semibold mb-1">
                      6-Digit PIN Code *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={pincode}
                      onChange={(e) =>
                        setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="e.g. 110001"
                      className="w-full bg-[#FAF8F5] border border-[#D5CDC2] rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#110D09] focus:outline-none focus:border-[#110D09] focus:bg-white transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* STEP 2: Powered by Razorpay Payment Gateway */}
              <div className="bg-white border border-[#E8DFD3] rounded-2xl p-5 sm:p-7 shadow-xs space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E8DFD3]">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-[#110D09] text-[#FAF7F2] text-[11px] font-mono font-bold flex items-center justify-center">
                      2
                    </span>
                    <div>
                      <h2 className="text-sm sm:text-base font-serif font-bold uppercase tracking-wide text-[#110D09]">
                        Payment Method
                      </h2>
                      <p className="text-[11px] text-[#554D45] font-light">
                        All Indian payment modes supported seamlessly
                      </p>
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#072654] text-white text-[10px] font-mono font-bold tracking-wider">
                    <ShieldCheck className="w-3.5 h-3.5 text-sky-300" />
                    <span>POWERED BY RAZORPAY</span>
                  </div>
                </div>

                {/* Method Selector Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {methodOptions.map((opt) => {
                    const selected = preferredMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPreferredMethod(opt.id)}
                        className={`text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 cursor-pointer ${
                          selected
                            ? 'border-[#110D09] bg-[#FAF6EE] shadow-xs ring-1 ring-[#110D09]'
                            : 'border-[#E8DFD3] bg-[#FAF8F5] hover:border-[#8C6D42]'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-lg bg-white border border-[#E8DFD3] flex items-center justify-center shrink-0">
                          {opt.icon}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-serif font-bold text-[#110D09]">
                            {opt.title}
                          </p>
                          <p className="text-[10px] text-[#554D45] font-mono leading-snug">
                            {opt.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Error Alert */}
                {errorMsg && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* Pay Now CTA */}
                <div className="space-y-3 pt-1">
                  <button
                    type="submit"
                    disabled={isBusy || !isStoreAcceptingOrders}
                    className="w-full py-4 px-6 rounded-xl bg-[#110D09] hover:bg-[#8C6D42] disabled:bg-[#110D09]/40 disabled:cursor-not-allowed text-[#FAF7F2] font-serif font-bold text-sm sm:text-base uppercase tracking-[0.16em] shadow-lg transition-all flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    {isBusy ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>
                          {processingStage === 'creating_order' && 'Securing Your Order...'}
                          {processingStage === 'opening_gateway' && 'Connecting to Razorpay...'}
                          {processingStage === 'verifying_payment' && 'Verifying Bank Signature...'}
                          {processingStage === 'success' && 'Payment Confirmed! Redirecting...'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4 text-[#DFCBB5]" />
                        <span>Pay ₹{totalPayableAmount} Securely via Razorpay</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[10px] font-mono text-[#554D45]">
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                      UPI / QR
                    </span>
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                      Cards
                    </span>
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                      NetBanking
                    </span>
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                      Wallets &amp; EMI
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Sticky Bag & Security Summary */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white border border-[#E8DFD3] rounded-2xl p-5 sm:p-6 shadow-xs sticky top-20 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#E8DFD3]">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-[#8C6D42]" />
                    <h2 className="text-sm font-serif font-bold uppercase tracking-wide text-[#110D09]">
                      Order Summary
                    </h2>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-[#8C6D42]">
                    {bottleCount} Bottle{bottleCount > 1 ? 's' : ''}
                  </span>
                </div>

                {items.length > 0 ? (
                  <div className="space-y-3">
                    {items.map((item) => (
                      <div
                        key={item.productId}
                        className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E8DFD3] flex items-center gap-3"
                      >
                        <div className="relative w-14 h-16 rounded-lg bg-[#F4ECE1] border border-[#E8DFD3] shrink-0 overflow-hidden">
                          <Image
                            src={item.image || '/products/cacao-citrine-1-v3.jpg'}
                            alt={item.name}
                            fill
                            className="object-cover"
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-serif font-bold text-sm text-[#110D09] truncate">
                              {item.name}
                            </h3>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.productId)}
                              className="text-[#110D09]/40 hover:text-red-600 transition-colors p-0.5"
                              title="Remove item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <p className="text-[10px] text-[#8C6D42] font-mono">
                            {item.category} • {item.volume}
                          </p>

                          <div className="flex items-center justify-between mt-2">
                            <div className="inline-flex items-center border border-[#D5CDC2] rounded-lg bg-white overflow-hidden">
                              <button
                                type="button"
                                onClick={() =>
                                  item.quantity > 1
                                    ? updateQuantity(item.productId, item.quantity - 1)
                                    : removeFromCart(item.productId)
                                }
                                className="w-6 h-6 flex items-center justify-center text-[#110D09] hover:bg-[#FAF6EE]"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-7 text-center text-xs font-mono font-bold">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuantity(
                                    item.productId,
                                    Math.min(10, item.quantity + 1)
                                  )
                                }
                                className="w-6 h-6 flex items-center justify-center text-[#110D09] hover:bg-[#FAF6EE]"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>

                            <div className="text-right">
                              <p className="font-mono font-bold text-xs text-[#110D09]">
                                ₹{unitPrice * item.quantity}
                              </p>
                              <p className="text-[9px] text-[#110D09]/40 line-through font-mono">
                                ₹{mrpPrice * item.quantity}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E8DFD3] space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="relative w-14 h-16 rounded-lg bg-[#F4ECE1] border border-[#E8DFD3] shrink-0 overflow-hidden">
                        <Image
                          src={cacaoCitrine?.images[0] || '/products/cacao-citrine-1-v3.jpg'}
                          alt={cacaoCitrine?.name || 'Cacao Citrine'}
                          fill
                          className="object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-serif font-bold text-sm text-[#110D09] truncate">
                          {cacaoCitrine?.name || 'Cacao Citrine'}
                        </h3>
                        <p className="text-[10px] text-[#8C6D42] font-mono">
                          Unisex • 50 ML Eau de Parfum
                        </p>
                        <span className="inline-block px-2 py-0.5 mt-1 rounded bg-[#FAF6EE] border border-[#E8DFD3] text-[9px] font-mono font-bold text-[#8C6D42]">
                          Launch Privilege: ₹{unitPrice}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono font-bold text-sm text-[#110D09]">₹{unitPrice}</p>
                        <p className="text-[9px] text-[#110D09]/40 line-through font-mono">
                          ₹{mrpPrice}
                        </p>
                      </div>
                    </div>

                    {isStoreAcceptingOrders && (
                      <button
                        type="button"
                        onClick={handleQuickAddCacaoCitrine}
                        className="w-full py-2 px-3 rounded-lg bg-white border border-[#8C6D42] hover:bg-[#8C6D42] hover:text-white text-[11px] font-serif font-bold text-[#8C6D42] transition-colors flex items-center justify-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add to Bag</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Totals */}
                <div className="space-y-2 pt-3 border-t border-[#E8DFD3] text-xs font-mono">
                  <div className="flex justify-between text-[#554D45]">
                    <span>Standard Retail Value:</span>
                    <span className="line-through">₹{standardTotalValue}</span>
                  </div>
                  <div className="flex justify-between text-[#8C6D42] font-bold">
                    <span>Launch Privilege Savings:</span>
                    <span>- ₹{totalSavings}</span>
                  </div>
                  <div className="flex justify-between text-[#554D45]">
                    <span>Pan-India Insured Courier:</span>
                    <span className="text-emerald-700 font-bold uppercase text-[10px]">
                      COMPLIMENTARY (₹0)
                    </span>
                  </div>

                  <div className="flex justify-between items-baseline pt-3 border-t border-[#E8DFD3]">
                    <span className="font-serif font-bold text-sm sm:text-base text-[#110D09]">
                      Total Payable:
                    </span>
                    <span className="font-mono font-bold text-xl text-[#110D09]">
                      ₹{totalPayableAmount}
                    </span>
                  </div>
                </div>

                {/* Security Pillars */}
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <div className="p-2.5 bg-[#FAF8F5] border border-[#E8DFD3] rounded-xl text-center space-y-0.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 mx-auto" />
                    <p className="text-[10px] font-bold text-[#110D09]">PCI-DSS Level 1</p>
                    <p className="text-[9px] text-[#554D45] font-mono">Razorpay Secured</p>
                  </div>
                  <div className="p-2.5 bg-[#FAF8F5] border border-[#E8DFD3] rounded-xl text-center space-y-0.5">
                    <Lock className="w-4 h-4 text-[#8C6D42] mx-auto" />
                    <p className="text-[10px] font-bold text-[#110D09]">HMAC-SHA256</p>
                    <p className="text-[9px] text-[#554D45] font-mono">Bank Verified</p>
                  </div>
                  <div className="p-2.5 bg-[#FAF8F5] border border-[#E8DFD3] rounded-xl text-center space-y-0.5">
                    <Truck className="w-4 h-4 text-[#8C6D42] mx-auto" />
                    <p className="text-[10px] font-bold text-[#110D09]">Insured Dispatch</p>
                    <p className="text-[9px] text-[#554D45] font-mono">Pan-India Free</p>
                  </div>
                  <div className="p-2.5 bg-[#FAF8F5] border border-[#E8DFD3] rounded-xl text-center space-y-0.5">
                    <Sparkles className="w-4 h-4 text-[#8C6D42] mx-auto" />
                    <p className="text-[10px] font-bold text-[#110D09]">100% Authentic</p>
                    <p className="text-[9px] text-[#554D45] font-mono">Atelier Direct</p>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-[#FAF6EE] border border-[#E8DFD3] text-center font-mono text-[10px] text-[#554D45]">
                  Concierge Support: <strong className="text-[#110D09]">valcura08@gmail.com</strong>
                </div>
              </div>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
