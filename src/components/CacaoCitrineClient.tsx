'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  ArrowRight,
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  Check,
  ShoppingBag,
  Lock,
  Truck,
  Bell,
  Loader2,
  CheckCircle2,
  Droplets,
  Clock,
  Wind,
  Sun,
  Gift,
  Minus,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useCart, AddToCartInput } from '@/context/CartContext';
import { Product } from '@/lib/db';
import { CATALOG_ADDONS } from '@/lib/addons';

interface Props {
  product: Product;
}

export default function CacaoCitrineClient({ product }: Props) {
  const router = useRouter();
  const { addToCart, setDirectCheckoutSelection, setGiftNote, setIsCartOpen, giftNote } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [includeGiftCard, setIncludeGiftCard] = useState(false);
  const [localGiftMessage, setLocalGiftMessage] = useState(giftNote || '');
  const [isAdded, setIsAdded] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<'notes' | 'experience' | 'details' | 'all'>('notes');

  // Restock notification state (shown if out of stock)
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifyPhone, setNotifyPhone] = useState('');
  const [notifyLoading, setNotifyLoading] = useState(false);
  const [notifyResult, setNotifyResult] = useState<{ ok: boolean; msg: string } | null>(null);

  // Instagram mood state
  const [activeMoodIndex, setActiveMoodIndex] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [shareFeedback, setShareFeedback] = useState(false);

  const images = [
    {
      src: '/products/cacao-citrine-1-v3.jpg',
      caption: 'Golden Hour Marble & Velvet Rose',
      alt: 'VALCURA Cacao Citrine - Golden Hour Marble Still Life',
    },
    {
      src: '/products/cacao-citrine-2-v3.jpg',
      caption: 'Gilded Mirror & Champagne Silk',
      alt: 'VALCURA Cacao Citrine - Gilded Mirror and Silk Display',
    },
    {
      src: '/products/cacao-citrine-3-v3.jpg',
      caption: 'Cocoa Dust & Roasted Nibs Flatlay',
      alt: 'VALCURA Cacao Citrine - Tactile Cocoa and Coffee Flatlay',
    },
    {
      src: '/products/cacao-citrine-4-v3.jpg',
      caption: 'Travertine Plinth & Liquid Silk',
      alt: 'VALCURA Cacao Citrine - Travertine Plinth and Silk Perspective',
    },
  ];

  const moodSlides = [
    {
      slug: 'coffee-date',
      title: 'The Coffee Date',
      image: '/moods/coffee-date.jpg',
      tag: 'Morning Ritual • 10:00 AM',
      handle: 'valcura__',
      desc: 'An unhurried café table, warm espresso aroma, and effortless conversation wrapped in sunlit citrus.',
    },
    {
      slug: 'after-hours',
      title: 'After Hours',
      image: '/moods/after-hours.jpg',
      tag: 'Twilight & Evening • 8:00 PM',
      handle: 'valcura__',
      desc: 'Low-lit dining, chocolate dessert, and magnetic roasted cacao deepening on warm evening skin.',
    },
    {
      slug: 'little-indulgence',
      title: 'A Little Indulgence',
      image: '/moods/little-indulgence.jpg',
      tag: 'Afternoon Leisure • 3:30 PM',
      handle: 'valcura__',
      desc: 'Chocolate pastries and cocoa-dusted treats. A tactile reminder to savor the finer moments.',
    },
    {
      slug: 'slow-moments',
      title: 'Slow Moments',
      image: '/moods/slow-moments.jpg',
      tag: 'Quiet Solitude • 7:00 AM',
      handle: 'valcura__',
      desc: 'Linen sheets, morning sunlight pouring across hardwood, and soft skin carrying the intimate dry-down of cashmere musk.',
    },
    {
      slug: 'light-up',
      title: 'Light Up',
      image: '/moods/light-up.jpg',
      tag: 'Night Atmosphere • 11:30 PM',
      handle: 'valcura__',
      desc: 'Match strikes, amber glow, and deep woods intertwining with creamy vanilla to ignite the night.',
    },
  ];

  const standardPrice = Number(product.standardPrice) || 599;
  const fullPrice = Number(product.fullPrice) || 499;
  const canOrder = product.isPreorder || (product.isAvailable && product.inventory > 0);
  const maxOrderQty = product.isAvailable && product.inventory > 0 ? Math.min(10, product.inventory) : 10;

  const selectedAddons = CATALOG_ADDONS.filter((addon) => selectedAddonIds.includes(addon.id));
  const bottlesSubtotal = fullPrice * quantity;
  const bottlesMrpSubtotal = standardPrice * quantity;
  const addonsSubtotal = selectedAddons.reduce((sum, a) => sum + a.fullPrice, 0);
  const addonsMrpSubtotal = selectedAddons.reduce((sum, a) => sum + a.standardPrice, 0);

  const grandTotal = bottlesSubtotal + addonsSubtotal;
  const grandMrp = bottlesMrpSubtotal + addonsMrpSubtotal;
  const totalSavings = Math.max(0, grandMrp - grandTotal);
  const unitSavings = Math.max(0, standardPrice - fullPrice);

  const toggleAddon = (addonId: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId) ? prev.filter((id) => id !== addonId) : [...prev, addonId]
    );
  };

  const handlePrevImage = () => {
    setActiveImageIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleNextImage = () => {
    setActiveImageIndex((prev) => (prev + 1) % images.length);
  };

  const handlePrevMood = () => {
    setActiveMoodIndex((prev) => (prev - 1 + moodSlides.length) % moodSlides.length);
  };

  const handleNextMood = () => {
    setActiveMoodIndex((prev) => (prev + 1) % moodSlides.length);
  };

  const handleShare = () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator.share({
        title: `VALCURA • ${moodSlides[activeMoodIndex].title}`,
        url: window.location.href,
      }).catch(() => {});
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setShareFeedback(true);
      setTimeout(() => setShareFeedback(false), 2000);
    }
  };

  const buildSelectionPayload = (): AddToCartInput[] => {
    const mainItem: AddToCartInput = {
      productId: product.id,
      name: product.name,
      slug: product.slug,
      image: images[0].src,
      category: product.category,
      volume: product.volume,
      quantity,
      isAddon: false,
      paymentPlan: 'standard_full',
      standardUnitPrice: standardPrice,
      fullUnitPrice: fullPrice,
    };

    const addonItems: AddToCartInput[] = selectedAddons.map((addon) => ({
      productId: addon.id,
      name: addon.name,
      slug: product.slug,
      image: addon.image,
      category: addon.category,
      volume: addon.volume,
      quantity: 1,
      isAddon: true,
      paymentPlan: 'standard_full',
      standardUnitPrice: addon.standardPrice,
      fullUnitPrice: addon.fullPrice,
    }));

    return [mainItem, ...addonItems];
  };

  const handleAddToCart = () => {
    if (!canOrder) return;
    const selection = buildSelectionPayload();
    selection.forEach((entry, idx) => {
      addToCart(entry, 'standard_full', { openDrawer: idx === selection.length - 1 });
    });
    if (includeGiftCard && localGiftMessage.trim()) {
      setGiftNote(localGiftMessage.trim());
    }
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 2200);
  };

  const handleBuyNow = () => {
    if (!canOrder) return;
    const selection = buildSelectionPayload();
    const noteToApply = includeGiftCard ? localGiftMessage.trim() : '';
    setDirectCheckoutSelection(selection, noteToApply);
    setIsCartOpen(false);
    router.push('/checkout');
  };

  const handleNotifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyEmail.trim()) return;
    setNotifyLoading(true);
    setNotifyResult(null);
    try {
      const res = await fetch('/api/notify-restock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: notifyEmail.trim(),
          phone: notifyPhone.trim(),
          product: product.name,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setNotifyResult({ ok: true, msg: data.message });
        setNotifyEmail('');
        setNotifyPhone('');
      } else {
        setNotifyResult({ ok: false, msg: data.error || 'Failed to register alert.' });
      }
    } catch {
      setNotifyResult({ ok: false, msg: 'Network error. Please try again.' });
    } finally {
      setNotifyLoading(false);
    }
  };

  return (
    <div className="bg-[#FAF7F2] text-[#110D09] min-h-[calc(100vh-70px)] pb-10 sm:pb-12">
      {/* Compact Editorial Breadcrumb */}
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2 text-[11px] text-[#554D45] font-light flex items-center justify-between border-b border-[#E8DFD3]/70">
        <div className="flex items-center space-x-1.5">
          <Link href="/" className="hover:text-[#8C6D42] transition-colors">
            Home
          </Link>
          <span>/</span>
          <Link href="/collections" className="hover:text-[#8C6D42] transition-colors">
            Collections
          </Link>
          <span>/</span>
          <span className="text-[#110D09] font-medium font-mono uppercase">{product.name}</span>
        </div>
        <span className="text-[10px] font-mono text-[#8C6D42] uppercase tracking-wider hidden sm:inline">
          {product.volume} Eau de Parfum
        </span>
      </div>

      {/* Main Single-Open Product Experience */}
      <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-2 sm:pt-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-start">
          {/* LEFT: VERTICAL ROW GALLERY */}
          <div className="lg:col-span-6">
            <div className="flex flex-row items-start gap-2.5 sm:gap-3.5">
              {/* Vertical Left-Side Thumbnails Row */}
              <div className="w-16 sm:w-20 md:w-[88px] flex flex-col gap-2 sm:gap-2.5 shrink-0">
                <span className="text-[9px] font-mono uppercase tracking-widest text-[#8C6D42] text-center block pb-0.5 font-bold">
                  Angles
                </span>
                {images.map((img, idx) => (
                  <button
                    key={img.src}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    className={`group relative aspect-square bg-[#FAF8F5] border rounded-xl overflow-hidden transition-all duration-200 cursor-pointer ${
                      activeImageIndex === idx
                        ? 'border-[#110D09] ring-2 ring-[#110D09] shadow-sm scale-[1.02]'
                        : 'border-[#E8DFD3] opacity-70 hover:opacity-100 hover:border-[#8C6D42]'
                    }`}
                    aria-label={`Switch to perspective 0${idx + 1}`}
                  >
                    <Image
                      src={img.src}
                      alt={img.alt}
                      fill
                      sizes="90px"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="absolute bottom-1 right-1 bg-black/75 text-white font-mono text-[8px] sm:text-[9px] px-1 py-0.5 rounded-sm">
                      0{idx + 1}
                    </span>
                  </button>
                ))}
              </div>

              {/* Main Product Image */}
              <div className="relative flex-1 aspect-square max-h-[440px] sm:max-h-[470px] bg-[#FAF8F5] border border-[#E8DFD3] rounded-2xl overflow-hidden shadow-sm group">
                <Image
                  src={images[activeImageIndex].src}
                  alt={images[activeImageIndex].alt}
                  fill
                  sizes="(max-width: 768px) 100vw, 550px"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  priority
                />

                <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-sm border border-[#E8DFD3] px-2.5 py-0.5 text-[10px] tracking-widest uppercase text-[#110D09] font-mono font-bold rounded-full shadow-sm">
                  0{activeImageIndex + 1} / 0{images.length}
                </div>

                <button
                  type="button"
                  onClick={handlePrevImage}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm border border-[#E8DFD3] text-[#110D09] hover:bg-white flex items-center justify-center transition-all opacity-85 hover:opacity-100 shadow-sm cursor-pointer"
                  aria-label="Previous Perspective"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextImage}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm border border-[#E8DFD3] text-[#110D09] hover:bg-white flex items-center justify-center transition-all opacity-85 hover:opacity-100 shadow-sm cursor-pointer"
                  aria-label="Next Perspective"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                <div className="absolute bottom-2.5 inset-x-3 bg-black/65 backdrop-blur-sm px-3 py-1.5 rounded-lg text-white text-[11px] font-sans flex items-center justify-between">
                  <span className="font-medium truncate">{images[activeImageIndex].caption}</span>
                  <span className="text-[9px] font-mono text-[#FAF7F2]/75 uppercase tracking-wider shrink-0 ml-2">
                    Angle 0{activeImageIndex + 1}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: LUXURY E-COMMERCE ACQUISITION & PERFORMANCE PROFILE */}
          <div className="lg:col-span-6 space-y-5">
            {/* Editorial Title Block */}
            <div className="space-y-2 pb-3 border-b border-[#E6DDD0]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#8C6D42] font-semibold">
                  <span>VALCURA</span>
                  <span className="text-[#D5CDC2]">•</span>
                  <span>{product.collection} Edition</span>
                </div>
                <span className="text-[11px] uppercase tracking-wider px-2.5 py-0.5 bg-[#FAF6EE] text-[#110D09] border border-[#DED4C6] font-semibold rounded-full">
                  {product.volume} Eau de Parfum
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-serif font-semibold uppercase tracking-wide text-[#110D09] leading-tight">
                {product.name}
              </h1>

              <p className="text-sm font-serif italic text-[#6E5432] leading-relaxed">
                &ldquo;Mixture of vibrant citrus and creamy chocolate evolving into warm vanilla.&rdquo;
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[11px] text-[#554D45] font-medium">
                <span>Unisex Signature</span>
                <span className="text-[#D5CDC2]">•</span>
                <span>20% Pure Perfume Oil</span>
                <span className="text-[#D5CDC2]">•</span>
                <span>8–10 Hr Longevity</span>
                <span className="text-[#D5CDC2]">•</span>
                <span>Free Pan-India Shipping</span>
              </div>
            </div>

            {/* FLAGSHIP E-COMMERCE PURCHASE CARD */}
            <div className="bg-white border border-[#E5DDD0] rounded-2xl p-4 sm:p-6 space-y-5 shadow-[0_10px_30px_-10px_rgba(17,13,9,0.07)]">
              {/* Price & Stock Status Row */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[#EFE8DC]">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span className="text-3xl sm:text-[34px] font-serif font-bold text-[#110D09] leading-none">
                      ₹{fullPrice}
                    </span>
                    {standardPrice > fullPrice && (
                      <>
                        <span className="text-sm text-[#8C8277] line-through font-normal">
                          MRP ₹{standardPrice}
                        </span>
                        <span className="text-[11px] tracking-wide uppercase px-2.5 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-md font-semibold">
                          Save ₹{unitSavings} · Launch Offer
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-xs text-[#6E6459]">
                    Inclusive of all taxes · Complimentary insured pan-India courier
                  </p>
                </div>

                {canOrder ? (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#0D2E24] text-emerald-100 border border-emerald-600/30 rounded-full text-[11px] uppercase tracking-wider font-semibold shrink-0 self-start shadow-sm">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{product.isPreorder ? 'Pre-Order Open' : 'In Stock · Ships in 24h'}</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-950 text-amber-100 border border-amber-500/30 rounded-full text-[11px] uppercase tracking-wider font-semibold shrink-0 self-start shadow-sm">
                    <span>Currently Out of Stock</span>
                  </div>
                )}
              </div>

              {canOrder ? (
                <div className="space-y-5">
                  {/* 1. PACK TIERS & QUANTITY CONTROL */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold uppercase tracking-wider text-[#110D09]">
                        1. Select Quantity ({product.volume})
                      </span>
                      <span className="text-[#8C6D42] font-medium">
                        ₹{fullPrice} per bottle
                      </span>
                    </div>

                    {/* Quick Pack Selector Tiers */}
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { qty: 1, title: '1 Bottle', sub: '50 ML Signature', badge: '' },
                        { qty: 2, title: '2 Bottles', sub: 'Duo · Gifting', badge: 'Popular' },
                        { qty: 3, title: '3 Bottles', sub: 'Trio · Reserve', badge: 'Collector' },
                      ].map((tier) => {
                        const disabled = tier.qty > maxOrderQty;
                        const active = quantity === tier.qty;
                        const tierPrice = fullPrice * tier.qty;
                        const tierSavings = unitSavings * tier.qty;

                        return (
                          <button
                            key={tier.qty}
                            type="button"
                            disabled={disabled}
                            onClick={() => setQuantity(tier.qty)}
                            className={`relative p-2.5 sm:p-3 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              active
                                ? 'bg-[#FAF6EE] border-[#110D09] ring-1 ring-[#110D09] shadow-sm'
                                : 'bg-[#FDFBF8] border-[#E5DDD0] hover:border-[#8C6D42]'
                            }`}
                          >
                            {tier.badge && (
                              <span
                                className={`absolute -top-2 right-2 px-1.5 py-0.5 text-[9px] uppercase tracking-wider font-bold rounded-full border ${
                                  active
                                    ? 'bg-[#110D09] text-[#FAF7F2] border-[#110D09]'
                                    : 'bg-[#FAF6EE] text-[#8C6D42] border-[#DFD3C1]'
                                }`}
                              >
                                {tier.badge}
                              </span>
                            )}
                            <p className="text-xs sm:text-sm font-serif font-bold text-[#110D09]">
                              {tier.title}
                            </p>
                            <p className="text-[10px] text-[#6E6459] truncate">{tier.sub}</p>
                            <div className="mt-1.5 pt-1.5 border-t border-[#EFE8DC] flex items-baseline justify-between gap-1">
                              <span className="text-xs font-bold text-[#110D09]">₹{tierPrice}</span>
                              {tierSavings > 0 && (
                                <span className="text-[9px] text-emerald-700 font-semibold">
                                  Save ₹{tierSavings}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Precision Quantity Stepper Row */}
                    <div className="flex items-center justify-between bg-[#FAF8F4] border border-[#E6DDD0] rounded-xl px-3.5 py-2.5">
                      <div className="text-xs">
                        <span className="font-semibold text-[#110D09]">Custom Quantity</span>
                        <span className="text-[#786E63] ml-1.5">
                          ({quantity} × {product.volume})
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="inline-flex items-center border border-[#D4C9B8] rounded-lg bg-white overflow-hidden shadow-sm">
                          <button
                            type="button"
                            onClick={() => setQuantity(Math.max(1, quantity - 1))}
                            disabled={quantity <= 1}
                            className="w-8 h-8 flex items-center justify-center text-[#110D09] hover:bg-[#FAF6EE] disabled:opacity-35 transition-colors cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-9 text-center text-xs font-bold text-[#110D09]">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => setQuantity(Math.min(maxOrderQty, quantity + 1))}
                            disabled={quantity >= maxOrderQty}
                            className="w-8 h-8 flex items-center justify-center text-[#110D09] hover:bg-[#FAF6EE] disabled:opacity-35 transition-colors cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-xs font-bold text-[#110D09] min-w-[64px] text-right">
                          ₹{bottlesSubtotal}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* 2. OPTIONAL ATELIER ADD-ONS */}
                  <div className="space-y-2.5 pt-1 border-t border-[#EFE8DC]">
                    <div className="flex items-center justify-between text-xs pt-2">
                      <span className="font-semibold uppercase tracking-wider text-[#110D09]">
                        2. Atelier Add-Ons <span className="text-[#8C8277] font-normal normal-case">(Optional)</span>
                      </span>
                      {selectedAddons.length > 0 && (
                        <span className="text-[11px] font-semibold text-emerald-700">
                          {selectedAddons.length} selected (+₹{addonsSubtotal})
                        </span>
                      )}
                    </div>

                    <div className="space-y-2">
                      {CATALOG_ADDONS.map((addon) => {
                        const isChecked = selectedAddonIds.includes(addon.id);
                        return (
                          <button
                            key={addon.id}
                            type="button"
                            onClick={() => toggleAddon(addon.id)}
                            className={`w-full flex items-center gap-3 p-2.5 sm:p-3 rounded-xl border text-left transition-all cursor-pointer ${
                              isChecked
                                ? 'bg-[#FAF6EE] border-[#110D09] ring-1 ring-[#110D09] shadow-sm'
                                : 'bg-[#FDFBF8] border-[#E5DDD0] hover:border-[#8C6D42]'
                            }`}
                          >
                            <div
                              className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                isChecked
                                  ? 'bg-[#110D09] border-[#110D09] text-white'
                                  : 'bg-white border-[#C9BCAB]'
                              }`}
                            >
                              {isChecked && <Check className="w-3 h-3" />}
                            </div>

                            <div className="relative w-11 h-11 rounded-lg bg-[#F4ECE1] border border-[#E5DDD0] overflow-hidden shrink-0">
                              <Image
                                src={addon.image}
                                alt={addon.name}
                                fill
                                sizes="48px"
                                className="object-cover"
                              />
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-semibold text-[#110D09]">
                                  {addon.name}
                                </span>
                                <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#F4ECE1] text-[#8C6D42] font-bold">
                                  {addon.shortTag}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#6E6459] line-clamp-1 mt-0.5">
                                {addon.description}
                              </p>
                            </div>

                            <div className="text-right shrink-0 pl-1">
                              <span className="text-xs font-bold text-[#110D09] block">
                                +₹{addon.fullPrice}
                              </span>
                              <span className="text-[10px] text-[#8C8277] line-through block">
                                ₹{addon.standardPrice}
                              </span>
                            </div>
                          </button>
                        );
                      })}

                      {/* Complimentary Personalised Gift Card */}
                      <div
                        className={`rounded-xl border transition-all ${
                          includeGiftCard
                            ? 'bg-[#FAF6EE] border-[#110D09]'
                            : 'bg-[#FDFBF8] border-[#E5DDD0] hover:border-[#8C6D42]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setIncludeGiftCard((prev) => !prev)}
                          className="w-full flex items-center justify-between gap-3 p-2.5 sm:p-3 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                includeGiftCard
                                  ? 'bg-[#110D09] border-[#110D09] text-white'
                                  : 'bg-white border-[#C9BCAB]'
                              }`}
                            >
                              {includeGiftCard && <Check className="w-3 h-3" />}
                            </div>
                            <Gift className="w-4 h-4 text-[#8C6D42] shrink-0" />
                            <span className="text-xs font-semibold text-[#110D09] truncate">
                              Add Personalised Atelier Gift Card
                            </span>
                          </div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full shrink-0">
                            Complimentary
                          </span>
                        </button>

                        {includeGiftCard && (
                          <div className="px-3 pb-3 pt-0.5">
                            <input
                              type="text"
                              maxLength={140}
                              value={localGiftMessage}
                              onChange={(e) => setLocalGiftMessage(e.target.value)}
                              placeholder="Write a personal note to print on your sealed card (max 140 chars)..."
                              className="w-full bg-white border border-[#D4C9B8] focus:border-[#110D09] rounded-lg px-3 py-2 text-xs text-[#110D09] placeholder:text-[#8C8277] focus:outline-none"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* LIVE TOTAL BREAKDOWN & BUY NOW / ADD TO BAG ACTIONS */}
                  <div className="space-y-3 pt-2 border-t border-[#EFE8DC]">
                    <div className="bg-[#FAF8F4] border border-[#E6DDD0] rounded-xl px-3.5 py-2.5 space-y-1 text-xs">
                      <div className="flex items-center justify-between text-[#554D45]">
                        <span>
                          {quantity} × {product.name} ({product.volume})
                          {selectedAddons.length > 0 && ` + ${selectedAddons.length} Add-On${selectedAddons.length > 1 ? 's' : ''}`}
                        </span>
                        <span className="font-semibold text-[#110D09]">₹{grandTotal}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-emerald-700 font-medium">
                          Total Launch Savings: ₹{totalSavings}
                        </span>
                        <span className="text-[#8C6D42] font-medium">
                          Insured Delivery: FREE
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleBuyNow}
                      className="w-full h-12 sm:h-[52px] text-xs sm:text-sm font-serif font-bold tracking-[0.2em] uppercase flex items-center justify-center gap-2.5 rounded-xl bg-[#110D09] hover:bg-[#8C6D42] text-[#FAF7F2] shadow-md hover:shadow-lg transition-all active:scale-[0.985] cursor-pointer"
                    >
                      <Lock className="w-4 h-4 text-[#DFCBB5]" />
                      <span>Buy Now · ₹{grandTotal}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={handleAddToCart}
                      className="w-full h-11 text-xs font-semibold tracking-widest uppercase flex items-center justify-center gap-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE7DA] text-[#110D09] border border-[#C9BCAB] hover:border-[#110D09] transition-all active:scale-[0.985] cursor-pointer"
                    >
                      {isAdded ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-700" />
                          <span>Added to Bag · ₹{grandTotal}</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="w-4 h-4 text-[#8C6D42]" />
                          <span>Add to Bag · ₹{grandTotal}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleNotifySubmit} className="space-y-3 pt-1">
                  <div className="p-3.5 bg-[#FAF8F4] border border-[#E5DDD0] rounded-xl text-xs text-[#554D45] space-y-2.5">
                    <p className="font-semibold text-[#110D09] flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-[#8C6D42]" />
                      <span>Join Priority Restock Waitlist</span>
                    </p>
                    <input
                      type="email"
                      required
                      value={notifyEmail}
                      onChange={(e) => setNotifyEmail(e.target.value)}
                      placeholder="Enter your email for next batch alert"
                      className="w-full bg-white border border-[#D5CDC2] rounded-lg px-3 py-2 text-xs text-[#110D09]"
                    />
                    <input
                      type="tel"
                      value={notifyPhone}
                      onChange={(e) => setNotifyPhone(e.target.value)}
                      placeholder="Optional +91 mobile number"
                      className="w-full bg-white border border-[#D5CDC2] rounded-lg px-3 py-2 text-xs text-[#110D09]"
                    />
                    <button
                      type="submit"
                      disabled={notifyLoading}
                      className="w-full py-2.5 rounded-lg bg-[#110D09] hover:bg-[#8C6D42] text-white text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {notifyLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bell className="w-3.5 h-3.5" />}
                      <span>{notifyLoading ? 'Joining Waitlist...' : 'Notify Me When Available'}</span>
                    </button>
                    {notifyResult && (
                      <p className={`text-[11px] flex items-center gap-1 ${notifyResult.ok ? 'text-emerald-700' : 'text-red-700'}`}>
                        {notifyResult.ok && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                        <span>{notifyResult.msg}</span>
                      </p>
                    )}
                  </div>
                </form>
              )}

              {/* Clean 3-Column E-Commerce Trust Bar */}
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#EFE8DC] text-center">
                <div className="px-1.5 py-2 rounded-xl bg-[#FAF8F4] border border-[#EFE8DC] space-y-1">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 mx-auto" />
                  <p className="text-[10px] font-semibold text-[#110D09] leading-tight">
                    Razorpay Verified
                  </p>
                  <p className="text-[9px] text-[#786E63] leading-tight">
                    UPI, Cards &amp; NetBanking
                  </p>
                </div>
                <div className="px-1.5 py-2 rounded-xl bg-[#FAF8F4] border border-[#EFE8DC] space-y-1">
                  <Truck className="w-4 h-4 text-[#8C6D42] mx-auto" />
                  <p className="text-[10px] font-semibold text-[#110D09] leading-tight">
                    Free Insured Ship
                  </p>
                  <p className="text-[9px] text-[#786E63] leading-tight">
                    Pan-India Dispatch
                  </p>
                </div>
                <div className="px-1.5 py-2 rounded-xl bg-[#FAF8F4] border border-[#EFE8DC] space-y-1">
                  <Sparkles className="w-4 h-4 text-[#8C6D42] mx-auto" />
                  <p className="text-[10px] font-semibold text-[#110D09] leading-tight">
                    IFRA Compliant
                  </p>
                  <p className="text-[9px] text-[#786E63] leading-tight">
                    Small-Batch India
                  </p>
                </div>
              </div>
            </div>

            {/* DEDICATED LONGEVITY, OIL CONCENTRATION & SILLAGE PROFILE */}
            <div className="bg-[#FAF6EE] border border-[#E5DDD0] rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5DDD0]">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.22em] text-[#8C6D42] font-bold block">
                    Formulation &amp; Wearability
                  </span>
                  <h2 className="text-base sm:text-lg font-serif font-bold text-[#110D09]">
                    Oil Concentration, Longevity &amp; Sillage
                  </h2>
                </div>
                <span className="text-[10px] uppercase tracking-wider font-semibold text-[#110D09] bg-white px-2.5 py-1 rounded-full border border-[#DED4C6]">
                  Eau de Parfum · 20% Oil
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 1. Oil Concentration */}
                <div className="bg-white border border-[#E8DFD3] rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#110D09]">
                      <Droplets className="w-3.5 h-3.5 text-[#8C6D42]" />
                      <span>Oil Concentration</span>
                    </div>
                    <span className="text-xs font-bold text-[#8C6D42]">20% EDP</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#EFE8DC] rounded-full overflow-hidden">
                    <div className="h-full bg-[#8C6D42] rounded-full w-[82%]" />
                  </div>
                  <p className="text-[11px] text-[#6E6459] leading-snug">
                    High fragrance oil ratio (vs. 8–12% in standard EDT mists) for rich, true note fidelity.
                  </p>
                </div>

                {/* 2. Skin & Fabric Longevity */}
                <div className="bg-white border border-[#E8DFD3] rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#110D09]">
                      <Clock className="w-3.5 h-3.5 text-[#8C6D42]" />
                      <span>Lasting Power</span>
                    </div>
                    <span className="text-xs font-bold text-[#8C6D42]">8–10 Hours</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#EFE8DC] rounded-full overflow-hidden">
                    <div className="h-full bg-[#110D09] rounded-full w-[85%]" />
                  </div>
                  <p className="text-[11px] text-[#6E6459] leading-snug">
                    8–10 hrs on pulse points and up to 12+ hrs lingering gently on apparel &amp; collars.
                  </p>
                </div>

                {/* 3. Sillage & Projection */}
                <div className="bg-white border border-[#E8DFD3] rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#110D09]">
                      <Wind className="w-3.5 h-3.5 text-[#8C6D42]" />
                      <span>Scent Projection</span>
                    </div>
                    <span className="text-xs font-bold text-[#8C6D42]">Arm&apos;s Length</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#EFE8DC] rounded-full overflow-hidden">
                    <div className="h-full bg-[#8C6D42] rounded-full w-[76%]" />
                  </div>
                  <p className="text-[11px] text-[#6E6459] leading-snug">
                    Strong luminous aura during the first 2–3 hours, settling into an intimate velvety trail.
                  </p>
                </div>

                {/* 4. Climate Calibration */}
                <div className="bg-white border border-[#E8DFD3] rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#110D09]">
                      <Sun className="w-3.5 h-3.5 text-[#8C6D42]" />
                      <span>Indian Climate Fit</span>
                    </div>
                    <span className="text-xs font-bold text-emerald-700">All-Season</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#EFE8DC] rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-700 rounded-full w-[90%]" />
                  </div>
                  <p className="text-[11px] text-[#6E6459] leading-snug">
                    Crisp citrus lift cuts warmth &amp; humidity without turning cloying indoors or outdoors.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3 CORE PILLARS BELOW THE IMAGE */}
        <section className="mt-10 sm:mt-12 pt-8 border-t border-[#E8DFD3] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-[#E8DFD3]">
            <div className="inline-flex items-center p-1 bg-[#FAF6EE] rounded-xl border border-[#E8DFD3] text-xs font-mono font-bold">
              <button
                type="button"
                onClick={() => setActiveTab('notes')}
                className={`px-3.5 sm:px-5 py-2 rounded-lg transition-all cursor-pointer ${
                  activeTab === 'notes'
                    ? 'bg-[#110D09] text-white shadow-sm'
                    : 'text-[#554D45] hover:text-[#110D09]'
                }`}
              >
                01 The Notes
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('experience')}
                className={`px-3.5 sm:px-5 py-2 rounded-lg transition-all cursor-pointer ${
                  activeTab === 'experience'
                    ? 'bg-[#110D09] text-white shadow-sm'
                    : 'text-[#554D45] hover:text-[#110D09]'
                }`}
              >
                02 Experience
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('details')}
                className={`px-3.5 sm:px-5 py-2 rounded-lg transition-all cursor-pointer ${
                  activeTab === 'details'
                    ? 'bg-[#110D09] text-white shadow-sm'
                    : 'text-[#554D45] hover:text-[#110D09]'
                }`}
              >
                03 Details
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'all' ? 'notes' : 'all')}
              className="text-[10px] font-mono uppercase tracking-wider text-[#8C6D42] hover:text-[#110D09] underline hidden sm:inline cursor-pointer"
            >
              {activeTab === 'all' ? 'Show Selected Tab' : 'View All 3 Sections'}
            </button>
          </div>

          {(activeTab === 'notes' || activeTab === 'all') && (
            <div className="bg-white border border-[#E8DFD3] rounded-3xl p-6 sm:p-8 shadow-sm space-y-4 animate-fade-in">
              <div className="border-b border-[#E8DFD3] pb-3 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.25em] text-[#8C6D42] font-bold block">
                    Fragrance Notes Structure
                  </span>
                  <h3 className="text-xl sm:text-2xl font-serif font-bold uppercase tracking-wide text-[#110D09]">
                    The Notes
                  </h3>
                </div>
                <span className="text-[10px] font-mono text-[#8C6D42] uppercase tracking-wider bg-[#FAF6EE] px-2.5 py-1 rounded-md border border-[#E8DFD3] font-semibold">
                  3 Notes In Order
                </span>
              </div>

              <div className="py-2 space-y-3 font-serif text-base sm:text-lg">
                <div className="flex items-baseline space-x-3 py-2 border-b border-[#FAF6EE]">
                  <span className="font-mono text-xs uppercase tracking-widest text-[#8C6D42] font-bold w-32 shrink-0">
                    Top Note:
                  </span>
                  <span className="font-bold text-[#110D09]">Citrus</span>
                </div>
                <div className="flex items-baseline space-x-3 py-2 border-b border-[#FAF6EE]">
                  <span className="font-mono text-xs uppercase tracking-widest text-[#8C6D42] font-bold w-32 shrink-0">
                    Heart Note:
                  </span>
                  <span className="font-bold text-[#110D09]">Creamy Chocolate &amp; Vanilla</span>
                </div>
                <div className="flex items-baseline space-x-3 py-2">
                  <span className="font-mono text-xs uppercase tracking-widest text-[#8C6D42] font-bold w-32 shrink-0">
                    Base Note:
                  </span>
                  <span className="font-bold text-[#110D09]">Rose + Fresh</span>
                </div>
              </div>
            </div>
          )}

          {(activeTab === 'experience' || activeTab === 'all') && (
            <div className="bg-[#FFFDF9] border border-[#E8DFD3] rounded-3xl p-5 sm:p-7 shadow-sm space-y-6 animate-fade-in">
              <div className="border-b border-[#E8DFD3] pb-3 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.25em] text-[#8C6D42] font-bold block">
                    Visual Atmosphere
                  </span>
                  <h3 className="text-xl sm:text-2xl font-serif font-bold uppercase tracking-wide text-[#110D09]">
                    Experience
                  </h3>
                </div>
                <a
                  href="https://www.instagram.com/valcura__/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] font-mono text-[#8C6D42] hover:text-[#110D09] uppercase tracking-wider bg-[#FAF6EE] px-2.5 py-1 rounded-md border border-[#E8DFD3] font-semibold"
                >
                  @valcura__
                </a>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-[#FAF6EE] p-4 sm:p-6 rounded-2xl border border-[#E8DFD3]">
                <div className="lg:col-span-5 max-w-sm mx-auto w-full">
                  <div className="bg-white border border-[#E8DFD3] rounded-2xl overflow-hidden shadow-md hover:shadow-lg transition-all">
                    <div className="p-3 border-b border-[#E8DFD3] flex items-center justify-between bg-[#FAF6EE]">
                      <div className="flex items-center space-x-2.5">
                        <div className="relative w-7 h-7 rounded-full border border-[#8C6D42] overflow-hidden bg-[#110D09] p-0.5 shrink-0">
                          <Image
                            src="/brand/valcura-emblem-dark.png"
                            alt="VALCURA Emblem"
                            fill
                            className="object-contain p-0.5 invert"
                          />
                        </div>
                        <div>
                          <div className="flex items-center space-x-1">
                            <span className="text-xs font-mono font-bold text-[#110D09]">valcura__</span>
                            <span className="w-2.5 h-2.5 rounded-full bg-[#8C6D42] text-white flex items-center justify-center text-[7px] font-bold">✓</span>
                          </div>
                          <span className="text-[9px] font-mono text-[#8C6D42] block">
                            {moodSlides[activeMoodIndex].tag}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center space-x-1.5">
                        <span className="text-[10px] font-mono font-bold text-[#110D09]/70 mr-0.5">
                          0{activeMoodIndex + 1} / 0{moodSlides.length}
                        </span>
                        <button
                          type="button"
                          onClick={handlePrevMood}
                          className="w-6 h-6 rounded-full bg-white border border-[#110D09]/40 hover:bg-[#110D09] hover:text-[#FAF7F2] text-[#110D09] flex items-center justify-center transition-all shadow-sm cursor-pointer"
                          aria-label="Previous mood slide"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleNextMood}
                          className="w-6 h-6 rounded-full bg-white border border-[#110D09]/40 hover:bg-[#110D09] hover:text-[#FAF7F2] text-[#110D09] flex items-center justify-center transition-all shadow-sm cursor-pointer"
                          aria-label="Next mood slide"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="relative aspect-square w-full bg-[#110D09] overflow-hidden group">
                      <Image
                        key={moodSlides[activeMoodIndex].slug}
                        src={moodSlides[activeMoodIndex].image}
                        alt={moodSlides[activeMoodIndex].title}
                        fill
                        className="object-cover transition-opacity duration-500 animate-fade-in"
                        priority
                      />

                      <button
                        type="button"
                        onClick={handlePrevMood}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm cursor-pointer"
                        aria-label="Previous image"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleNextMood}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm cursor-pointer"
                        aria-label="Next image"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>

                      <div className="absolute bottom-2.5 inset-x-0 flex items-center justify-center space-x-1.5">
                        {moodSlides.map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setActiveMoodIndex(idx)}
                            className={`h-1.5 rounded-full transition-all cursor-pointer ${
                              activeMoodIndex === idx ? 'w-4 bg-white shadow-md' : 'w-1.5 bg-white/50 hover:bg-white/80'
                            }`}
                            aria-label={`Jump to slide 0${idx + 1}`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="p-3 bg-white flex items-center justify-between text-[#110D09] border-t border-[#E8DFD3]">
                      <div className="flex items-center space-x-3.5">
                        <button
                          type="button"
                          onClick={() => setIsLiked(!isLiked)}
                          className={`transition-colors cursor-pointer ${isLiked ? 'text-rose-600' : 'hover:text-[#8C6D42]'}`}
                          aria-label="Like post"
                        >
                          <Heart className={`w-4 h-4 ${isLiked ? 'fill-rose-600' : ''}`} />
                        </button>
                        <Link href={`/moods/${moodSlides[activeMoodIndex].slug}`} aria-label="Explore mood">
                          <MessageCircle className="w-4 h-4 hover:text-[#8C6D42] transition-colors" />
                        </Link>
                        <button
                          type="button"
                          onClick={handleShare}
                          aria-label="Share post"
                          className="cursor-pointer"
                        >
                          <Share2 className="w-4 h-4 hover:text-[#8C6D42] transition-colors" />
                        </button>
                        {shareFeedback && (
                          <span className="text-[10px] font-mono text-emerald-600 font-bold animate-fade-in">
                            Copied!
                          </span>
                        )}
                      </div>

                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => setIsSaved(!isSaved)}
                          className={`transition-colors cursor-pointer ${isSaved ? 'text-[#8C6D42]' : 'hover:text-[#8C6D42]'}`}
                          aria-label="Bookmark post"
                        >
                          <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-[#8C6D42]' : ''}`} />
                        </button>
                        <span className="text-[10px] font-mono text-[#8C6D42] font-semibold">
                          @{moodSlides[activeMoodIndex].handle}
                        </span>
                      </div>
                    </div>

                    <div className="px-3 pb-3 pt-1 bg-white space-y-1 text-xs text-[#110D09] border-t border-[#FAF6EE]">
                      <p className="leading-snug">
                        <span className="font-bold mr-1.5 font-mono text-[11px]">valcura__</span>
                        <span className="font-serif italic font-medium">{moodSlides[activeMoodIndex].title}</span>
                        {' — '}
                        <span className="text-[#554D45] font-light">{moodSlides[activeMoodIndex].desc}</span>
                      </p>
                      <div className="pt-0.5 text-[10px] font-mono text-[#8C6D42] space-x-1.5">
                        <span>#valcura</span>
                        <span>#cacaocitrine</span>
                        <span>#experience</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7 space-y-4">
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8C6D42] font-bold">
                      Atmosphere 0{activeMoodIndex + 1} of 0{moodSlides.length}
                    </span>
                    <h4 className="text-2xl sm:text-3xl font-serif font-bold uppercase tracking-wide text-[#110D09]">
                      {moodSlides[activeMoodIndex].title}
                    </h4>
                    <p className="text-sm font-serif italic text-[#110D09]/85 leading-relaxed">
                      &ldquo;{moodSlides[activeMoodIndex].desc}&rdquo;
                    </p>
                  </div>

                  <div className="space-y-2 pt-1">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-[#554D45] font-bold block">
                      All Linked Atmosphere Images:
                    </span>
                    <div className="grid grid-cols-5 gap-2.5">
                      {moodSlides.map((m, idx) => (
                        <button
                          key={m.slug}
                          type="button"
                          onClick={() => setActiveMoodIndex(idx)}
                          className={`relative aspect-square rounded-xl overflow-hidden border transition-all cursor-pointer group ${
                            activeMoodIndex === idx
                              ? 'border-[#110D09] ring-2 ring-[#8C6D42] shadow-md scale-105'
                              : 'border-[#E8DFD3] opacity-65 hover:opacity-100'
                          }`}
                          aria-label={`Switch to ${m.title}`}
                        >
                          <Image
                            src={m.image}
                            alt={m.title}
                            fill
                            sizes="90px"
                            className="object-cover group-hover:scale-110 transition-transform duration-300"
                          />
                          <span className="absolute bottom-1 right-1 bg-black/75 text-white font-mono text-[7px] px-1 rounded-sm">
                            0{idx + 1}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2">
                    <Link
                      href={`/moods/${moodSlides[activeMoodIndex].slug}`}
                      className="inline-flex items-center space-x-2 bg-[#110D09] hover:bg-[#8C6D42] text-white py-3 px-5 rounded-xl text-xs font-mono font-bold uppercase tracking-wider shadow-sm hover:shadow-md transition-all cursor-pointer"
                    >
                      <span>Explore {moodSlides[activeMoodIndex].title} Details</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          )}

          {(activeTab === 'details' || activeTab === 'all') && (
            <div className="bg-white border border-[#E8DFD3] rounded-3xl p-6 sm:p-8 shadow-sm space-y-4 animate-fade-in">
              <div className="border-b border-[#E8DFD3] pb-3 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.25em] text-[#8C6D42] font-bold block">
                    Product Details
                  </span>
                  <h3 className="text-xl sm:text-2xl font-serif font-bold uppercase tracking-wide text-[#110D09]">
                    Details
                  </h3>
                </div>
                <span className="text-[10px] font-mono text-[#8C6D42] uppercase tracking-wider bg-[#FAF6EE] px-2.5 py-1 rounded-md border border-[#E8DFD3] font-semibold">
                  Key Specifications
                </span>
              </div>

              <ul className="space-y-3.5 text-xs sm:text-sm font-sans text-[#110D09] leading-relaxed pt-1">
                <li className="flex items-center space-x-3">
                  <span className="w-2 h-2 rounded-full bg-[#8C6D42] shrink-0" />
                  <span><strong>{product.volume} Eau de Parfum</strong> crafted with a 20% pure perfume oil concentration.</span>
                </li>
                <li className="flex items-center space-x-3">
                  <span className="w-2 h-2 rounded-full bg-[#8C6D42] shrink-0" />
                  <span><strong>8 to 10 Hours skin longevity</strong> and up to 12+ hours subtly clinging to fabric.</span>
                </li>
                <li className="flex items-center space-x-3">
                  <span className="w-2 h-2 rounded-full bg-[#8C6D42] shrink-0" />
                  <span><strong>2 to 3 Hours radiant sillage</strong> opening with crisp citrus before warming into velvety cacao &amp; vanilla.</span>
                </li>
                <li className="flex items-center space-x-3">
                  <span className="w-2 h-2 rounded-full bg-[#8C6D42] shrink-0" />
                  <span><strong>Indian climate calibrated</strong> to stay balanced through heat, AC interiors, and evening wear.</span>
                </li>
                <li className="flex items-center space-x-3">
                  <span className="w-2 h-2 rounded-full bg-[#8C6D42] shrink-0" />
                  <span><strong>Complimentary insured shipping</strong> across India with 24-hour free cancellation before dispatch.</span>
                </li>
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
