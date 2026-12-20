'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  ArrowRight,
  MapPin,
  ChevronDown,
  Search,
  Check,
  Cpu,
  Gift,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { Product } from '@/lib/db';
import { CATALOG_ADDONS, getAddonById, isAddonProductId } from '@/lib/addons';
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
      <label className="block text-[10px] font-mono uppercase tracking-wider text-[#554D45] font-semibold mb-1.5">
        {label} <span className="text-rose-600">*</span>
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
            ? 'bg-neutral-100 border-[#E8DFD3] text-[#888075] cursor-not-allowed'
            : error
            ? 'bg-rose-50/40 border-rose-400 text-[#110D09]'
            : open
            ? 'bg-white border-[#110D09] ring-1 ring-[#110D09] text-[#110D09]'
            : 'bg-[#FAF8F5] border-[#D5CDC2] hover:border-[#8C6D42] text-[#110D09]'
        }`}
      >
        <span className={value ? 'font-medium text-[#110D09] truncate' : 'text-[#888075] truncate'}>
          {value || placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#8C6D42] shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-40 bg-white border border-[#D5CDC2] rounded-xl shadow-2xl overflow-hidden animate-fade-in">
          {/* Search Bar inside Scroll Dropdown */}
          <div className="p-2 border-b border-[#E8DFD3] bg-[#FAF8F5] flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-[#8C6D42] shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              autoFocus
              className="w-full bg-transparent text-xs text-[#110D09] placeholder:text-[#888075] focus:outline-none"
            />
          </div>

          {/* Scrollable List */}
          <div className="max-h-56 overflow-y-auto divide-y divide-[#FAF6EE]">
            {filteredOptions.length === 0 ? (
              <div className="px-3.5 py-4 text-xs font-mono text-[#888075] text-center">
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
                        ? 'bg-[#110D09] text-[#FAF7F2] font-bold'
                        : 'text-[#110D09] hover:bg-[#FAF6EE]'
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

      {error && (
        <p className="text-[11px] text-rose-600 font-mono mt-1">{error}</p>
      )}
    </div>
  );
}

export default function CheckoutClient({ products }: Props) {
  const router = useRouter();
  const {
    items,
    giftNote,
    setGiftNote,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    bottleQuantity,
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
    const nonAddonItems = items.filter((i) => !i.isAddon && !isAddonProductId(i.productId));
    return nonAddonItems
      .map((item) => products.find((p) => p.id === item.productId))
      .filter((p): p is Product => Boolean(p));
  }, [items, products, cacaoCitrine]);

  const isStoreAcceptingOrders = useMemo(() => {
    if (activeProductsForCart.length === 0) return false;
    return activeProductsForCart.every((p) => p.isPreorder || (p.isAvailable && p.inventory > 0));
  }, [activeProductsForCart]);

  const unitPrice = cacaoCitrine?.fullPrice || 499;
  const mrpPrice = cacaoCitrine?.standardPrice || 599;
  const bottleCount = items.length === 0 ? 1 : bottleQuantity;
  const hasAddonOnlyCart = items.length > 0 && bottleQuantity === 0;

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
      const addon = getAddonById(item.productId);
      const prod = addon ? undefined : products.find((p) => p.id === item.productId);
      const itemSell = addon
        ? addon.fullPrice
        : Number(prod?.fullPrice) || Number(item.fullUnitPrice) || unitPrice;
      const itemStd = addon
        ? addon.standardPrice
        : Number(prod?.standardPrice) || Number(item.standardUnitPrice) || Math.max(mrpPrice, itemSell);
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

    if (hasAddonOnlyCart) {
      setErrorMsg('Please include at least one 50 ML fragrance bottle with your add-ons.');
      return;
    }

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
    const cleanGiftNote = giftNote.trim();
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
    const fingerprint = JSON.stringify({ customerPayload, orderItems, giftNote: cleanGiftNote });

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
            giftNote: cleanGiftNote,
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
  const phoneDigitsCount = normalizeIndianMobile(phone).length;

  return (
    <div className="bg-[#FAF7F2] text-[#110D09] min-h-screen pb-16">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
        onLoad={() => setRzpScriptLoaded(true)}
      />

      {/* Clean Editorial Security Header */}
      <div className="border-b border-[#E8DFD3] bg-white/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/shop"
            className="text-xs tracking-luxury uppercase text-[#110D09] hover:text-[#8C6D42] font-semibold transition-colors"
          >
            ← Back to Fragrances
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

      {/* Main Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 sm:pt-9">
        {/* Luxury Title Block */}
        <div className="text-center max-w-2xl mx-auto mb-7 sm:mb-9 space-y-2">
          <span className="text-[10px] tracking-[0.28em] uppercase text-[#8C6D42] font-mono font-bold block">
            VALCURA • Authenticated Checkout
          </span>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold uppercase tracking-wide text-[#110D09]">
            Delivery &amp; Razorpay Payment
          </h1>
          <p className="text-xs sm:text-sm text-[#554D45] font-light">
            Enter your PIN code for automatic city &amp; state detection, verified in real time before secure Razorpay checkout.
          </p>
        </div>

        <form onSubmit={handleRazorpayCheckout} noValidate>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* LEFT COLUMN: Mandatory Customer Details + Smart AI Guard + Razorpay */}
            <div className="lg:col-span-7 space-y-5">
              {/* STEP 1: Mandatory Delivery Details */}
              <div className="bg-white border border-[#E8DFD3] rounded-2xl p-5 sm:p-7 shadow-sm space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-[#E8DFD3]">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#110D09] text-[#FAF7F2] text-xs font-mono font-bold flex items-center justify-center">
                      1
                    </span>
                    <div>
                      <h2 className="text-sm sm:text-base font-serif font-bold uppercase tracking-wide text-[#110D09]">
                        Customer &amp; Delivery Details
                      </h2>
                      <p className="text-[11px] text-[#554D45] font-light">
                        All fields marked <span className="text-rose-600 font-bold">*</span> are mandatory
                      </p>
                    </div>
                  </div>
                  <MapPin className="w-4 h-4 text-[#8C6D42]" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Full Name */}
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#554D45] font-semibold mb-1.5">
                      Full Name <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your full name"
                      className={`w-full rounded-xl px-3.5 py-2.5 text-xs text-[#110D09] border focus:outline-none transition-colors ${
                        showFieldErrors && smartReport.errors.fullName
                          ? 'bg-rose-50/40 border-rose-400 focus:border-rose-600'
                          : 'bg-[#FAF8F5] border-[#D5CDC2] focus:border-[#110D09] focus:bg-white'
                      }`}
                    />
                    {showFieldErrors && smartReport.errors.fullName && (
                      <p className="text-[11px] text-rose-600 font-mono mt-1">
                        {smartReport.errors.fullName}
                      </p>
                    )}
                  </div>

                  {/* Email Address */}
                  <div>
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#554D45] font-semibold mb-1.5">
                      Email Address <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className={`w-full rounded-xl px-3.5 py-2.5 text-xs text-[#110D09] border focus:outline-none transition-colors ${
                        showFieldErrors && smartReport.errors.email
                          ? 'bg-rose-50/40 border-rose-400 focus:border-rose-600'
                          : 'bg-[#FAF8F5] border-[#D5CDC2] focus:border-[#110D09] focus:bg-white'
                      }`}
                    />
                    {smartReport.emailSuggestion && (
                      <button
                        type="button"
                        onClick={() => setEmail(smartReport.emailSuggestion!)}
                        className="mt-1 text-[11px] font-mono text-[#8C6D42] hover:text-[#110D09] underline"
                      >
                        Did you mean {smartReport.emailSuggestion}? Tap to fix
                      </button>
                    )}
                    {showFieldErrors && smartReport.errors.email && (
                      <p className="text-[11px] text-rose-600 font-mono mt-1">
                        {smartReport.errors.email}
                      </p>
                    )}
                  </div>

                  {/* Indian +91 10-Digit Mobile Number */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-[10px] font-mono uppercase tracking-wider text-[#554D45] font-semibold">
                        Mobile Number (+91) <span className="text-rose-600">*</span>
                      </label>
                      <span
                        className={`text-[10px] font-mono font-bold ${
                          phoneDigitsCount === 10 ? 'text-emerald-700' : 'text-[#888075]'
                        }`}
                      >
                        {phoneDigitsCount}/10 digits
                      </span>
                    </div>
                    <div className="flex">
                      <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-[#D5CDC2] bg-[#F4ECE1] text-xs font-mono font-bold text-[#110D09]">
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
                        placeholder="10-digit Indian mobile"
                        className={`w-full rounded-r-xl px-3.5 py-2.5 text-xs font-mono text-[#110D09] border focus:outline-none transition-colors ${
                          showFieldErrors && smartReport.errors.phone
                            ? 'bg-rose-50/40 border-rose-400 focus:border-rose-600'
                            : 'bg-[#FAF8F5] border-[#D5CDC2] focus:border-[#110D09] focus:bg-white'
                        }`}
                      />
                    </div>
                    {showFieldErrors && smartReport.errors.phone && (
                      <p className="text-[11px] text-rose-600 font-mono mt-1">
                        {smartReport.errors.phone}
                      </p>
                    )}
                  </div>

                  {/* Mandatory Address Line */}
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-[#554D45] font-semibold mb-1.5">
                      Delivery Address Line <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={addressLine1}
                      onChange={(e) => setAddressLine1(e.target.value)}
                      placeholder="House / Flat No., Building, Street, Locality & Landmark"
                      className={`w-full rounded-xl px-3.5 py-2.5 text-xs text-[#110D09] border focus:outline-none transition-colors ${
                        showFieldErrors && smartReport.errors.addressLine1
                          ? 'bg-rose-50/40 border-rose-400 focus:border-rose-600'
                          : 'bg-[#FAF8F5] border-[#D5CDC2] focus:border-[#110D09] focus:bg-white'
                      }`}
                    />
                    {showFieldErrors && smartReport.errors.addressLine1 && (
                      <p className="text-[11px] text-rose-600 font-mono mt-1">
                        {smartReport.errors.addressLine1}
                      </p>
                    )}
                  </div>

                  {/* 6-Digit PIN Code (Auto-detects State & City) */}
                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-[10px] font-mono uppercase tracking-wider text-[#554D45] font-semibold">
                        PIN Code (6 Digits — Auto-Detects City &amp; State){' '}
                        <span className="text-rose-600">*</span>
                      </label>
                      {pinLookupLoading && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#8C6D42] font-semibold">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Detecting location...
                        </span>
                      )}
                      {!pinLookupLoading && pinDetectedInfo && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-700 font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          Detected: {pinDetectedInfo.city}, {pinDetectedInfo.state}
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
                      placeholder="Enter 6-digit PIN code (e.g. 301001, 110001, 400001)"
                      className={`w-full rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#110D09] border focus:outline-none transition-colors ${
                        (showFieldErrors && smartReport.errors.pincode) || pinLookupError
                          ? 'bg-rose-50/40 border-rose-400 focus:border-rose-600'
                          : 'bg-[#FAF8F5] border-[#D5CDC2] focus:border-[#110D09] focus:bg-white'
                      }`}
                    />
                    {pinLookupError && (
                      <p className="text-[11px] text-rose-600 font-mono mt-1">{pinLookupError}</p>
                    )}
                    {showFieldErrors && smartReport.errors.pincode && !pinLookupError && (
                      <p className="text-[11px] text-rose-600 font-mono mt-1">
                        {smartReport.errors.pincode}
                      </p>
                    )}
                  </div>

                  {/* State Scrollable Dropdown */}
                  <ScrollSelect
                    label="State / Union Territory"
                    placeholder="Select State (Scrollable)"
                    searchPlaceholder="Search Indian State..."
                    value={selectedState}
                    options={ALL_INDIAN_STATES}
                    error={showFieldErrors ? smartReport.errors.state : undefined}
                    onChange={handleStateChange}
                  />

                  {/* City Scrollable Dropdown (Filtered by Selected State) */}
                  <ScrollSelect
                    label="City / Town"
                    placeholder={
                      selectedState
                        ? `Select City in ${selectedState}`
                        : 'Select State First'
                    }
                    searchPlaceholder="Search city..."
                    value={city}
                    options={availableCities}
                    disabled={!selectedState}
                    error={showFieldErrors ? smartReport.errors.city : undefined}
                    onChange={(val) => setCity(val)}
                  />
                </div>

                {/* VALCURA Smart AI Verification Bar */}
                <div className="bg-[#FAF6EE] border border-[#E8DFD3] rounded-xl p-3.5 sm:p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-[#8C6D42]" />
                      <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#110D09]">
                        VALCURA Smart Guard Verification
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                        smartReport.valid
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-white text-[#8C6D42] border-[#D5CDC2]'
                      }`}
                    >
                      {smartReport.score}% Verified
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {smartReport.checks.map((chk) => (
                      <div
                        key={chk.id}
                        className={`flex items-center gap-2 text-[11px] px-2.5 py-1.5 rounded-lg border ${
                          chk.passed
                            ? 'bg-white border-emerald-200 text-emerald-950'
                            : 'bg-white/70 border-[#E8DFD3] text-[#554D45]'
                        }`}
                      >
                        {chk.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <span className="w-3.5 h-3.5 rounded-full border border-[#D5CDC2] shrink-0" />
                        )}
                        <span className="truncate font-medium">{chk.label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* STEP 2: Powered by Razorpay */}
              <div className="bg-white border border-[#E8DFD3] rounded-2xl p-5 sm:p-7 shadow-sm space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E8DFD3]">
                  <div className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#110D09] text-[#FAF7F2] text-xs font-mono font-bold flex items-center justify-center">
                      2
                    </span>
                    <div>
                      <h2 className="text-sm sm:text-base font-serif font-bold uppercase tracking-wide text-[#110D09]">
                        Razorpay Secure Payment
                      </h2>
                      <p className="text-[11px] text-[#554D45] font-light">
                        Instant UPI, Cards, NetBanking &amp; Wallets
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
                            ? 'border-[#110D09] bg-[#FAF6EE] shadow-sm ring-1 ring-[#110D09]'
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

                {errorMsg && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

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
                          {processingStage === 'creating_order' && 'Verifying & Locking Order...'}
                          {processingStage === 'opening_gateway' && 'Connecting to Razorpay...'}
                          {processingStage === 'verifying_payment' && 'Confirming Bank Capture...'}
                          {processingStage === 'success' && 'Payment Verified! Redirecting...'}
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

            {/* RIGHT COLUMN: Sticky Luxury Order Summary */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-white border border-[#E8DFD3] rounded-2xl p-5 sm:p-6 shadow-sm sticky top-20 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#E8DFD3]">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-[#8C6D42]" />
                    <h2 className="text-sm font-serif font-bold uppercase tracking-wide text-[#110D09]">
                      Order Summary
                    </h2>
                  </div>
                  <span className="text-[11px] font-semibold text-[#8C6D42]">
                    {bottleCount} Bottle{bottleCount === 1 ? '' : 's'}
                    {items.some((i) => i.isAddon || isAddonProductId(i.productId)) &&
                      ` + ${items
                        .filter((i) => i.isAddon || isAddonProductId(i.productId))
                        .reduce((acc, i) => acc + i.quantity, 0)} Add-On`}
                  </span>
                </div>

                {items.length > 0 ? (
                  <div className="space-y-3">
                    {items.map((item) => {
                      const addon = getAddonById(item.productId);
                      const prod = addon ? undefined : products.find((p) => p.id === item.productId);
                      const itemSell = addon
                        ? addon.fullPrice
                        : Number(prod?.fullPrice) || Number(item.fullUnitPrice) || unitPrice;
                      const itemMrp = addon
                        ? addon.standardPrice
                        : Number(prod?.standardPrice) || Number(item.standardUnitPrice) || Math.max(mrpPrice, itemSell);
                      const maxItemQty = addon ? addon.maxQuantity : 10;

                      return (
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
                                className="text-[#110D09]/40 hover:text-red-600 transition-colors p-0.5 cursor-pointer"
                                title="Remove item"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <p className="text-[10px] text-[#8C6D42] font-medium">
                              {addon ? 'Atelier Add-On' : item.category} • {item.volume}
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
                                  className="w-6 h-6 flex items-center justify-center text-[#110D09] hover:bg-[#FAF6EE] cursor-pointer"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="w-7 text-center text-xs font-bold">
                                  {item.quantity}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateQuantity(
                                      item.productId,
                                      Math.min(maxItemQty, item.quantity + 1)
                                    )
                                  }
                                  className="w-6 h-6 flex items-center justify-center text-[#110D09] hover:bg-[#FAF6EE] cursor-pointer"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>

                              <div className="text-right">
                                <p className="font-bold text-xs text-[#110D09]">
                                  ₹{itemSell * item.quantity}
                                </p>
                                {itemMrp > itemSell && (
                                  <p className="text-[9px] text-[#110D09]/40 line-through">
                                    ₹{itemMrp * item.quantity}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {hasAddonOnlyCart && cacaoCitrine && (
                      <button
                        type="button"
                        onClick={handleQuickAddCacaoCitrine}
                        className="w-full py-2.5 px-3 rounded-xl bg-amber-50 border border-amber-300 hover:bg-amber-100 text-xs font-semibold text-amber-950 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add {cacaoCitrine.name} 50 ML Bottle (₹{unitPrice})</span>
                      </button>
                    )}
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
                        <p className="text-[10px] text-[#8C6D42] font-medium">
                          Unisex • 50 ML Eau de Parfum (20% Oil)
                        </p>
                        <span className="inline-block px-2 py-0.5 mt-1 rounded bg-emerald-50 border border-emerald-200 text-[9px] font-bold text-emerald-800">
                          In Stock • ₹{unitPrice}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-bold text-sm text-[#110D09]">₹{unitPrice}</p>
                        <p className="text-[9px] text-[#110D09]/40 line-through">
                          ₹{mrpPrice}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleQuickAddCacaoCitrine}
                      className="w-full py-2 px-3 rounded-lg bg-white border border-[#8C6D42] hover:bg-[#8C6D42] hover:text-white text-[11px] font-serif font-bold text-[#8C6D42] transition-colors flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add 1 Bottle to Bag</span>
                    </button>
                  </div>
                )}

                {/* Quick Add-Ons & Complimentary Gift Note */}
                <div className="pt-3 border-t border-[#E8DFD3] space-y-2.5">
                  <span className="text-[10px] uppercase tracking-wider text-[#8C6D42] font-bold block">
                    Atelier Add-Ons &amp; Gifting
                  </span>

                  <div className="space-y-1.5">
                    {CATALOG_ADDONS.map((addon) => {
                      const inBag = items.some((i) => i.productId === addon.id);
                      return (
                        <button
                          key={addon.id}
                          type="button"
                          onClick={() => {
                            if (inBag) {
                              removeFromCart(addon.id);
                            } else {
                              if (items.length === 0 && cacaoCitrine) {
                                handleQuickAddCacaoCitrine();
                              }
                              addToCart(
                                {
                                  productId: addon.id,
                                  name: addon.name,
                                  slug: 'cacao-citrine',
                                  image: addon.image,
                                  category: addon.category,
                                  volume: addon.volume,
                                  quantity: 1,
                                  isAddon: true,
                                  paymentPlan: 'standard_full',
                                  standardUnitPrice: addon.standardPrice,
                                  fullUnitPrice: addon.fullPrice,
                                },
                                'standard_full',
                                { openDrawer: false }
                              );
                            }
                          }}
                          className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                            inBag
                              ? 'bg-[#FAF6EE] border-[#110D09]'
                              : 'bg-[#FAF8F5] border-[#E8DFD3] hover:border-[#8C6D42]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                inBag
                                  ? 'bg-[#110D09] border-[#110D09] text-white'
                                  : 'bg-white border-[#C9BCAB]'
                              }`}
                            >
                              {inBag && <Check className="w-2.5 h-2.5" />}
                            </div>
                            <span className="text-xs font-medium text-[#110D09] truncate">
                              {addon.name}
                            </span>
                          </div>
                          <span className="text-xs font-bold text-[#110D09] shrink-0">
                            {inBag ? 'Added' : `+₹${addon.fullPrice}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#FAF8F5] border border-[#E8DFD3] space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1.5 font-medium text-[#110D09]">
                        <Gift className="w-3.5 h-3.5 text-[#8C6D42]" />
                        <span>Gift Card Message</span>
                      </span>
                      <span className="text-[10px] font-semibold text-emerald-700">Free</span>
                    </div>
                    <input
                      type="text"
                      maxLength={140}
                      value={giftNote}
                      onChange={(e) => setGiftNote(e.target.value)}
                      placeholder="Optional note for your sealed atelier card..."
                      className="w-full bg-white border border-[#D5CDC2] focus:border-[#110D09] rounded-lg px-2.5 py-1.5 text-xs text-[#110D09] placeholder:text-[#8C8277] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Totals */}
                <div className="space-y-2 pt-3 border-t border-[#E8DFD3] text-xs font-mono">
                  <div className="flex justify-between text-[#554D45]">
                    <span>MRP Value:</span>
                    <span className="line-through">₹{standardTotalValue}</span>
                  </div>
                  <div className="flex justify-between text-[#8C6D42] font-bold">
                    <span>Launch Offer Discount:</span>
                    <span>- ₹{totalSavings}</span>
                  </div>
                  <div className="flex justify-between text-[#554D45]">
                    <span>Pan-India Insured Courier:</span>
                    <span className="text-emerald-700 font-bold uppercase text-[10px]">
                      FREE (₹0)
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
                    <p className="text-[9px] text-[#554D45] font-mono">Capture Verified</p>
                  </div>
                  <div className="p-2.5 bg-[#FAF8F5] border border-[#E8DFD3] rounded-xl text-center space-y-0.5">
                    <Truck className="w-4 h-4 text-[#8C6D42] mx-auto" />
                    <p className="text-[10px] font-bold text-[#110D09]">Insured Dispatch</p>
                    <p className="text-[9px] text-[#554D45] font-mono">Pan-India Free</p>
                  </div>
                  <div className="p-2.5 bg-[#FAF8F5] border border-[#E8DFD3] rounded-xl text-center space-y-0.5">
                    <Sparkles className="w-4 h-4 text-[#8C6D42] mx-auto" />
                    <p className="text-[10px] font-bold text-[#110D09]">100% Authentic</p>
                    <p className="text-[9px] text-[#554D45] font-mono">50 ML Eau de Parfum</p>
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-[#FAF6EE] border border-[#E8DFD3] text-center font-mono text-[10px] text-[#554D45]">
                  Concierge Email: <strong className="text-[#110D09]">valcura08@gmail.com</strong>
                </div>
              </div>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
