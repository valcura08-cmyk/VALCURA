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
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ChevronDown,
  Search,
  Check,
  ShieldCheck,
  Smartphone,
  CreditCard,
  Building2,
  MapPin,
  RotateCcw,
  Tag,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { Product } from '@/lib/db';
import {
  ALL_INDIAN_STATES,
  getCitiesForState,
} from '@/data/indiaLocations';
import { validateOrderSmartly, normalizeIndianMobile } from '@/lib/smartValidator';
import { PROMO_OFFERS, evaluatePromoCode, normalizePromoCode } from '@/lib/promos';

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

  // Promo & Offers State
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const { cartSubtotal, standardTotalValue } = useMemo(() => {
    if (items.length === 0) {
      return {
        cartSubtotal: unitPrice,
        standardTotalValue: mrpPrice,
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
      cartSubtotal: payable,
      standardTotalValue: std,
    };
  }, [items, products, unitPrice, mrpPrice]);

  const promoEvaluation = useMemo(
    () => evaluatePromoCode(appliedPromoCode, cartSubtotal),
    [appliedPromoCode, cartSubtotal]
  );

  const promoDiscount = promoEvaluation.valid ? promoEvaluation.discountAmount : 0;
  const totalPayableAmount = promoEvaluation.valid ? promoEvaluation.finalTotal : cartSubtotal;
  const totalSavings = Math.max(0, standardTotalValue - totalPayableAmount);

  const handleApplyPromo = (rawCode?: string) => {
    const candidate = normalizePromoCode(rawCode ?? promoInput);
    if (!candidate) {
      setPromoFeedback({ type: 'error', message: 'Please enter a valid promo code.' });
      return;
    }

    const result = evaluatePromoCode(candidate, cartSubtotal);
    if (!result.valid) {
      setPromoInput(candidate);
      setPromoFeedback({
        type: 'error',
        message: result.error || `Promo code "${candidate}" cannot be applied.`,
      });
      return;
    }

    setAppliedPromoCode(result.code);
    setPromoInput(result.code);
    setPendingOrder(null);
    setErrorMsg('');
    setPromoFeedback({
      type: 'success',
      message: `${result.code} applied · ₹${result.discountAmount} (${result.offer?.discountPercent}% off) saved on your order.`,
    });
  };

  const handleRemovePromo = () => {
    setAppliedPromoCode('');
    setPromoInput('');
    setPromoFeedback(null);
    setPendingOrder(null);
  };

  const handleUnlockPromoWithBottle = () => {
    if (!cacaoCitrine) return;
    const qtyToAdd = items.length === 0 ? 2 : 1;
    const addPrice = Number(cacaoCitrine.fullPrice) || unitPrice;
    const projectedSubtotal = (items.length === 0 ? 0 : cartSubtotal) + addPrice * qtyToAdd;

    addToCart(
      {
        productId: cacaoCitrine.id,
        name: cacaoCitrine.name,
        slug: cacaoCitrine.slug,
        image: cacaoCitrine.images[0] || '/products/cacao-citrine-1-v5.jpg',
        category: cacaoCitrine.category,
        volume: cacaoCitrine.volume,
        quantity: qtyToAdd,
        paymentPlan: 'standard_full',
        standardUnitPrice: cacaoCitrine.standardPrice || 599,
        fullUnitPrice: cacaoCitrine.fullPrice || 499,
      },
      'standard_full',
      { openDrawer: false }
    );

    const previewEval = evaluatePromoCode('NEWYEAR2K27', projectedSubtotal);
    if (previewEval.valid) {
      setAppliedPromoCode('NEWYEAR2K27');
      setPromoInput('NEWYEAR2K27');
      setPromoFeedback({
        type: 'success',
        message: `NEWYEAR2K27 applied · ₹${previewEval.discountAmount} (20% off) saved on your order.`,
      });
    } else {
      setPromoFeedback(null);
    }
    setPendingOrder(null);
  };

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
  const [rzpScriptLoaded, setRzpScriptLoaded] = useState(false);
  const [showFieldErrors, setShowFieldErrors] = useState(false);
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});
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
  const draftHydratedRef = useRef(false);

  const markTouched = (field: string) => {
    setTouchedFields((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const shouldShowError = (field: string) =>
    Boolean((showFieldErrors || touchedFields[field]) && smartReport.errors[field]);

  const handleClearDetails = () => {
    setFullName('');
    setEmail('');
    setPhone('');
    setAddressLine1('');
    setPincode('');
    setSelectedState('');
    setCity('');
    setPinDetectedInfo(null);
    setPinLookupError('');
    setTouchedFields({});
    setShowFieldErrors(false);
    setErrorMsg('');
    try {
      sessionStorage.removeItem('valcura_checkout_draft');
    } catch {}
  };

  useEffect(() => {
    if (draftHydratedRef.current) return;
    draftHydratedRef.current = true;
    try {
      const saved = sessionStorage.getItem('valcura_checkout_draft');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          if (parsed.fullName) setFullName((p) => p || parsed.fullName);
          if (parsed.email) setEmail((p) => p || parsed.email);
          if (parsed.phone) setPhone((p) => p || normalizeIndianMobile(parsed.phone));
          if (parsed.addressLine1) setAddressLine1((p) => p || parsed.addressLine1);
          if (parsed.selectedState) setSelectedState((p) => p || parsed.selectedState);
          if (parsed.city) setCity((p) => p || parsed.city);
          if (parsed.pincode) setPincode((p) => p || parsed.pincode);
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!draftHydratedRef.current) return;
    try {
      sessionStorage.setItem(
        'valcura_checkout_draft',
        JSON.stringify({
          fullName,
          email,
          phone,
          addressLine1,
          pincode,
          selectedState,
          city,
        })
      );
    } catch {}
  }, [fullName, email, phone, addressLine1, pincode, selectedState, city]);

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

  const ensureRazorpayLoaded = async (): Promise<boolean> => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      setRzpScriptLoaded(true);
      return true;
    }
    return new Promise((resolve) => {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
      );
      if (existing) {
        const timeout = window.setTimeout(() => resolve(Boolean(window.Razorpay)), 4000);
        existing.addEventListener('load', () => {
          window.clearTimeout(timeout);
          setRzpScriptLoaded(Boolean(window.Razorpay));
          resolve(Boolean(window.Razorpay));
        });
        existing.addEventListener('error', () => {
          window.clearTimeout(timeout);
          resolve(false);
        });
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => {
        setRzpScriptLoaded(Boolean(window.Razorpay));
        resolve(Boolean(window.Razorpay));
      };
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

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
      image: cacaoCitrine.images[0] || '/products/cacao-citrine-1-v5.jpg',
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
      const orderedKeys = ['fullName', 'email', 'phone', 'addressLine1', 'pincode', 'state', 'city'];
      const firstInvalidKey = orderedKeys.find((k) => Boolean(smartReport.errors[k]));
      const firstError =
        (firstInvalidKey && smartReport.errors[firstInvalidKey]) ||
        Object.values(smartReport.errors)[0] ||
        'Please complete all mandatory customer details accurately.';
      setErrorMsg(firstError);
      if (firstInvalidKey && typeof document !== 'undefined') {
        const el = document.querySelector<HTMLElement>(`[data-field="${firstInvalidKey}"]`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          const focusable = el.querySelector<HTMLElement>('input, button');
          focusable?.focus({ preventScroll: true });
        }
      }
      return;
    }

    const sdkReady = await ensureRazorpayLoaded();
    if (!sdkReady || !window.Razorpay) {
      setErrorMsg(
        'Could not connect to Razorpay secure gateway. Please check your internet connection and retry.'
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
    const activePromoCode = promoEvaluation.valid ? promoEvaluation.code : '';
    const fingerprint = JSON.stringify({
      customerPayload,
      orderItems,
      promoCode: activePromoCode,
    });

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
            ...(activePromoCode ? { promoCode: activePromoCode } : {}),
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
        description: activePromoCode
          ? `Order #${orderId} • ${bottleCount} × 50 ML EDP (${activePromoCode})`
          : `Order #${orderId} • ${bottleCount} × 50 ML Eau de Parfum`,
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
            try {
              sessionStorage.removeItem('valcura_checkout_draft');
            } catch {}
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

  const isBusy = processingStage !== 'idle';
  const phoneDigitsCount = normalizeIndianMobile(phone).length;
  const backHref = items[0]?.slug ? `/product/${items[0].slug}` : '/shop';
  const scarletPassage = products.find((p) => p.id === 'scarlet-passage');

  const quickSelectFragrance = (prod: Product) => {
    addToCart({
      productId: prod.id,
      name: prod.name,
      slug: prod.slug,
      image: prod.images[0] || '/products/cacao-citrine-1-v5.jpg',
      category: prod.category,
      volume: prod.volume,
      quantity: 1,
      paymentPlan: 'standard_full',
      standardUnitPrice: prod.standardPrice || 599,
      fullUnitPrice: prod.fullPrice || 499,
    });
  };

  return (
    <div className="bg-[#FAF7F2] text-[#1C1611] min-h-screen pb-14 sm:pb-16 animate-fade-in">
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        strategy="afterInteractive"
        onLoad={() => setRzpScriptLoaded(true)}
      />

      {/* Minimal Header Strip */}
      <div className="border-b border-[#EDE6DA] bg-[#FAF7F2]/90 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <Link
            href={backHref}
            className="text-xs text-[#6E6358] hover:text-[#1C1611] transition-colors"
          >
            ← Back to Shop
          </Link>

          <div className="flex items-center gap-1.5 text-[11px] text-[#6E6358]">
            <Lock className="w-3 h-3 text-[#4A6B53]" />
            <span>Secured by Razorpay</span>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        <div className="mb-6 sm:mb-7 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-serif font-medium tracking-wide text-[#1C1611]">
              Checkout
            </h1>
            <p className="text-xs text-[#6E6358] mt-1">
              Fast, encrypted checkout · Pan-India complimentary delivery.
            </p>
          </div>

          {/* Subtle 3-step flow indicator */}
          <div className="inline-flex items-center gap-2 text-[11px] bg-[#FDFBF8] border border-[#EAE1D3] rounded-full px-3.5 py-1.5 w-fit">
            <span className="inline-flex items-center gap-1 font-medium text-[#1C1611]">
              <span
                className={`w-4 h-4 rounded-full text-[10px] inline-flex items-center justify-center ${
                  smartReport.valid
                    ? 'bg-[#4A6B53] text-white'
                    : 'bg-[#1C1611] text-[#FAF7F2]'
                }`}
              >
                {smartReport.valid ? '✓' : '1'}
              </span>
              Details
            </span>
            <span className="text-[#C7BBA9]">→</span>
            <span
              className={`inline-flex items-center gap-1 ${
                promoEvaluation.valid ? 'font-medium text-[#3F6349]' : 'text-[#8C8073]'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full text-[10px] inline-flex items-center justify-center ${
                  promoEvaluation.valid
                    ? 'bg-[#4A6B53] text-white'
                    : 'bg-[#EFE8DC] text-[#7D7165]'
                }`}
              >
                {promoEvaluation.valid ? '✓' : '2'}
              </span>
              Offers
            </span>
            <span className="text-[#C7BBA9]">→</span>
            <span
              className={`inline-flex items-center gap-1 ${
                smartReport.valid ? 'font-medium text-[#1C1611]' : 'text-[#8C8073]'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full text-[10px] inline-flex items-center justify-center ${
                  smartReport.valid
                    ? 'bg-[#1C1611] text-[#FAF7F2]'
                    : 'bg-[#EFE8DC] text-[#7D7165]'
                }`}
              >
                3
              </span>
              Razorpay Pay
            </span>
          </div>
        </div>

        <form onSubmit={handleRazorpayCheckout} noValidate>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* LEFT COLUMN: Details Filling & Native Razorpay Checkout */}
            <div className="lg:col-span-7 space-y-5">
              {/* STEP 1: DELIVERY DETAILS CARD */}
              <div className="bg-[#FDFBF8] border border-[#EAE1D3] rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFE8DC]">
                  <div>
                    <h2 className="text-base font-serif text-[#1C1611]">
                      1. Delivery Details
                    </h2>
                    {user && (
                      <p className="text-[11px] text-[#7D7165] mt-0.5">
                        Signed in as {user.email}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[11px] px-2.5 py-1 rounded-full border font-medium ${
                        smartReport.valid
                          ? 'bg-emerald-50/80 border-emerald-200 text-[#3F6349]'
                          : 'bg-[#FAF7F2] border-[#E4DACB] text-[#7D7165]'
                      }`}
                    >
                      {smartReport.valid
                        ? 'All details ready ✓'
                        : `${smartReport.checks.filter((c) => c.passed).length}/4 Ready`}
                    </span>

                    {(fullName || email || phone || addressLine1 || pincode) && (
                      <button
                        type="button"
                        onClick={handleClearDetails}
                        className="inline-flex items-center gap-1 text-[11px] text-[#7D7165] hover:text-[#1C1611] px-2 py-1 rounded-lg hover:bg-[#FAF7F2] transition-colors cursor-pointer"
                        title="Clear saved fields to enter a new recipient"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Full Name */}
                  <div className="sm:col-span-2" data-field="fullName">
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="checkout-full-name"
                        className="block text-xs font-medium text-[#5E544A]"
                      >
                        Full Name
                      </label>
                      {fullName.trim().length >= 2 && !smartReport.errors.fullName && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#4A6B53]" />
                      )}
                    </div>
                    <input
                      id="checkout-full-name"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      onBlur={() => markTouched('fullName')}
                      aria-invalid={shouldShowError('fullName')}
                      placeholder="Recipient full name for delivery"
                      className={`w-full rounded-xl px-3.5 py-2.5 text-xs text-[#1C1611] border focus:outline-none focus:ring-2 focus:ring-[#8C6D42]/15 transition-all duration-200 ${
                        shouldShowError('fullName')
                          ? 'bg-rose-50/40 border-rose-300 focus:border-rose-500'
                          : 'bg-[#FAF7F2] border-[#E4DACB] focus:border-[#1C1611] focus:bg-white'
                      }`}
                    />
                    {shouldShowError('fullName') && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {smartReport.errors.fullName}
                      </p>
                    )}
                  </div>

                  {/* Email */}
                  <div data-field="email">
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="checkout-email"
                        className="block text-xs font-medium text-[#5E544A]"
                      >
                        Email Address
                      </label>
                      {email.trim() && !smartReport.errors.email && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#4A6B53]" />
                      )}
                    </div>
                    <input
                      id="checkout-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() => markTouched('email')}
                      aria-invalid={shouldShowError('email')}
                      placeholder="you@domain.com"
                      className={`w-full rounded-xl px-3.5 py-2.5 text-xs text-[#1C1611] border focus:outline-none focus:ring-2 focus:ring-[#8C6D42]/15 transition-all duration-200 ${
                        shouldShowError('email')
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
                    {shouldShowError('email') && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {smartReport.errors.email}
                      </p>
                    )}
                  </div>

                  {/* Indian +91 Mobile */}
                  <div data-field="phone">
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="checkout-phone"
                        className="block text-xs font-medium text-[#5E544A]"
                      >
                        Mobile Number
                      </label>
                      <span
                        className={`text-[11px] inline-flex items-center gap-1 ${
                          phoneDigitsCount === 10 && !smartReport.errors.phone
                            ? 'text-[#4A6B53] font-medium'
                            : 'text-[#8C8073]'
                        }`}
                      >
                        {phoneDigitsCount === 10 && !smartReport.errors.phone && (
                          <CheckCircle2 className="w-3 h-3" />
                        )}
                        {phoneDigitsCount}/10
                      </span>
                    </div>
                    <div className="flex">
                      <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-[#E4DACB] bg-[#F3ECE1] text-xs font-medium text-[#5E544A]">
                        +91
                      </span>
                      <input
                        id="checkout-phone"
                        name="phone"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        required
                        maxLength={10}
                        value={phone}
                        onChange={(e) =>
                          setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                        }
                        onBlur={() => markTouched('phone')}
                        aria-invalid={shouldShowError('phone')}
                        placeholder="10-digit mobile"
                        className={`w-full rounded-r-xl px-3.5 py-2.5 text-xs text-[#1C1611] border focus:outline-none focus:ring-2 focus:ring-[#8C6D42]/15 transition-all duration-200 ${
                          shouldShowError('phone')
                            ? 'bg-rose-50/40 border-rose-300 focus:border-rose-500'
                            : 'bg-[#FAF7F2] border-[#E4DACB] focus:border-[#1C1611] focus:bg-white'
                        }`}
                      />
                    </div>
                    {shouldShowError('phone') && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {smartReport.errors.phone}
                      </p>
                    )}
                  </div>

                  {/* Street Address */}
                  <div className="sm:col-span-2" data-field="addressLine1">
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="checkout-address"
                        className="block text-xs font-medium text-[#5E544A]"
                      >
                        Delivery Address
                      </label>
                      {addressLine1.trim().length >= 6 && !smartReport.errors.addressLine1 && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#4A6B53]" />
                      )}
                    </div>
                    <input
                      id="checkout-address"
                      name="addressLine1"
                      type="text"
                      autoComplete="street-address"
                      required
                      value={addressLine1}
                      onChange={(e) => setAddressLine1(e.target.value)}
                      onBlur={() => markTouched('addressLine1')}
                      aria-invalid={shouldShowError('addressLine1')}
                      placeholder="House / Flat No., Building, Street & Landmark"
                      className={`w-full rounded-xl px-3.5 py-2.5 text-xs text-[#1C1611] border focus:outline-none focus:ring-2 focus:ring-[#8C6D42]/15 transition-all duration-200 ${
                        shouldShowError('addressLine1')
                          ? 'bg-rose-50/40 border-rose-300 focus:border-rose-500'
                          : 'bg-[#FAF7F2] border-[#E4DACB] focus:border-[#1C1611] focus:bg-white'
                      }`}
                    />
                    {shouldShowError('addressLine1') && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {smartReport.errors.addressLine1}
                      </p>
                    )}
                  </div>

                  {/* 6-Digit PIN Auto-Detect */}
                  <div className="sm:col-span-2" data-field="pincode">
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="checkout-pincode"
                        className="block text-xs font-medium text-[#5E544A]"
                      >
                        PIN Code
                      </label>
                      {pinLookupLoading && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#8C6D42]">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Detecting region...
                        </span>
                      )}
                      {!pinLookupLoading && pinDetectedInfo && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#4A6B53] font-medium">
                          <CheckCircle2 className="w-3 h-3" />
                          {pinDetectedInfo.postOffice ? `${pinDetectedInfo.postOffice}, ` : ''}
                          {pinDetectedInfo.city}, {pinDetectedInfo.state}
                        </span>
                      )}
                    </div>

                    <input
                      id="checkout-pincode"
                      name="pincode"
                      type="text"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      required
                      maxLength={6}
                      value={pincode}
                      onChange={(e) =>
                        setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      onBlur={() => markTouched('pincode')}
                      aria-invalid={Boolean(shouldShowError('pincode') || pinLookupError)}
                      placeholder="6-digit PIN code (auto-fills city & state)"
                      className={`w-full rounded-xl px-3.5 py-2.5 text-xs text-[#1C1611] border focus:outline-none focus:ring-2 focus:ring-[#8C6D42]/15 transition-all duration-200 ${
                        shouldShowError('pincode') || pinLookupError
                          ? 'bg-rose-50/40 border-rose-300 focus:border-rose-500'
                          : 'bg-[#FAF7F2] border-[#E4DACB] focus:border-[#1C1611] focus:bg-white'
                      }`}
                    />
                    {pinLookupError && (
                      <p className="text-[11px] text-rose-600 mt-1">{pinLookupError}</p>
                    )}
                    {shouldShowError('pincode') && !pinLookupError && (
                      <p className="text-[11px] text-rose-600 mt-1">
                        {smartReport.errors.pincode}
                      </p>
                    )}
                  </div>

                  {/* State Dropdown */}
                  <div data-field="state">
                    <ScrollSelect
                      label="State"
                      placeholder="Select State"
                      searchPlaceholder="Search Indian State..."
                      value={selectedState}
                      options={ALL_INDIAN_STATES}
                      error={shouldShowError('state') ? smartReport.errors.state : undefined}
                      onChange={(val) => {
                        markTouched('state');
                        handleStateChange(val);
                      }}
                    />
                  </div>

                  {/* City Dropdown */}
                  <div data-field="city">
                    <ScrollSelect
                      label="City"
                      placeholder={selectedState ? 'Select City' : 'Select State First'}
                      searchPlaceholder="Search city..."
                      value={city}
                      options={availableCities}
                      disabled={!selectedState}
                      error={shouldShowError('city') ? smartReport.errors.city : undefined}
                      onChange={(val) => {
                        markTouched('city');
                        setCity(val);
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* STEP 2: PROMOS & OFFERS */}
              <div className="bg-[#FDFBF8] border border-[#EAE1D3] rounded-2xl p-5 sm:p-6 space-y-3.5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFE8DC]">
                  <div className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-[#8C6D42]" />
                    <h2 className="text-base font-serif text-[#1C1611]">
                      2. Promos &amp; Offers
                    </h2>
                  </div>

                  {promoEvaluation.valid ? (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#3F6349] bg-emerald-50/80 border border-emerald-200 px-2.5 py-0.5 rounded-full font-medium">
                      <CheckCircle2 className="w-3 h-3" />
                      Saved ₹{promoDiscount}
                    </span>
                  ) : (
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#FAF7F2] border border-[#E4DACB] text-[#8C6D42] font-medium">
                      New Year Sale
                    </span>
                  )}
                </div>

                {/* Coupon Code Input */}
                <div className="flex items-center gap-2">
                  <input
                    id="checkout-promo-code"
                    type="text"
                    value={promoInput}
                    onChange={(e) => {
                      setPromoInput(e.target.value.toUpperCase());
                      if (promoFeedback?.type === 'error') {
                        setPromoFeedback(null);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (promoEvaluation.valid) {
                          handleRemovePromo();
                        } else {
                          handleApplyPromo();
                        }
                      }
                    }}
                    disabled={promoEvaluation.valid}
                    placeholder="Enter promo code (e.g. NEWYEAR2K27)"
                    className={`flex-1 rounded-xl px-3.5 py-2.5 text-xs uppercase tracking-wider font-mono text-[#1C1611] border focus:outline-none focus:ring-2 focus:ring-[#8C6D42]/15 transition-all duration-200 ${
                      promoEvaluation.valid
                        ? 'bg-emerald-50/40 border-emerald-300 font-semibold text-[#2E5238]'
                        : 'bg-[#FAF7F2] border-[#E4DACB] focus:border-[#1C1611] focus:bg-white'
                    }`}
                  />

                  {promoEvaluation.valid ? (
                    <button
                      type="button"
                      onClick={handleRemovePromo}
                      className="px-4 py-2.5 rounded-xl border border-[#DDD3C3] bg-white hover:border-rose-300 hover:text-rose-700 text-xs font-medium text-[#5E544A] transition-colors cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleApplyPromo()}
                      className="px-5 py-2.5 rounded-xl bg-[#1C1611] hover:bg-[#7D613D] text-[#FAF7F2] text-xs font-medium tracking-wider uppercase transition-colors cursor-pointer shrink-0"
                    >
                      Apply
                    </button>
                  )}
                </div>

                {/* Live Promo Status Message */}
                {appliedPromoCode && !promoEvaluation.valid && promoEvaluation.error && (
                  <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 text-[11px] flex items-start gap-2">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                    <span>{promoEvaluation.error}</span>
                  </div>
                )}

                {(!appliedPromoCode || promoEvaluation.valid) && promoFeedback && (
                  <div
                    className={`p-2.5 rounded-xl text-[11px] flex items-start gap-2 border ${
                      promoFeedback.type === 'success'
                        ? 'bg-emerald-50/70 border-emerald-200 text-[#2E5238]'
                        : 'bg-rose-50/70 border-rose-200 text-rose-800'
                    }`}
                  >
                    {promoFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#4A6B53] shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <span>{promoFeedback.message}</span>
                  </div>
                )}

                {/* Available New Year Promo Voucher */}
                <div className="space-y-2 pt-1">
                  {PROMO_OFFERS.filter((offer) => offer.active).map((offer) => {
                    const isApplied = promoEvaluation.valid && promoEvaluation.code === offer.code;
                    const isEligible = cartSubtotal >= offer.minOrderAmount;
                    const remaining = Math.max(0, offer.minOrderAmount - cartSubtotal);

                    return (
                      <div
                        key={offer.code}
                        className={`p-3 rounded-xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                          isApplied
                            ? 'bg-emerald-50/50 border-emerald-200'
                            : 'bg-[#FAF7F2] border-dashed border-[#D3C3AB]'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-[11px] font-bold tracking-wider px-2 py-0.5 rounded bg-white border border-[#DFD2BE] text-[#1C1611]">
                              {offer.code}
                            </span>
                            <span className="text-[11px] font-medium text-[#8C6D42]">
                              {offer.discountPercent}% Off · Orders ₹{offer.minOrderAmount}+
                            </span>
                          </div>
                          <p className="text-[11px] text-[#5E544A]">
                            {isEligible
                              ? `${offer.description} — saves ₹${Math.round((cartSubtotal * offer.discountPercent) / 100)} today.`
                              : `Add ₹${remaining} more to unlock flat ${offer.discountPercent}% off (current subtotal ₹${cartSubtotal}).`}
                          </p>
                        </div>

                        {isApplied ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#3F6349] shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Applied
                          </span>
                        ) : isEligible ? (
                          <button
                            type="button"
                            onClick={() => handleApplyPromo(offer.code)}
                            className="px-3 py-1.5 rounded-lg bg-white border border-[#D8CBB7] hover:border-[#1C1611] text-[11px] font-medium text-[#1C1611] transition-colors cursor-pointer shrink-0 w-fit"
                          >
                            Apply Code
                          </button>
                        ) : (
                          cacaoCitrine &&
                          (cacaoCitrine.isAvailable || cacaoCitrine.isPreorder) && (
                            <button
                              type="button"
                              onClick={handleUnlockPromoWithBottle}
                              className="px-3 py-1.5 rounded-lg bg-white border border-[#D8CBB7] hover:border-[#8C6D42] text-[11px] font-medium text-[#8C6D42] hover:text-[#1C1611] transition-colors cursor-pointer shrink-0 w-fit"
                            >
                              + Add Bottle &amp; Apply
                            </button>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* STEP 3: NATIVE RAZORPAY SECURE PAYMENT */}
              <div className="bg-[#FDFBF8] border border-[#EAE1D3] rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm">
                <div className="flex items-center justify-between pb-3 border-b border-[#EFE8DC]">
                  <h2 className="text-base font-serif text-[#1C1611]">
                    3. Payment
                  </h2>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#3F6349] bg-emerald-50/80 border border-emerald-200 px-2.5 py-0.5 rounded-full font-medium">
                    <ShieldCheck className="w-3 h-3" />
                    256-bit Encrypted
                  </span>
                </div>

                {/* Live Delivery Preview Strip once Details are complete */}
                {smartReport.valid && (
                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] flex items-start gap-2.5 text-xs">
                    <MapPin className="w-4 h-4 text-[#4A6B53] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-medium text-[#1C1611] truncate">
                        Delivering to {fullName.trim()} · +91 {normalizeIndianMobile(phone)}
                      </p>
                      <p className="text-[11px] text-[#6E6358] truncate">
                        {addressLine1.trim()}, {city.trim()}, {selectedState.trim()} — {pincode.trim()}
                      </p>
                    </div>
                  </div>
                )}

                {/* Supported Payment Options via Razorpay Checkout Modal */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EAE1D3] flex items-center justify-center gap-1.5 text-[11px] text-[#4E453C] font-medium">
                    <Smartphone className="w-3.5 h-3.5 text-[#8C6D42] shrink-0" />
                    <span className="truncate">UPI / QR</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EAE1D3] flex items-center justify-center gap-1.5 text-[11px] text-[#4E453C] font-medium">
                    <CreditCard className="w-3.5 h-3.5 text-[#8C6D42] shrink-0" />
                    <span className="truncate">Cards</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#EAE1D3] flex items-center justify-center gap-1.5 text-[11px] text-[#4E453C] font-medium">
                    <Building2 className="w-3.5 h-3.5 text-[#8C6D42] shrink-0" />
                    <span className="truncate">NetBanking</span>
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 text-rose-800 text-xs flex items-start gap-2 animate-fade-in">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isBusy || !isStoreAcceptingOrders}
                  className="w-full h-12 px-6 rounded-xl bg-[#1C1611] hover:bg-[#7D613D] active:scale-[0.99] disabled:bg-[#1C1611]/40 disabled:cursor-not-allowed text-[#FAF7F2] text-xs uppercase tracking-[0.2em] font-medium transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer shadow-sm"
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
                      <span>Pay ₹{totalPayableAmount} via Razorpay</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <p className="text-[11px] text-[#7D7165] text-center leading-relaxed">
                  Opens official Razorpay checkout (GPay, PhonePe, Paytm, Visa/Mastercard, NetBanking &amp; Wallets) right on this page.
                </p>
              </div>
            </div>

            {/* RIGHT COLUMN: Calm Minimal Order Summary */}
            <div className="lg:col-span-5">
              <div className="bg-[#FDFBF8] border border-[#EAE1D3] rounded-2xl p-5 sm:p-6 lg:sticky lg:top-20 space-y-4 shadow-sm">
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
                              src={item.image || '/products/cacao-citrine-1-v5.jpg'}
                              alt={item.name}
                              fill
                              sizes="56px"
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
                                aria-label={`Remove ${item.name}`}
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
                                  aria-label={`Decrease quantity for ${item.name}`}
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
                                  aria-label={`Increase quantity for ${item.name}`}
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
                  <div className="space-y-2.5">
                    {cacaoCitrine && (
                      <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE1D3] flex items-center gap-3">
                        <div className="relative w-12 h-14 rounded-lg bg-[#F4ECE1] shrink-0 overflow-hidden">
                          <Image
                            src={cacaoCitrine.images[0] || '/products/cacao-citrine-1-v5.jpg'}
                            alt={cacaoCitrine.name}
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-serif text-sm text-[#1C1611] font-medium truncate">
                            {cacaoCitrine.name}
                          </h3>
                          <p className="text-[11px] text-[#8C6D42]">50 ML · ₹{cacaoCitrine.fullPrice || 499}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => quickSelectFragrance(cacaoCitrine)}
                          className="px-3 py-1.5 rounded-lg bg-white border border-[#DDD3C3] hover:border-[#1C1611] text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Select
                        </button>
                      </div>
                    )}
                    {scarletPassage && scarletPassage.isAvailable && (
                      <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#EAE1D3] flex items-center gap-3">
                        <div className="relative w-12 h-14 rounded-lg bg-[#F4ECE1] shrink-0 overflow-hidden">
                          <Image
                            src={scarletPassage.images[0] || '/products/scarlet-passage.jpg'}
                            alt={scarletPassage.name}
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-serif text-sm text-[#1C1611] font-medium truncate">
                            {scarletPassage.name}
                          </h3>
                          <p className="text-[11px] text-[#8C6D42]">50 ML · ₹{scarletPassage.fullPrice || 499}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => quickSelectFragrance(scarletPassage)}
                          className="px-3 py-1.5 rounded-lg bg-white border border-[#DDD3C3] hover:border-[#1C1611] text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          Select
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Calm Totals */}
                <div className="space-y-2 pt-3 border-t border-[#EFE8DC] text-xs">
                  <div className="flex justify-between text-[#6E6358]">
                    <span>Subtotal</span>
                    <span className="font-medium text-[#1C1611]">₹{cartSubtotal}</span>
                  </div>

                  {promoDiscount > 0 && promoEvaluation.valid && (
                    <div className="flex justify-between text-[#3F6349] font-medium">
                      <span>
                        Promo ({promoEvaluation.code} · {promoEvaluation.offer?.discountPercent}% Off)
                      </span>
                      <span>-₹{promoDiscount}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-[#6E6358]">
                    <span>Shipping</span>
                    <span className="text-[#4A6B53] font-medium">Free</span>
                  </div>

                  <div className="flex justify-between items-baseline pt-2 border-t border-[#EFE8DC]">
                    <span className="font-serif text-base text-[#1C1611] font-medium">
                      Total
                    </span>
                    <div className="flex items-baseline gap-2">
                      {totalSavings > 0 && (
                        <span className="text-xs text-[#9A8F82] line-through">
                          ₹{standardTotalValue}
                        </span>
                      )}
                      <span className="font-serif font-semibold text-xl text-[#1C1611]">
                        ₹{totalPayableAmount}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
