'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  Check,
  ShoppingBag,
  Bell,
  Loader2,
  CheckCircle2,
  Droplets,
  Clock,
  Sun,
  Minus,
  Plus,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { Product } from '@/lib/db';
import RazorpayPaymentButton from '@/components/RazorpayPaymentButton';

interface Props {
  product: Product;
}

interface ProductCopyProfile {
  collectionSlug: string;
  tagline: string;
  gallery: { src: string; alt: string }[];
  notes: { top: string; heart: string; base: string };
  sillageDetail: string;
  moodOrder: string[];
}

const PRODUCT_PROFILES: Record<string, ProductCopyProfile> = {
  'cacao-citrine': {
    collectionSlug: '/collections/cacaoaveil',
    tagline:
      'Sunlit bergamot & citrus opening into velvety chocolate, soft Madagascar vanilla, and warm rose.',
    gallery: [
      {
        src: '/products/cacao-citrine-1-v3.jpg',
        alt: 'VALCURA Cacao Citrine - Golden Hour Marble Still Life',
      },
      {
        src: '/products/cacao-citrine-2-v4.jpg',
        alt: 'VALCURA Cacao Citrine - Authentic Bottle & Box Showcase',
      },
      {
        src: '/products/cacao-citrine-3-v3.jpg',
        alt: 'VALCURA Cacao Citrine - Tactile Cocoa and Coffee Flatlay',
      },
      {
        src: '/products/cacao-citrine-4-v3.jpg',
        alt: 'VALCURA Cacao Citrine - Travertine Plinth and Silk Perspective',
      },
    ],
    notes: {
      top: 'Sunlit Citrus & Bergamot',
      heart: 'Creamy Chocolate & Vanilla',
      base: 'Soft Rose & Warm Cacao Shell',
    },
    sillageDetail:
      'Moderate sillage opening with sparkling citrus before settling into creamy cacao & vanilla.',
    moodOrder: ['coffee-date', 'after-hours', 'little-indulgence', 'slow-moments', 'light-up'],
  },
  'scarlet-passage': {
    collectionSlug: '/collections/postcard-from-elsewhere',
    tagline:
      'Red and dark berries unfolding into luminous jasmine and violet over a smooth base of amber, musk, and woods.',
    gallery: [
      {
        src: '/products/scarlet-passage.jpg',
        alt: 'VALCURA Scarlet Passage - Postcard from Elsewhere Still Life',
      },
      {
        src: '/editorial/postcard-from-elsewhere-clean.jpg',
        alt: 'VALCURA Postcard from Elsewhere - Editorial Still Life',
      },
    ],
    notes: {
      top: 'Red & Dark Berries (Strawberry, Raspberry, Blackberry, Blueberry, Blackcurrant)',
      heart: 'Jasmine & Violet',
      base: 'Amber, Musk & Woods',
    },
    sillageDetail:
      'Luminous fruity-floral sillage opening with crisp red & dark berries before settling into jasmine, violet, amber, musk & woods.',
    moodOrder: ['after-hours', 'light-up', 'coffee-date', 'little-indulgence', 'slow-moments'],
  },
};

const MOOD_SLIDE_MAP: Record<
  string,
  { slug: string; title: string; image: string; tag: string; desc: string }
> = {
  'coffee-date': {
    slug: 'coffee-date',
    title: 'The Coffee Date',
    image: '/moods/coffee-date.jpg',
    tag: 'Morning Ritual · 10:00 AM',
    desc: 'An unhurried café table, warm espresso aroma, and effortless conversation wrapped in warmth.',
  },
  'after-hours': {
    slug: 'after-hours',
    title: 'After Hours',
    image: '/moods/after-hours.jpg',
    tag: 'Twilight & Evening · 8:00 PM',
    desc: 'Low-lit dining, unhurried conversations, and magnetic warmth deepening on evening skin.',
  },
  'little-indulgence': {
    slug: 'little-indulgence',
    title: 'A Little Indulgence',
    image: '/moods/little-indulgence.jpg',
    tag: 'Afternoon Leisure · 3:30 PM',
    desc: 'A tactile ritual carved out for the finer little moments of the afternoon.',
  },
  'slow-moments': {
    slug: 'slow-moments',
    title: 'Slow Moments',
    image: '/moods/slow-moments.jpg',
    tag: 'Golden Afternoon · 4:15 PM',
    desc: 'Open linen, quiet pages, and soft golden light resting effortlessly against the wrist.',
  },
  'light-up': {
    slug: 'light-up',
    title: 'Light Up',
    image: '/moods/light-up.jpg',
    tag: 'Electric Night · 10:30 PM',
    desc: 'Warm spark and luminous spice—crafted for nights that linger long after leaving the room.',
  },
};

export default function ProductDetailClient({ product }: Props) {
  const router = useRouter();
  const { addToCart, setDirectCheckoutSelection, setIsCartOpen } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [isAdded, setIsAdded] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<'notes' | 'experience' | 'details'>('notes');

  // Restock notification state (shown if out of stock)
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifyPhone, setNotifyPhone] = useState('');
  const [notifyLoading, setNotifyLoading] = useState(false);
  const [notifyResult, setNotifyResult] = useState<{ ok: boolean; msg: string } | null>(null);

  // Editorial mood gallery state
  const [activeMoodIndex, setActiveMoodIndex] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [shareFeedback, setShareFeedback] = useState(false);

  const fallbackCollectionSlug = product.collection?.toLowerCase().includes('postcard')
    ? '/collections/postcard-from-elsewhere'
    : '/collections/cacaoaveil';

  const profile: ProductCopyProfile = PRODUCT_PROFILES[product.id] || {
    collectionSlug: fallbackCollectionSlug,
    tagline:
      product.shortDescription ||
      'An intimate 50 ML Eau de Parfum formulated at 20% pure fragrance oil concentration.',
    gallery:
      product.images && product.images.length > 0
        ? product.images.map((src, i) => ({ src, alt: `${product.name} - View ${i + 1}` }))
        : [{ src: '/products/cacao-citrine-1-v3.jpg', alt: product.name }],
    notes: {
      top: product.notes?.[0] || 'Sparkling Top Accord',
      heart: product.notes?.[1] || 'Velvet Heart Accord',
      base: product.notes?.[2] || 'Warm Signature Base',
    },
    sillageDetail: 'Balanced sillage designed to unfold gracefully across 8–10 hours on warm skin.',
    moodOrder: ['coffee-date', 'after-hours', 'little-indulgence', 'slow-moments', 'light-up'],
  };

  const images = profile.gallery;
  const moodSlides = profile.moodOrder.map((slug) => MOOD_SLIDE_MAP[slug]).filter(Boolean);

  const standardPrice = product.standardPrice || 599;
  const fullPrice = product.fullPrice || 499;
  const isAvailable = product.isAvailable && product.inventory > 0;
  const canOrder = isAvailable || product.isPreorder;
  const maxOrderQty = Math.min(10, Math.max(1, product.inventory || 10));

  const unitSavings = Math.max(0, standardPrice - fullPrice);
  const totalFull = fullPrice * quantity;
  const primaryImage = images[0]?.src || product.images[0] || '/products/cacao-citrine-1-v3.jpg';

  const handleNextImage = () => {
    setActiveImageIndex((prev) => (prev + 1) % images.length);
  };

  const handlePrevImage = () => {
    setActiveImageIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleNextMood = () => {
    setActiveMoodIndex((prev) => (prev + 1) % moodSlides.length);
  };

  const handlePrevMood = () => {
    setActiveMoodIndex((prev) => (prev - 1 + moodSlides.length) % moodSlides.length);
  };

  const handleShare = async () => {
    const shareUrl = `https://www.valcura.shop/product/${product.slug}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${product.name} — VALCURA`,
          text: `${moodSlides[activeMoodIndex].tag}: ${product.name} — For Every Mood.`,
          url: shareUrl,
        });
      } catch {
        // share dialog cancelled
      }
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl);
      setShareFeedback(true);
      setTimeout(() => setShareFeedback(false), 2000);
    }
  };

  const handleAddToCart = () => {
    if (!canOrder) return;
    addToCart(
      {
        productId: product.id,
        name: product.name,
        slug: product.slug,
        image: primaryImage,
        category: product.category,
        volume: product.volume,
        quantity,
        paymentPlan: 'standard_full',
        standardUnitPrice: standardPrice,
        fullUnitPrice: fullPrice,
      },
      'standard_full',
      { openDrawer: false }
    );
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 2200);
  };

  const handleBuyNow = () => {
    if (!canOrder) return;
    setDirectCheckoutSelection([
      {
        productId: product.id,
        name: product.name,
        slug: product.slug,
        image: primaryImage,
        category: product.category,
        volume: product.volume,
        quantity,
        paymentPlan: 'standard_full',
        standardUnitPrice: standardPrice,
        fullUnitPrice: fullPrice,
      },
    ]);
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
    <div className="bg-[#FAF7F2] text-[#1C1611] min-h-[calc(100vh-70px)] pb-14 sm:pb-16">
      {/* Soft Minimal Breadcrumb */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3 text-xs text-[#6E6358] flex items-center justify-between border-b border-[#EDE6DA]">
        <div className="flex items-center space-x-2">
          <Link href="/" className="hover:text-[#1C1611] transition-colors">
            Home
          </Link>
          <span className="text-[#C9BFAF]">/</span>
          <Link href={profile.collectionSlug} className="hover:text-[#1C1611] transition-colors">
            {product.collection}
          </Link>
          <span className="text-[#C9BFAF]">/</span>
          <span className="text-[#1C1611] font-medium">{product.name}</span>
        </div>
        <span className="text-[11px] text-[#8C6D42] hidden sm:inline">
          {product.volume} Eau de Parfum
        </span>
      </div>

      {/* Main Soft Editorial Product Section */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-x-10 lg:gap-y-5 items-start">
          {/* LEFT TOP: CLEAN SOFT GALLERY */}
          <div className="lg:col-span-6 lg:col-start-1 lg:row-start-1">
            <div className="flex flex-col-reverse sm:flex-row items-start gap-3">
              {/* Thumbnails */}
              {images.length > 1 && (
                <div className="flex sm:flex-col gap-2.5 w-full sm:w-[76px] shrink-0 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0">
                  {images.map((img, idx) => (
                    <button
                      key={img.src}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      className={`relative w-16 h-16 sm:w-[76px] sm:h-[76px] shrink-0 rounded-xl overflow-hidden border transition-all duration-200 cursor-pointer ${
                        activeImageIndex === idx
                          ? 'border-[#1C1611] opacity-100 shadow-sm'
                          : 'border-[#E8DFD2] opacity-65 hover:opacity-100'
                      }`}
                      aria-label={`View image ${idx + 1}`}
                    >
                      <Image
                        src={img.src}
                        alt={img.alt}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Hero Product Image */}
              <div className="relative w-full flex-1 aspect-square max-h-[480px] bg-[#F4EEE4] border border-[#EAE1D3] rounded-2xl overflow-hidden group">
                <Image
                  key={images[activeImageIndex]?.src || primaryImage}
                  src={images[activeImageIndex]?.src || primaryImage}
                  alt={images[activeImageIndex]?.alt || product.name}
                  fill
                  sizes="(max-width: 768px) 100vw, 540px"
                  className="object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                  priority
                />

                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrevImage}
                      className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#FAF7F2]/85 backdrop-blur-sm border border-[#E6DDD0] text-[#1C1611] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      aria-label="Previous image"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNextImage}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#FAF7F2]/85 backdrop-blur-sm border border-[#E6DDD0] text-[#1C1611] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      aria-label="Next image"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT: MINIMAL SOFT WARM PURCHASE FLOW */}
          <div className="lg:col-span-6 lg:col-start-7 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-20 space-y-5">
            {/* Title & Olfactory Mood */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#8C6D42]">
                <span className="uppercase tracking-[0.2em] font-medium">
                  {product.collection} · {product.category}
                </span>
                <span>{product.volume} EDP</span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-serif font-medium tracking-wide text-[#1C1611]">
                {product.name}
              </h1>

              <p className="text-sm text-[#5E544A] leading-relaxed font-light max-w-lg">
                {profile.tagline}
              </p>
            </div>

            {/* Price & Stock */}
            <div className="pt-4 border-t border-[#E8DFD2] space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-2xl sm:text-3xl font-serif font-semibold text-[#1C1611]">
                    ₹{fullPrice}
                  </span>
                  {standardPrice > fullPrice && (
                    <>
                      <span className="text-sm text-[#9A8F82] line-through">
                        ₹{standardPrice}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#F2ECE1] text-[#7D613D] font-medium">
                        Save ₹{unitSavings}
                      </span>
                    </>
                  )}
                </div>

                {canOrder ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#4A6B53] font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#538460]" />
                    {product.isPreorder ? 'Pre-Order Open' : 'In Stock'}
                  </span>
                ) : (
                  <span className="text-xs text-amber-800 font-medium">Out of Stock</span>
                )}
              </div>

              <p className="text-xs text-[#7D7165]">
                Inclusive of all taxes · Complimentary pan-India shipping
              </p>
            </div>

            {/* Normal Clean Purchase Box */}
            {canOrder ? (
              <div className="bg-[#FDFBF8] border border-[#EAE1D3] rounded-2xl p-5 sm:p-6 space-y-4">
                {/* Quantity Selector Row */}
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs uppercase tracking-wider text-[#5E544A] font-medium block">
                      Quantity
                    </span>
                    <span className="text-[11px] text-[#8C8073]">{product.volume} Eau de Parfum</span>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="inline-flex items-center border border-[#DDD3C3] rounded-xl bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        disabled={quantity <= 1}
                        className="w-9 h-9 flex items-center justify-center text-[#1C1611] hover:bg-[#FAF7F2] disabled:opacity-35 transition-colors cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center text-sm font-medium text-[#1C1611]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity(Math.min(maxOrderQty, quantity + 1))}
                        disabled={quantity >= maxOrderQty}
                        className="w-9 h-9 flex items-center justify-center text-[#1C1611] hover:bg-[#FAF7F2] disabled:opacity-35 transition-colors cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Buy Now & Add to Bag Buttons */}
                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleBuyNow}
                    className="w-full h-12 rounded-xl bg-[#1C1611] hover:bg-[#7D613D] active:scale-[0.99] text-[#FAF7F2] text-xs uppercase tracking-[0.2em] font-medium flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer"
                  >
                    <span>Buy Now · ₹{totalFull}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleAddToCart}
                    className="w-full h-11 rounded-xl bg-[#F5EFE6] hover:bg-[#ECE2D3] active:scale-[0.99] text-[#1C1611] border border-[#E2D8C9] text-xs uppercase tracking-[0.16em] font-medium flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer"
                  >
                    {isAdded ? (
                      <>
                        <Check className="w-4 h-4 text-[#4A6B53]" />
                        <span>Added to Bag · ₹{totalFull}</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4 text-[#8C6D42]" />
                        <span>Add to Bag · ₹{totalFull}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="pt-2 border-t border-[#EDE6DA] space-y-2 text-center">
                  <span className="text-[10px] uppercase tracking-[0.18em] text-[#8C8073] block">
                    Or Quick Pay via Razorpay
                  </span>
                  <RazorpayPaymentButton buttonId="pl_UGmBLnT5HXFufw" />
                </div>

                <p className="text-[11px] text-[#7D7165] text-center pt-1">
                  UPI, Cards &amp; NetBanking secured by Razorpay · Dispatched in 24 hours
                </p>
              </div>
            ) : (
              <form onSubmit={handleNotifySubmit} className="bg-[#FDFBF8] border border-[#EAE1D3] rounded-2xl p-5 space-y-3">
                <p className="text-xs font-medium text-[#1C1611] flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-[#8C6D42]" />
                  <span>Notify me when back in stock</span>
                </p>
                <input
                  type="email"
                  required
                  value={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.value)}
                  placeholder="Email address"
                  className="w-full bg-white border border-[#DDD3C3] rounded-xl px-3.5 py-2.5 text-xs text-[#1C1611]"
                />
                <input
                  type="tel"
                  value={notifyPhone}
                  onChange={(e) => setNotifyPhone(e.target.value)}
                  placeholder="Optional +91 mobile number"
                  className="w-full bg-white border border-[#DDD3C3] rounded-xl px-3.5 py-2.5 text-xs text-[#1C1611]"
                />
                <button
                  type="submit"
                  disabled={notifyLoading}
                  className="w-full h-11 rounded-xl bg-[#1C1611] hover:bg-[#7D613D] text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {notifyLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bell className="w-3.5 h-3.5" />}
                  <span>{notifyLoading ? 'Saving...' : 'Notify Me'}</span>
                </button>
                {notifyResult && (
                  <p className={`text-xs flex items-center gap-1.5 ${notifyResult.ok ? 'text-[#4A6B53]' : 'text-red-700'}`}>
                    {notifyResult.ok && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                    <span>{notifyResult.msg}</span>
                  </p>
                )}
              </form>
            )}

            {/* Minimal Quiet Longevity & Oil Concentration Row */}
            <div className="pt-2">
              <div className="grid grid-cols-3 divide-x divide-[#E8DFD2] bg-[#F6F0E6]/70 border border-[#EAE1D3] rounded-2xl py-3.5 text-center">
                <div className="px-2 space-y-1">
                  <Droplets className="w-4 h-4 text-[#8C6D42] mx-auto" />
                  <p className="text-xs font-medium text-[#1C1611]">20% Pure Oil</p>
                  <p className="text-[10px] text-[#7D7165]">Eau de Parfum</p>
                </div>
                <div className="px-2 space-y-1">
                  <Clock className="w-4 h-4 text-[#8C6D42] mx-auto" />
                  <p className="text-xs font-medium text-[#1C1611]">8–10 Hours</p>
                  <p className="text-[10px] text-[#7D7165]">Skin Longevity</p>
                </div>
                <div className="px-2 space-y-1">
                  <Sun className="w-4 h-4 text-[#8C6D42] mx-auto" />
                  <p className="text-xs font-medium text-[#1C1611]">Indian Weather</p>
                  <p className="text-[10px] text-[#7D7165]">All-Season Fit</p>
                </div>
              </div>
            </div>
          </div>

          {/* LEFT BOTTOM (Directly Under Photo): MINIMAL NOTES, MOODS & DETAILS */}
          <section className="lg:col-span-6 lg:col-start-1 lg:row-start-2 pt-1 space-y-4">
            <div className="inline-flex items-center p-1 bg-[#F3ECE1] rounded-xl border border-[#E6DDD0] text-xs font-medium">
              <button
                type="button"
                onClick={() => setActiveTab('notes')}
                className={`px-4 py-1.5 rounded-lg transition-all duration-200 cursor-pointer ${
                  activeTab === 'notes'
                    ? 'bg-[#1C1611] text-[#FAF7F2] shadow-sm'
                    : 'text-[#5E544A] hover:text-[#1C1611]'
                }`}
              >
                Notes
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('experience')}
                className={`px-4 py-1.5 rounded-lg transition-all duration-200 cursor-pointer ${
                  activeTab === 'experience'
                    ? 'bg-[#1C1611] text-[#FAF7F2] shadow-sm'
                    : 'text-[#5E544A] hover:text-[#1C1611]'
                }`}
              >
                Moods
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('details')}
                className={`px-4 py-1.5 rounded-lg transition-all duration-200 cursor-pointer ${
                  activeTab === 'details'
                    ? 'bg-[#1C1611] text-[#FAF7F2] shadow-sm'
                    : 'text-[#5E544A] hover:text-[#1C1611]'
                }`}
              >
                Details
              </button>
            </div>

            {activeTab === 'notes' && (
              <div className="bg-[#FDFBF8] border border-[#EAE1D3] rounded-2xl p-5 sm:p-6 space-y-3 animate-fade-in">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[#8C6D42] block">
                    Fragrance Pyramid
                  </span>
                  <h3 className="text-lg sm:text-xl font-serif text-[#1C1611] mt-0.5">
                    The Notes
                  </h3>
                </div>

                <div className="divide-y divide-[#EFE8DC] font-serif text-sm sm:text-base">
                  <div className="flex items-baseline gap-4 py-2.5">
                    <span className="text-[11px] uppercase tracking-widest text-[#8C6D42] w-24 shrink-0 font-sans">
                      Top Note
                    </span>
                    <span className="text-[#1C1611]">{profile.notes.top}</span>
                  </div>
                  <div className="flex items-baseline gap-4 py-2.5">
                    <span className="text-[11px] uppercase tracking-widest text-[#8C6D42] w-24 shrink-0 font-sans">
                      Heart Note
                    </span>
                    <span className="text-[#1C1611]">{profile.notes.heart}</span>
                  </div>
                  <div className="flex items-baseline gap-4 py-2.5">
                    <span className="text-[11px] uppercase tracking-widest text-[#8C6D42] w-24 shrink-0 font-sans">
                      Base Note
                    </span>
                    <span className="text-[#1C1611]">{profile.notes.base}</span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'experience' && moodSlides.length > 0 && (
              <div className="bg-[#FDFBF8] border border-[#EAE1D3] rounded-2xl p-4 sm:p-5 space-y-4 animate-fade-in">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-5">
                    <div className="bg-white border border-[#EAE1D3] rounded-xl overflow-hidden">
                      <div className="p-2 border-b border-[#EFE8DC] flex items-center justify-between bg-[#FAF7F2]">
                        <div className="flex items-center space-x-2 min-w-0">
                          <div className="relative w-5 h-5 rounded-full border border-[#8C6D42] overflow-hidden bg-[#1C1611] p-0.5 shrink-0">
                            <Image
                              src="/brand/valcura-emblem-dark.png"
                              alt="VALCURA Emblem"
                              fill
                              sizes="20px"
                              className="object-contain p-0.5 invert"
                            />
                          </div>
                          <span className="text-[11px] font-medium text-[#1C1611] truncate">valcura__</span>
                        </div>

                        <div className="flex items-center space-x-1 shrink-0">
                          <button
                            type="button"
                            onClick={handlePrevMood}
                            className="w-5 h-5 rounded-full bg-white border border-[#DED4C6] text-[#1C1611] flex items-center justify-center cursor-pointer"
                            aria-label="Previous mood slide"
                          >
                            <ChevronLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={handleNextMood}
                            className="w-5 h-5 rounded-full bg-white border border-[#DED4C6] text-[#1C1611] flex items-center justify-center cursor-pointer"
                            aria-label="Next mood slide"
                          >
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="relative aspect-square w-full bg-[#1C1611] overflow-hidden">
                        <Image
                          key={moodSlides[activeMoodIndex].slug}
                          src={moodSlides[activeMoodIndex].image}
                          alt={moodSlides[activeMoodIndex].title}
                          fill
                          sizes="(max-width: 640px) 100vw, 40vw"
                          className="object-cover transition-opacity duration-500"
                        />
                      </div>

                      <div className="p-2 bg-white flex items-center justify-between text-[#1C1611] border-t border-[#EFE8DC]">
                        <div className="flex items-center space-x-2.5">
                          <button
                            type="button"
                            onClick={() => setIsLiked(!isLiked)}
                            className={`transition-colors cursor-pointer ${isLiked ? 'text-rose-600' : 'hover:text-[#8C6D42]'}`}
                            aria-label="Like"
                          >
                            <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-rose-600' : ''}`} />
                          </button>
                          <Link href={`/moods/${moodSlides[activeMoodIndex].slug}`} aria-label="Explore mood">
                            <MessageCircle className="w-3.5 h-3.5 hover:text-[#8C6D42]" />
                          </Link>
                          <button
                            type="button"
                            onClick={handleShare}
                            aria-label="Share"
                            className="cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5 hover:text-[#8C6D42]" />
                          </button>
                          {shareFeedback && (
                            <span className="text-[10px] text-[#4A6B53]">Copied</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsSaved(!isSaved)}
                          className={`transition-colors cursor-pointer ${isSaved ? 'text-[#8C6D42]' : 'hover:text-[#8C6D42]'}`}
                          aria-label="Save"
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-[#8C6D42]' : ''}`} />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="sm:col-span-7 space-y-2.5">
                    <span className="text-[10px] uppercase tracking-[0.2em] text-[#8C6D42] block">
                      {moodSlides[activeMoodIndex].tag}
                    </span>
                    <h4 className="text-xl font-serif text-[#1C1611]">
                      {moodSlides[activeMoodIndex].title}
                    </h4>
                    <p className="text-xs font-serif italic text-[#5E544A] leading-relaxed">
                      &ldquo;{moodSlides[activeMoodIndex].desc}&rdquo;
                    </p>

                    <div className="grid grid-cols-5 gap-1.5 pt-1">
                      {moodSlides.map((m, idx) => (
                        <button
                          key={m.slug}
                          type="button"
                          onClick={() => setActiveMoodIndex(idx)}
                          className={`relative aspect-square rounded-lg overflow-hidden border transition-all cursor-pointer ${
                            activeMoodIndex === idx
                              ? 'border-[#1C1611] opacity-100'
                              : 'border-[#E6DDD0] opacity-60 hover:opacity-100'
                          }`}
                          aria-label={`Select ${m.title}`}
                        >
                          <Image
                            src={m.image}
                            alt={m.title}
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        </button>
                      ))}
                    </div>

                    <div className="pt-1">
                      <Link
                        href={`/moods/${moodSlides[activeMoodIndex].slug}`}
                        className="inline-flex items-center space-x-1.5 bg-[#1C1611] hover:bg-[#7D613D] text-[#FAF7F2] py-2 px-4 rounded-xl text-[11px] uppercase tracking-wider font-medium transition-colors"
                      >
                        <span>Explore Mood</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'details' && (
              <div className="bg-[#FDFBF8] border border-[#EAE1D3] rounded-2xl p-5 sm:p-6 space-y-3 animate-fade-in">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[#8C6D42] block">
                    Formulation
                  </span>
                  <h3 className="text-lg sm:text-xl font-serif text-[#1C1611] mt-0.5">
                    Details
                  </h3>
                </div>

                <ul className="space-y-2.5 text-xs text-[#5E544A] leading-relaxed">
                  <li className="flex items-center space-x-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#8C6D42] shrink-0" />
                    <span><strong className="text-[#1C1611] font-medium">{product.volume} Eau de Parfum</strong> formulated at a 20% pure fragrance oil concentration.</span>
                  </li>
                  <li className="flex items-center space-x-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#8C6D42] shrink-0" />
                    <span><strong className="text-[#1C1611] font-medium">8–10 Hours longevity</strong> on skin and up to 12+ hours subtly lingering on fabrics.</span>
                  </li>
                  <li className="flex items-center space-x-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#8C6D42] shrink-0" />
                    <span>{profile.sillageDetail}</span>
                  </li>
                  <li className="flex items-center space-x-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#8C6D42] shrink-0" />
                    <span><strong className="text-[#1C1611] font-medium">Complimentary insured shipping</strong> across India with 24-hour free cancellation before dispatch.</span>
                  </li>
                </ul>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
