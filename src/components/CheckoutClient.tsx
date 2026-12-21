'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Script from 'next/script';
import { useRouter } from 'next/navigation';
import {
  Lock,
  Loader2,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  Smartphone,
  Building2,
  Wallet,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ChevronDown,
  Search,
  Check,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { Product } from '@/lib/db';
import {
  ALL_INDIAN_STATES,
  getCitiesForState,
} from '@/data/indiaLocations';
import { validateOrderSmartly, normalizeIndianMobile } from '@/lib/smartValidator';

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

interface ScrollSelectProps {
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  value: string;
  options: string[];
  disabled?: boolean;
  error?: string;
  onChange: (val: string) => void;
}

function ScrollSelect({
  label,
  placeholder,
  searchPlaceholder,
  value,
  options,
  disabled = false,
  error,
  onChange,
}: ScrollSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.toLowerCase().includes(q));
  }, [options, query]);

  return (
    <div ref={containerRef} className="relative">
      <label className="block text-xs font-medium text-[#5E544A] mb-1.5">
        {label}
      </label>

      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            setOpen((prev) => !prev);
            setQuery('');
          }
        }}
        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs transition-all text-left cursor-pointer ${
          disabled
            ? 'bg-[#F5EFE6]/60 border-[#EAE1D3] text-[#9A8F82] cursor-not-allowed'
            : error
            ? 'bg-rose-50/40 border-rose-300 text-[#1C1611]'
            : open
            ? 'bg-white border-[#1C1611] text-[#1C1611]'
            : 'bg-[#FAF7F2] border-[#E4DACB] hover:border-[#8C6D42] text-[#1C1611]'
        }`}
      >
        <span className={value ? 'font-medium text-[#1C1611] truncate' : 'text-[#8C8073] truncate'}>
          {value || placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#8C6D42] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-40 bg-white border border-[#E2D8C9] rounded-xl shadow-lg overflow-hidden animate-fade-in">
          <div className="p-2 border-b border-[#EFE8DC] bg-[#FAF7F2] flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-[#8C6D42] shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              autoFocus
              className="w-full bg-transparent text-xs text-[#1C1611] placeholder:text-[#8C8073] focus:outline-none"
            />
          </div>

          <div className="max-h-52 overflow-y-auto divide-y divide-[#F5EFE6]">
            {filteredOptions.length === 0 ? (
              <div className="px-3.5 py-4 text-xs text-[#8C8073] text-center">
                No match found
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.toLowerCase() === value.toLowerCase();
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      onChange(opt);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`w-full px-3.5 py-2.5 text-xs text-left flex items-center justify-between transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#1C1611] text-[#FAF7F2] font-medium'
                        : 'text-[#1C1611] hover:bg-[#FAF7F2]'
                    }`}
                  >
                    <span className="truncate">{opt}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#DFCBB5] shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {error && <p className="text-[11px] text-rose-600 mt-1">{error}</p>}
    </div>
  );
}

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
    return activeProductsForCart.every((p) => p.isPreorder || (p.isAvailable && p.inventory > 0));
  }, [activeProductsForCart]);

  const unitPrice = cacaoCitrine?.fullPrice || 499;
  const mrpPrice = cacaoCitrine?.standardPrice || 599;
  const bottleCount = totalQuantity > 0 ? totalQuantity : 1;

  const { totalPayableAmount, standardTotalValue, totalSavings } = useMemo(() => {
    if (items.length === 0) {
      const payable = unitPrice;
      const std = mrpPrice;
      return {
        totalPayableAmount: payable,
        standardTotalValue: std,
        totalSavings: Math.max(0, std - payable),
      };
    }

    let payable = 0;
    let std = 0;
    for (const item of items) {
      const prod = products.find((p) => p.id === item.productId);
      const itemSell = Number(prod?.fullPrice) || Number(item.fullUnitPrice) || unitPrice;
      const itemStd = Number(prod?.standardPrice) || Number(item.standardUnitPrice) || Math.max(mrpPrice, itemSell);
      const qty = Math.max(1, item.quantity || 1);
      payable += itemSell * qty;
      std += itemStd * qty;
    }

    return {
      totalPayableAmount: payable,
      standardTotalValue: std,
      totalSavings: Math.max(0, std - payable),
    };
  }, [items, products, unitPrice, mrpPrice]);

  // Mandatory Customer Details State
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone ? normalizeIndianMobile(user.phone) : '');
  const [addressLine1, setAddressLine1] = useState(user?.address || '');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [selectedState, setSelectedState] = useState(user?.state || '');
  const [city, setCity] = useState(user?.city || '');

  // PIN Auto-detection State
  const [pinLookupLoading, setPinLookupLoading] = useState(false);
  const [pinDetectedInfo, setPinDetectedInfo] = useState<{
    pincode: string;
    state: string;
    city: string;
    postOffice?: string;
  } | null>(null);
  const [pinLookupError, setPinLookupError] = useState('');

  // UI & Payment State
  const [preferredMethod, setPreferredMethod] = useState<PreferredMethod>('all');
  const [rzpScriptLoaded, setRzpScriptLoaded] = useState(false);
  const [showFieldErrors, setShowFieldErrors] = useState(false);
  const [processingStage, setProcessingStage] = useState<
    'idle' | 'creating_order' | 'opening_gateway' | 'verifying_payment' | 'success'
  >('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingOrder, setPendingOrder] = useState<{
    orderId: string;
    orderToken: string;
    fingerprint: string;
  } | null>(null);

  const prefilledEmailRef = useRef<string | null>(null);

  useEffect(() => {
    if (user && prefilledEmailRef.current !== user.email) {
      prefilledEmailRef.current = user.email;
      setFullName((prev) => prev || user.fullName || '');
      setEmail((prev) => prev || user.email || '');
      setPhone((prev) => prev || (user.phone ? normalizeIndianMobile(user.phone) : ''));
      setAddressLine1((prev) => prev || user.address || '');
      setSelectedState((prev) => prev || user.state || '');
      setCity((prev) => prev || user.city || '');
      setPincode((prev) => prev || user.pincode || '');
    }
  }, [user]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      setRzpScriptLoaded(true);
    }
  }, []);

  // Automatically detect State & City when 6-digit Indian PIN code is entered
  useEffect(() => {
    const cleanPin = pincode.trim();
    if (!/^[1-9]\d{5}$/.test(cleanPin)) {
      setPinDetectedInfo(null);
      setPinLookupError('');
      return;
    }

    let cancelled = false;
    setPinLookupLoading(true);
    setPinLookupError('');

    fetch(`/api/pincode?code=${encodeURIComponent(cleanPin)}`)
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data.success && data.state) {
          setPinDetectedInfo({
            pincode: cleanPin,
            state: data.state,
            city: data.city || '',
            postOffice: data.postOffice || '',
          });
          setSelectedState(data.state);
          if (data.city) {
            setCity(data.city);
          }
        } else {
          setPinDetectedInfo(null);
          setPinLookupError(data.error || 'Could not detect PIN code region.');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPinLookupError('');
        }
      })
      .finally(() => {
        if (!cancelled) setPinLookupLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pincode]);

  // Cities shown in City scrollbar: strictly cities belonging to selectedState (+ detected city if not yet listed)
  const availableCities = useMemo(() => {
    if (!selectedState) return [];
    const baseCities = getCitiesForState(selectedState);
    if (
      pinDetectedInfo &&
      pinDetectedInfo.state.toLowerCase() === selectedState.toLowerCase() &&
      pinDetectedInfo.city &&
      !baseCities.some((c) => c.toLowerCase() === pinDetectedInfo.city.toLowerCase())
    ) {
      return [pinDetectedInfo.city, ...baseCities];
    }
    if (
      city &&
      !baseCities.some((c) => c.toLowerCase() === city.toLowerCase())
    ) {
      return [city, ...baseCities];
    }
    return baseCities;
  }, [selectedState, pinDetectedInfo, city]);

  // Live Smart AI Verification Report
  const smartReport = useMemo(() => {
    return validateOrderSmartly({
      fullName,
      email,
      phone,
      addressLine1,
      pincode,
      state: selectedState,
      city,
      detectedPinState: pinDetectedInfo?.state || null,
    });
  }, [fullName, email, phone, addressLine1, pincode, selectedState, city, pinDetectedInfo]);

  const handleStateChange = (newState: string) => {
    setSelectedState(newState);
    const validCities = getCitiesForState(newState);
    if (!validCities.some((c) => c.toLowerCase() === city.toLowerCase())) {
      setCity('');
    }
  };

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
      paymentPlan: 'standard_full',
      standardUnitPrice: cacaoCitrine.standardPrice || 599,
      fullUnitPrice: cacaoCitrine.fullPrice || 499,
    });
  };

  const handleRazorpayCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setShowFieldErrors(true);
    setErrorMsg('');

    if (!isStoreAcceptingOrders) {
      setErrorMsg('This fragrance is currently unavailable for checkout.');
      return;
    }

    if (!smartReport.valid) {
      const firstError =
        Object.values(smartReport.errors)[0] ||
        'Please complete all mandatory customer details accurately.';
      setErrorMsg(firstError);
      return;
    }

    if (!window.Razorpay && !rzpScriptLoaded) {
      setErrorMsg(
        'Razorpay secure payment gateway is loading. Please wait a second and try again.'
      );
      return;
    }

    const cleanPhone = normalizeIndianMobile(phone);
    const orderItems =
      items.length > 0
        ? items.map((i) => ({
            productId: i.productId,
            name: i.name,
            quantity: i.quantity || 1,
            paymentPlan: 'standard_full',
          }))
        : [
            {
              productId: cacaoCitrine?.id || 'cacao-citrine',
              name: cacaoCitrine?.name || 'Cacao Citrine',
              quantity: 1,
              paymentPlan: 'standard_full',
            },
          ];

    const customerPayload = {
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: cleanPhone,
      addressLine1: addressLine1.trim(),
      city: city.trim(),
      state: selectedState.trim(),
      pincode: pincode.trim(),
    };
    const fingerprint = JSON.stringify({ customerPayload, orderItems });

    try {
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
        if (rzpRes.status === 400 || rzpRes.status === 404) {
          setPendingOrder(null);
        }
        throw new Error(rzpData.error || 'Could not initialize Razorpay gateway.');
      }

      if (!window.Razorpay) {
        throw new Error('Razorpay Checkout SDK failed to load. Please refresh and try again.');
      }

      const rzpOptions: Record<string, any> = {
        key: rzpData.keyId,
        amount: rzpData.amount,
        currency: rzpData.currency || 'INR',
        name: 'VALCURA',
        description: `Order #${orderId} • ${bottleCount} × 50 ML Eau de Parfum`,
        image:
          typeof window !== 'undefined'
            ? `${window.location.origin}/brand/valcura-emblem-dark.png`
            : 'https://www.valcura.shop/brand/valcura-emblem-dark.png',
        order_id: rzpData.rzpOrderId,
        prefill: {
          name: customerPayload.fullName,
          email: customerPayload.email,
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
            setErrorMsg('Payment window closed before completion. You can retry safely below.');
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
                'Could not verify payment signature. If money was deducted, email valcura08@gmail.com.'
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
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'all', label: 'All Methods', icon: <Lock className="w-3.5 h-3.5" /> },
    { id: 'upi', label: 'UPI / QR', icon: <Smartphone className="w-3.5 h-3.5" /> },
    { id: 'card', label: 'Card', icon: <CreditCard className="w-3.5 h-3.5" /> },
    { id: 'netbanking', label: 'NetBanking', icon: <Building2 className="w-3.5 h-3.5" /> },
    { id: 'wallet', label: 'Wallet', icon: <Wallet className="w-3.5 h-3.5" /> },
  ];

  const isBusy = processingStage !== 'idle';
  const phoneDigitsCount = normalizeIndianMobile(phone).length;

  return (
    <div className="bg-[#FAF7F2] text-[#1C1611] min-h-screen pb-14 sm:pb-16">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
        onLoad={() => setRzpScriptLoaded(true)}
      />

      {/* Minimal Header Strip */}
      <div className="border-b border-[#EDE6DA] bg-[#FAF7F2]/90 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <Link
            href="/product/cacao-citrine"
            className="text-xs text-[#6E6358] hover:text-[#1C1611] transition-colors"
          >
            ← Back to Shop
          </Link>

          <div className="flex items-center gap-1.5 text-[11px] text-[#6E6358]">
            <Lock className="w-3 h-3 text-[#4A6B53]" />
            <span>Razorpay 256-Bit Encrypted</span>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-serif font-medium tracking-wide text-[#1C1611]">
            Checkout
          </h1>
          <p className="text-xs text-[#6E6358] mt-1">
            Enter your shipping details and complete payment via Razorpay.
          </p>
        </div>

        <form onSubmit={handleRazorpayCheckout} noValidate>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* LEFT COLUMN: Shipping Details + Smooth Payment */}
            <div className="lg:col-span-7 space-y-5">
              {/* DELIVERY DETAILS CARD */}
              <div className="bg-[#FDFBF8] border border-[#EAE1D3] rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#EFE8DC]">
                  <h2 className="text-base font-serif text-[#1C1611]">
                    Delivery Details
                  </h2>
                  <span
                    className={`text-[11px] px-2.5 py-0.5 rounded-full font-medium transition-colors ${
                      smartReport.valid
                        ? 'bg-[#EEF4EE] text-[#4A6B53]'
                        : 'bg-[#F5EFE6] text-[#7D613D]'
                    }`}
                  >
                    {smartReport.valid ? 'Verified ✓' : `${smartReport.score}% Ready`}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Full Name */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#5E544A] mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full name for delivery"
                      className={`w-full rounded-xl px-3.5 py-2.5 text-xs text-[#1C1611] border focus:outline-none transition-all ${
                        showFieldErrors && smartReport.errors.fullName
                          ? 'bg-rose-50/40 border-rose-300 focus:border-rose-500'
                          : 'bg-[#FAF7F2] border-[#E4DACB] focus:border-[#1C1611] focus:bg-white'
                      }`}
                    />
                    {showFieldErrors && smartReport.errors.fullName && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {smartReport.errors.fullName}
                      </p>
                    )}
                  </div>

                  {/* Email */}
                  <div>
                    <label className="block text-xs font-medium text-[#5E544A] mb-1.5">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className={`w-full rounded-xl px-3.5 py-2.5 text-xs text-[#1C1611] border focus:outline-none transition-all ${
                        showFieldErrors && smartReport.errors.email
                          ? 'bg-rose-50/40 border-rose-300 focus:border-rose-500'
                          : 'bg-[#FAF7F2] border-[#E4DACB] focus:border-[#1C1611] focus:bg-white'
                      }`}
                    />
                    {smartReport.emailSuggestion && (
                      <button
                        type="button"
                        onClick={() => setEmail(smartReport.emailSuggestion!)}
                        className="mt-1 text-[11px] text-[#8C6D42] hover:text-[#1C1611] underline cursor-pointer"
                      >
                        Use {smartReport.emailSuggestion}?
                      </button>
                    )}
                    {showFieldErrors && smartReport.errors.email && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {smartReport.errors.email}
                      </p>
                    )}
                  </div>

                  {/* Indian +91 Mobile */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-medium text-[#5E544A]">
                        Mobile Number
                      </label>
                      <span
                        className={`text-[11px] ${
                          phoneDigitsCount === 10 ? 'text-[#4A6B53] font-medium' : 'text-[#8C8073]'
                        }`}
                      >
                        {phoneDigitsCount}/10
                      </span>
                    </div>
                    <div className="flex">
                      <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-[#E4DACB] bg-[#F3ECE1] text-xs font-medium text-[#5E544A]">
                        +91
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        required
                        maxLength={10}
                        value={phone}
                        onChange={(e) =>
                          setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                        }
                        placeholder="10-digit mobile"
                        className={`w-full rounded-r-xl px-3.5 py-2.5 text-xs text-[#1C1611] border focus:outline-none transition-all ${
                          showFieldErrors && smartReport.errors.phone
                            ? 'bg-rose-50/40 border-rose-300 focus:border-rose-500'
                            : 'bg-[#FAF7F2] border-[#E4DACB] focus:border-[#1C1611] focus:bg-white'
                        }`}
                      />
                    </div>
                    {showFieldErrors && smartReport.errors.phone && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {smartReport.errors.phone}
                      </p>
                    )}
                  </div>

                  {/* Street Address */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#5E544A] mb-1.5">
                      Delivery Address
                    </label>
                    <input
                      type="text"
                      required
                      value={addressLine1}
                      onChange={(e) => setAddressLine1(e.target.value)}
                      placeholder="House / Flat No., Building, Street & Landmark"
                      className={`w-full rounded-xl px-3.5 py-2.5 text-xs text-[#1C1611] border focus:outline-none transition-all ${
                        showFieldErrors && smartReport.errors.addressLine1
                          ? 'bg-rose-50/40 border-rose-300 focus:border-rose-500'
                          : 'bg-[#FAF7F2] border-[#E4DACB] focus:border-[#1C1611] focus:bg-white'
                      }`}
                    />
                    {showFieldErrors && smartReport.errors.addressLine1 && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {smartReport.errors.addressLine1}
                      </p>
                    )}
                  </div>

                  {/* 6-Digit PIN Auto-Detect */}
                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-medium text-[#5E544A]">
                        PIN Code
                      </label>
                      {pinLookupLoading && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#8C6D42]">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Detecting...
                        </span>
                      )}
                      {!pinLookupLoading && pinDetectedInfo && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#4A6B53] font-medium">
                          <CheckCircle2 className="w-3 h-3" />
                          {pinDetectedInfo.city}, {pinDetectedInfo.state}
                        </span>
                      )}
                    </div>

                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={pincode}
                      onChange={(e) =>
                        setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="6-digit PIN code (auto-fills city & state)"
                      className={`w-full rounded-xl px-3.5 py-2.5 text-xs text-[#1C1611] border focus:outline-none transition-all ${
                        (showFieldErrors && smartReport.errors.pincode) || pinLookupError
                          ? 'bg-rose-50/40 border-rose-300 focus:border-rose-500'
                          : 'bg-[#FAF7F2] border-[#E4DACB] focus:border-[#1C1611] focus:bg-white'
                      }`}
                    />
                    {pinLookupError && (
                      <p className="text-[11px] text-rose-600 mt-1">{pinLookupError}</p>
                    )}
                    {showFieldErrors && smartReport.errors.pincode && !pinLookupError && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {smartReport.errors.pincode}
                      </p>
                    )}
                  </div>

                  {/* State Dropdown */}
                  <ScrollSelect
                    label="State"
                    placeholder="Select State"
                    searchPlaceholder="Search Indian State..."
                    value={selectedState}
                    options={ALL_INDIAN_STATES}
                    error={showFieldErrors ? smartReport.errors.state : undefined}
                    onChange={handleStateChange}
                  />

                  {/* City Dropdown */}
                  <ScrollSelect
                    label="City"
                    placeholder={selectedState ? 'Select City' : 'Select State First'}
                    searchPlaceholder="Search city..."
                    value={city}
                    options={availableCities}
                    disabled={!selectedState}
                    error={showFieldErrors ? smartReport.errors.city : undefined}
                    onChange={(val) => setCity(val)}
                  />
                </div>
              </div>

              {/* PAYMENT CARD */}
              <div className="bg-[#FDFBF8] border border-[#EAE1D3] rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#EFE8DC]">
                  <h2 className="text-base font-serif text-[#1C1611]">
                    Payment
                  </h2>
                  <span className="text-[11px] text-[#6E6358]">
                    Secured by Razorpay
                  </span>
                </div>

                {/* Clean Pill Method Selector */}
                <div className="flex flex-wrap gap-2">
                  {methodOptions.map((opt) => {
                    const selected = preferredMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPreferredMethod(opt.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs transition-all cursor-pointer ${
                          selected
                            ? 'bg-[#1C1611] border-[#1C1611] text-[#FAF7F2] font-medium'
                            : 'bg-[#FAF7F2] border-[#E4DACB] text-[#5E544A] hover:border-[#8C6D42] hover:text-[#1C1611]'
                        }`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isBusy || !isStoreAcceptingOrders}
                  className="w-full h-12 px-6 rounded-xl bg-[#1C1611] hover:bg-[#7D613D] disabled:bg-[#1C1611]/40 disabled:cursor-not-allowed text-[#FAF7F2] text-xs uppercase tracking-[0.2em] font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isBusy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>
                        {processingStage === 'creating_order' && 'Preparing Order...'}
                        {processingStage === 'opening_gateway' && 'Opening Razorpay...'}
                        {processingStage === 'verifying_payment' && 'Confirming Payment...'}
                        {processingStage === 'success' && 'Order Confirmed!'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-[#DFCBB5]" />
                      <span>Pay ₹{totalPayableAmount}</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <p className="text-[11px] text-[#7D7165] text-center">
                  UPI (GPay, PhonePe, Paytm), Cards, NetBanking &amp; Wallets
                </p>
              </div>
            </div>

            {/* RIGHT COLUMN: Calm Minimal Order Summary */}
            <div className="lg:col-span-5">
              <div className="bg-[#FDFBF8] border border-[#EAE1D3] rounded-2xl p-5 sm:p-6 lg:sticky lg:top-20 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#EFE8DC]">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-[#8C6D42]" />
                    <h2 className="text-base font-serif text-[#1C1611]">
                      Order Summary
                    </h2>
                  </div>
                  <span className="text-xs text-[#8C6D42] font-medium">
                    {bottleCount} Bottle{bottleCount === 1 ? '' : 's'}
                  </span>
                </div>

                {items.length > 0 ? (
                  <div className="space-y-3">
                    {items.map((item) => {
                      const prod = products.find((p) => p.id === item.productId);
                      const itemSell =
                        Number(prod?.fullPrice) || Number(item.fullUnitPrice) || unitPrice;
                      const itemMrp =
                        Number(prod?.standardPrice) ||
                        Number(item.standardUnitPrice) ||
                        Math.max(mrpPrice, itemSell);

                      return (
                        <div
                          key={item.productId}
                          className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE1D3] flex items-center gap-3"
                        >
                          <div className="relative w-14 h-16 rounded-lg bg-[#F4ECE1] border border-[#EAE1D3] shrink-0 overflow-hidden">
                            <Image
                              src={item.image || '/products/cacao-citrine-1-v3.jpg'}
                              alt={item.name}
                              fill
                              className="object-cover"
                            />
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="font-serif text-sm text-[#1C1611] font-medium truncate">
                                {item.name}
                              </h3>
                              <button
                                type="button"
                                onClick={() => removeFromCart(item.productId)}
                                className="text-[#9A8F82] hover:text-rose-600 transition-colors p-0.5 cursor-pointer"
                                title="Remove item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className="text-[11px] text-[#8C6D42]">
                              {item.category} · {item.volume}
                            </p>

                            <div className="flex items-center justify-between mt-2">
                              <div className="inline-flex items-center border border-[#DDD3C3] rounded-lg bg-white overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() =>
                                    item.quantity > 1
                                      ? updateQuantity(item.productId, item.quantity - 1)
                                      : removeFromCart(item.productId)
                                  }
                                  className="w-6 h-6 flex items-center justify-center text-[#1C1611] hover:bg-[#FAF7F2] cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-7 text-center text-xs font-medium">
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
                                  className="w-6 h-6 flex items-center justify-center text-[#1C1611] hover:bg-[#FAF7F2] cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>

                              <div className="text-right">
                                <p className="font-medium text-xs text-[#1C1611]">
                                  ₹{itemSell * item.quantity}
                                </p>
                                {itemMrp > itemSell && (
                                  <p className="text-[10px] text-[#9A8F82] line-through">
                                    ₹{itemMrp * item.quantity}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EAE1D3] space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="relative w-14 h-16 rounded-lg bg-[#F4ECE1] border border-[#EAE1D3] shrink-0 overflow-hidden">
                        <Image
                          src={cacaoCitrine?.images[0] || '/products/cacao-citrine-1-v3.jpg'}
                          alt={cacaoCitrine?.name || 'Cacao Citrine'}
                          fill
                          className="object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-serif text-sm text-[#1C1611] font-medium truncate">
                          {cacaoCitrine?.name || 'Cacao Citrine'}
                        </h3>
                        <p className="text-[11px] text-[#8C6D42]">
                          50 ML Eau de Parfum
                        </p>
                        <span className="text-[10px] text-[#4A6B53] font-medium">
                          In Stock
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-medium text-sm text-[#1C1611]">₹{unitPrice}</p>
                        <p className="text-[10px] text-[#9A8F82] line-through">
                          ₹{mrpPrice}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleQuickAddCacaoCitrine}
                      className="w-full py-2 px-3 rounded-xl bg-white border border-[#DDD3C3] hover:border-[#1C1611] text-xs font-medium text-[#1C1611] transition-colors flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Bottle to Bag</span>
                    </button>
                  </div>
                )}

                {/* Totals */}
                <div className="space-y-2 pt-3 border-t border-[#EFE8DC] text-xs">
                  <div className="flex justify-between text-[#6E6358]">
                    <span>MRP</span>
                    <span className="line-through text-[#9A8F82]">₹{standardTotalValue}</span>
                  </div>
                  <div className="flex justify-between text-[#7D613D]">
                    <span>Launch Savings</span>
                    <span>- ₹{totalSavings}</span>
                  </div>
                  <div className="flex justify-between text-[#6E6358]">
                    <span>Insured Shipping</span>
                    <span className="text-[#4A6B53] font-medium">Free</span>
                  </div>

                  <div className="flex justify-between items-baseline pt-3 border-t border-[#EFE8DC]">
                    <span className="font-serif text-base text-[#1C1611] font-medium">
                      Total
                    </span>
                    <span className="font-serif font-semibold text-xl text-[#1C1611]">
                      ₹{totalPayableAmount}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-[#7D7165] text-center pt-1 border-t border-[#EFE8DC]">
                  20% Pure EDP · Pan-India Insured Delivery · Need help?{' '}
                  <span className="text-[#1C1611]">valcura08@gmail.com</span>
                </p>
              </div>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
