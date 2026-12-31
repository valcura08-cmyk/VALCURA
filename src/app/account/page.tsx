'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Package,
  ArrowRight,
  CheckCircle2,
  LogOut,
  RefreshCw,
  ShoppingBag,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';

export default function AccountPage() {
  const {
    user,
    orders,
    isLoadingOrders,
    loginWithEmail,
    logout,
    updateProfile,
    refreshOrders,
    openAuthModal,
  } = useAuth();

  const { addToCart } = useCart();

  const [activeTab, setActiveTab] = useState<'orders' | 'profile' | 'lookup'>('orders');

  // Order lookup state
  const [lookupId, setLookupId] = useState('');
  const [lookupVerify, setLookupVerify] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupOrder, setLookupOrder] = useState<any>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  // Profile edit state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    address: user?.address || '',
    city: user?.city || '',
    state: user?.state || '',
    pincode: user?.pincode || '',
  });

  const [profileSavedMsg, setProfileSavedMsg] = useState(false);

  // Email login state for non-logged-in view
  const [emailInput, setEmailInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupId.trim() || !lookupVerify.trim()) {
      setLookupError('Please enter both your Order Reference ID and the Email or Mobile Number used at checkout.');
      return;
    }

    setLookupLoading(true);
    setLookupError(null);
    setLookupOrder(null);

    try {
      const cleanId = lookupId.trim().toUpperCase();
      const res = await fetch(
        `/api/orders/${encodeURIComponent(cleanId)}?verify=${encodeURIComponent(lookupVerify.trim())}`
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Order not found. Please verify your Order ID and Email/Mobile.');
      }
      setLookupOrder(data);
    } catch (err: any) {
      setLookupError(err.message || 'Unable to locate order.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile(profileForm);
    setIsEditingProfile(false);
    setProfileSavedMsg(true);
    setTimeout(() => setProfileSavedMsg(false), 3000);
  };

  const handleInlineEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    setLoginError(null);
    if (passwordInput.length < 6) {
      setLoginError('Please enter a password of at least 6 characters.');
      return;
    }
    setLoginLoading(true);
    try {
      await loginWithEmail(emailInput, nameInput || emailInput.split('@')[0], phoneInput, passwordInput, 'signin');
    } catch (err: any) {
      setLoginError(err.message || 'Invalid email or password.');
    } finally {
      setLoginLoading(false);
    }
  };

  const getProductImage = (productId: string) => {
    if (productId === 'cacao-citrine') return '/products/cacao-citrine-1-v5.jpg';
    if (productId === 'scarlet-passage') return '/products/scarlet-passage.jpg';
    if (productId === 'velvet-meridian') return '/products/velvet-meridian-teaser.jpg';
    if (productId === 'silken-sambac') return '/products/silken-sambac-teaser.jpg';
    return '/products/roasted-zest-teaser.jpg';
  };

  const handleReorder = (item: {
    productId: string;
    productName?: string;
    category?: string;
  }) => {
    const pid = item.productId || 'cacao-citrine';
    const cleanName =
      item.productName ||
      (pid === 'scarlet-passage' ? 'Scarlet Passage' : 'Cacao Citrine');
    const cleanCategory = item.category?.split('|')[0]?.trim() || 'Unisex';
    addToCart({
      productId: pid,
      name: cleanName,
      slug: pid,
      image: getProductImage(pid),
      category: cleanCategory,
      volume: '50 ML',
      paymentPlan: 'standard_full',
      standardUnitPrice: 599,
      fullUnitPrice: 499,
      quantity: 1,
    });
  };

  // IF USER IS NOT LOGGED IN — Show Elegant Login Portal
  if (!user) {
    return (
      <div className="bg-[#FAF7F2] text-[#110D09] min-h-screen pb-24">
        <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-[#F5EFE6] border-b border-[#E8DFD3] text-center">
          <div className="max-w-2xl mx-auto space-y-3">
            <span className="text-[10px] tracking-luxury uppercase text-[#8C6D42] font-mono font-bold block">
              VALCURA Client Portal
            </span>
            <h1 className="text-3xl sm:text-5xl font-serif font-bold tracking-wide uppercase text-[#110D09]">
              Account & Order History
            </h1>
            <p className="text-xs sm:text-sm text-[#110D09]/75 font-light max-w-lg mx-auto leading-relaxed">
              Sign in with your VALCURA email account or verify a guest order to view shipment updates and saved addresses.
            </p>
          </div>
        </section>

        <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            
            {/* Left: Sign In / Create Account Box */}
            <div className="md:col-span-7 bg-white border border-[#E8DFD3] p-6 sm:p-8 shadow-sm space-y-6">
              <div className="space-y-1">
                <span className="text-[10px] font-mono uppercase text-[#8C6D42] tracking-wider font-semibold block">
                  Client Authentication
                </span>
                <h2 className="text-xl sm:text-2xl font-serif font-bold uppercase text-[#110D09]">
                  Sign In Or Register
                </h2>
                <p className="text-xs text-[#110D09]/65 font-light">
                  Your running VALCURA account and order history will be immediately loaded.
                </p>
              </div>

              {loginError && (
                <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700">
                  {loginError}
                </div>
              )}

              {/* Email Form */}
              <form onSubmit={handleInlineEmailLogin} className="space-y-3.5">
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#110D09]/75 mb-1">
                    Your Name
                  </label>
                  <input
                    type="text"
                    placeholder="Enter your name"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-full bg-[#FAF8F5] border border-[#D5CDC2] px-3.5 py-2.5 text-xs text-[#110D09] focus:outline-none focus:border-[#110D09]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#110D09]/75 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="your.email@domain.com"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="w-full bg-[#FAF8F5] border border-[#D5CDC2] px-3.5 py-2.5 text-xs text-[#110D09] focus:outline-none focus:border-[#110D09]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#110D09]/75 mb-1">
                    10-Digit Mobile (If Verifying Existing Orders)
                  </label>
                  <input
                    type="tel"
                    placeholder="9876543210"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="w-full bg-[#FAF8F5] border border-[#D5CDC2] px-3.5 py-2.5 text-xs text-[#110D09] focus:outline-none focus:border-[#110D09]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#110D09]/75 mb-1">
                    Password *
                  </label>
                  <input
                    type="password"
                    required
                    placeholder="Minimum 6 characters"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    className="w-full bg-[#FAF8F5] border border-[#D5CDC2] px-3.5 py-2.5 text-xs text-[#110D09] focus:outline-none focus:border-[#110D09]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full btn-luxury-primary py-3 text-xs font-serif font-bold uppercase tracking-[0.2em] flex items-center justify-center space-x-2 shadow-sm"
                >
                  <span>{loginLoading ? 'Opening Account...' : 'Sign In To Account'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>

              <div className="pt-2 border-t border-[#E8DFD3] text-center">
                <button
                  type="button"
                  onClick={() => openAuthModal('signup')}
                  className="text-[11px] font-mono uppercase tracking-wider text-[#8C6D42] hover:text-[#110D09] underline"
                >
                  New to VALCURA? Create Account →
                </button>
              </div>
            </div>

            {/* Right: Guest Order Lookup */}
            <div className="md:col-span-5 bg-[#FAF6EE] border border-[#E8DFD3] p-6 sm:p-7 space-y-5">
              <div className="space-y-1">
                <span className="text-[10px] tracking-luxury uppercase text-[#8C6D42] font-mono font-bold block">
                  Quick Tracking
                </span>
                <h3 className="text-lg font-serif font-bold uppercase text-[#110D09]">
                  Lookup Guest Order
                </h3>
                <p className="text-xs text-[#110D09]/70 font-light">
                  If you ordered without an account, enter your reference (e.g., VAL-ORD-849201) to view status.
                </p>
              </div>

              <form onSubmit={handleLookup} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Order ID (e.g. VAL-ORD-XXXXXX)"
                  value={lookupId}
                  onChange={(e) => setLookupId(e.target.value)}
                  className="w-full bg-white border border-[#D5CDC2] p-3 text-xs uppercase font-mono tracking-wider text-[#110D09] focus:outline-none focus:border-[#110D09]"
                />
                <input
                  type="text"
                  required
                  placeholder="Checkout Email or 10-digit Mobile"
                  value={lookupVerify}
                  onChange={(e) => setLookupVerify(e.target.value)}
                  className="w-full bg-white border border-[#D5CDC2] p-3 text-xs font-mono text-[#110D09] focus:outline-none focus:border-[#110D09]"
                />
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="w-full py-2.5 bg-[#110D09] text-white text-xs font-serif font-bold uppercase tracking-[0.18em] hover:bg-[#2A1F16] transition-colors"
                >
                  {lookupLoading ? 'Verifying...' : 'Track Order'}
                </button>
              </form>

              {lookupError && (
                <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700">
                  {lookupError}
                </div>
              )}

              {lookupOrder && (
                <div className="p-4 bg-white border border-[#110D09] space-y-2 text-xs">
                  <div className="flex items-center justify-between font-mono font-bold">
                    <span>{lookupOrder.id}</span>
                    <span className="text-emerald-800 bg-emerald-50 px-2 py-0.5 border border-emerald-200">
                      {lookupOrder.orderStatus}
                    </span>
                  </div>
                  <p className="text-[#110D09]/70">
                    Ordered by: <span className="font-semibold text-[#110D09]">{lookupOrder.customer.fullName}</span>
                  </p>
                  <p className="text-[#110D09]/70">
                    Total: <span className="font-semibold text-[#110D09]">₹{lookupOrder.totalOrderValue}</span>
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    );
  }

  // IF USER IS LOGGED IN — Rich Running Account Portal
  return (
    <div className="bg-[#FAF7F2] text-[#110D09] min-h-screen pb-24">
      {/* Account Header Banner */}
      <section className="py-14 sm:py-16 px-4 sm:px-6 lg:px-8 bg-[#F5EFE6] border-b border-[#E8DFD3]">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center space-x-4">
            <div className="w-14 h-14 rounded-full bg-[#110D09] text-[#FAF7F2] font-serif font-bold text-xl flex items-center justify-center border-2 border-[#8C6D42]">
              {user.fullName ? user.fullName.charAt(0).toUpperCase() : 'V'}
            </div>
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8C6D42] font-bold">
                  Running Account • {user.provider.toUpperCase()} Verified
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-serif font-bold uppercase tracking-wide text-[#110D09]">
                {user.fullName}
              </h1>
              <p className="text-xs text-[#110D09]/70 font-mono">
                {user.email} · Member Since {user.memberSince}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={refreshOrders}
              className="px-3.5 py-2 bg-white border border-[#D5CDC2] hover:border-[#110D09] text-xs font-mono text-[#110D09] flex items-center space-x-1.5 transition-colors"
              title="Refresh order history"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingOrders ? 'animate-spin' : ''}`} />
              <span>Sync Orders</span>
            </button>

            <button
              type="button"
              onClick={logout}
              className="px-3.5 py-2 bg-[#110D09] text-white hover:bg-[#2A1F16] text-xs font-serif font-bold uppercase tracking-wider flex items-center space-x-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </section>

      {/* Account Navigation Tabs */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        <div className="border-b border-[#E8DFD3] flex space-x-8">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`pb-4 text-xs sm:text-sm font-serif font-bold uppercase tracking-[0.2em] transition-colors relative ${
              activeTab === 'orders'
                ? 'text-[#110D09]'
                : 'text-[#110D09]/40 hover:text-[#110D09]'
            }`}
          >
            <span>My Orders ({orders.length})</span>
            {activeTab === 'orders' && (
              <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#110D09]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`pb-4 text-xs sm:text-sm font-serif font-bold uppercase tracking-[0.2em] transition-colors relative ${
              activeTab === 'profile'
                ? 'text-[#110D09]'
                : 'text-[#110D09]/40 hover:text-[#110D09]'
            }`}
          >
            <span>Saved Details & Address</span>
            {activeTab === 'profile' && (
              <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#110D09]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('lookup')}
            className={`pb-4 text-xs sm:text-sm font-serif font-bold uppercase tracking-[0.2em] transition-colors relative ${
              activeTab === 'lookup'
                ? 'text-[#110D09]'
                : 'text-[#110D09]/40 hover:text-[#110D09]'
            }`}
          >
            <span>Track Guest Order</span>
            {activeTab === 'lookup' && (
              <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#110D09]" />
            )}
          </button>
        </div>

        {/* TAB 1: OLD PRODUCT ORDERS & ORDER HISTORY */}
        {activeTab === 'orders' && (
          <div className="py-8 space-y-6 animate-fade-in">
            {orders.length === 0 ? (
              <div className="bg-white border border-[#E8DFD3] p-12 text-center space-y-4 max-w-xl mx-auto">
                <Package className="w-10 h-10 text-[#8C6D42] mx-auto opacity-70" />
                <h3 className="text-xl font-serif font-bold uppercase text-[#110D09]">
                  No Orders on File Yet
                </h3>
                <p className="text-xs text-[#110D09]/70 leading-relaxed font-light">
                  Your running account is active and will automatically record every fragrance allocation and purchase you make.
                </p>
                <div className="pt-2">
                  <Link
                    href="/product/cacao-citrine"
                    className="btn-luxury-primary text-xs py-3 px-6 font-serif font-bold uppercase tracking-[0.2em] inline-block"
                  >
                    Explore Cacao Citrine →
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="flex items-center justify-between text-xs font-mono text-[#110D09]/65 pb-2">
                  <span>Displaying {orders.length} Previous Order{orders.length > 1 ? 's' : ''}</span>
                  <span className="text-[#8C6D42] font-semibold">Verified Purchases</span>
                </div>

                {orders.map((order) => {
                  const orderDate = new Date(order.createdAt).toLocaleDateString('en-IN', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  });

                  return (
                    <div
                      key={order.id}
                      className="bg-white border border-[#E8DFD3] shadow-sm hover:border-[#110D09] transition-all overflow-hidden"
                    >
                      {/* Order Card Header */}
                      <div className="bg-[#FAF6EE] p-4 sm:p-5 border-b border-[#E8DFD3] flex flex-wrap items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center space-x-2">
                            <span className="text-[10px] font-mono uppercase text-[#8C6D42] font-bold">
                              Reference ID:
                            </span>
                            <span className="font-mono font-bold text-xs sm:text-sm text-[#110D09]">
                              {order.id}
                            </span>
                          </div>
                          <span className="text-[11px] text-[#110D09]/60 font-mono block">
                            Placed on {orderDate}
                          </span>
                        </div>

                        <div className="flex items-center space-x-3">
                          <span
                            className={`text-[10px] font-mono font-bold uppercase px-2.5 py-1 border ${
                              order.paymentStatus === 'Fully Paid'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-amber-50 text-amber-900 border-amber-200'
                            }`}
                          >
                            {order.orderStatus || order.paymentStatus}
                          </span>
                        </div>
                      </div>

                      {/* Items in this order */}
                      <div className="p-5 sm:p-6 divide-y divide-[#E8DFD3]/70">
                        {order.items.map((item, idx) => (
                          <div
                            key={idx}
                            className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div className="flex items-center space-x-4">
                              <div className="relative w-16 h-16 sm:w-20 sm:h-20 bg-[#F4ECE1] border border-[#E8DFD3] flex-shrink-0 overflow-hidden">
                                <Image
                                  src={getProductImage(item.productId)}
                                  alt={item.productName}
                                  fill
                                  sizes="80px"
                                  className="object-cover"
                                />
                              </div>
                              <div className="space-y-1">
                                <span className="text-[10px] font-mono text-[#8C6D42] uppercase tracking-wider block font-semibold">
                                  {item.category || 'Eau de Parfum • 50 ML'}
                                </span>
                                <h4 className="text-base sm:text-lg font-serif font-bold uppercase text-[#110D09]">
                                  {item.productName}
                                </h4>
                                <span className="text-xs text-[#110D09]/70 font-mono block">
                                  Qty: {item.quantity} · Plan: {item.paymentPlan === 'deposit' ? 'Reservation Deposit' : 'Full Payment'}
                                </span>
                              </div>
                            </div>

                            <div className="text-left sm:text-right space-y-2">
                              <div className="text-sm font-serif font-bold text-[#110D09]">
                                Total: ₹{item.totalItemValue || (item.quantity * 499)}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleReorder(item)}
                                className="inline-flex items-center space-x-1.5 text-[11px] font-mono uppercase tracking-wider text-[#8C6D42] hover:text-[#110D09] font-bold border-b border-[#8C6D42] pb-0.5 transition-colors cursor-pointer"
                              >
                                <ShoppingBag className="w-3 h-3" />
                                <span>Reorder Fragrance</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Order Footer & Shipping Summary */}
                      <div className="bg-[#FAF8F5] p-4 sm:p-5 border-t border-[#E8DFD3] grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono text-[#110D09]/75">
                        <div>
                          <span className="text-[10px] text-[#8C6D42] uppercase font-bold block mb-0.5">
                            Delivered To:
                          </span>
                          <p className="font-semibold text-[#110D09]">{order.customer.fullName}</p>
                          <p className="text-[11px] text-[#110D09]/70">{order.customer.addressLine1 || order.customer.address}</p>
                          {(order.customer.city || order.customer.state || order.customer.pincode) && (
                            <p className="text-[11px] text-[#110D09]/70">
                              {[order.customer.city, order.customer.state].filter(Boolean).join(', ')}
                              {order.customer.pincode ? ` - ${order.customer.pincode}` : ''}
                            </p>
                          )}
                        </div>

                        <div>
                          <span className="text-[10px] text-[#8C6D42] uppercase font-bold block mb-0.5">
                            Payment &amp; Tracking:
                          </span>
                          <p className="font-semibold text-[#110D09]">{order.paymentMethod || 'Razorpay Verified'}</p>
                          <p className="text-[11px] text-[#110D09]/70">Amount Paid: ₹{order.amountPaidToday}</p>
                          {order.remainingBalance > 0 && (
                            <p className="text-[11px] text-amber-800 font-bold">Balance Due: ₹{order.remainingBalance}</p>
                          )}
                          {order.trackingNumber && (
                            <p className="text-[11px] text-emerald-800 font-bold mt-1">
                              {order.trackingPartner || 'Courier'}: {order.trackingNumber}
                            </p>
                          )}
                        </div>

                        <div className="flex sm:justify-end items-center gap-2">
                          <Link
                            href={`/order-confirmation/${order.id}`}
                            className="btn-luxury-primary py-2 px-4 text-[11px] uppercase tracking-wider font-bold"
                          >
                            Track &amp; Receipt →
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: SAVED ADDRESS & PROFILE */}
        {activeTab === 'profile' && (
          <div className="py-8 max-w-2xl mx-auto animate-fade-in space-y-6">
            <div className="bg-white border border-[#E8DFD3] p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex items-center justify-between border-b border-[#E8DFD3] pb-4">
                <div>
                  <span className="text-[10px] font-mono uppercase text-[#8C6D42] font-bold block">
                    Account Details
                  </span>
                  <h3 className="text-xl font-serif font-bold uppercase text-[#110D09]">
                    Personal Info & Saved Shipping
                  </h3>
                </div>
                {!isEditingProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileForm({
                        fullName: user.fullName || '',
                        phone: user.phone || '',
                        address: user.address || '',
                        city: user.city || '',
                        state: user.state || '',
                        pincode: user.pincode || '',
                      });
                      setIsEditingProfile(true);
                    }}
                    className="text-xs font-mono uppercase text-[#8C6D42] hover:text-[#110D09] font-bold border-b border-[#8C6D42] pb-0.5"
                  >
                    Edit Details
                  </button>
                )}
              </div>

              {profileSavedMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Profile and shipping details successfully saved!</span>
                </div>
              )}

              {isEditingProfile ? (
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[#110D09]/75 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={profileForm.fullName}
                      onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                      className="w-full bg-[#FAF8F5] border border-[#D5CDC2] p-2.5 text-xs text-[#110D09]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[#110D09]/75 mb-1">
                      Phone Number
                    </label>
                    <input
                      type="text"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                      className="w-full bg-[#FAF8F5] border border-[#D5CDC2] p-2.5 text-xs text-[#110D09]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono uppercase text-[#110D09]/75 mb-1">
                      Delivery Address
                    </label>
                    <input
                      type="text"
                      value={profileForm.address}
                      onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                      className="w-full bg-[#FAF8F5] border border-[#D5CDC2] p-2.5 text-xs text-[#110D09]"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-mono uppercase text-[#110D09]/75 mb-1">City</label>
                      <input
                        type="text"
                        value={profileForm.city}
                        onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                        className="w-full bg-[#FAF8F5] border border-[#D5CDC2] p-2.5 text-xs text-[#110D09]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono uppercase text-[#110D09]/75 mb-1">State</label>
                      <input
                        type="text"
                        value={profileForm.state}
                        onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })}
                        className="w-full bg-[#FAF8F5] border border-[#D5CDC2] p-2.5 text-xs text-[#110D09]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-mono uppercase text-[#110D09]/75 mb-1">Pincode</label>
                      <input
                        type="text"
                        value={profileForm.pincode}
                        onChange={(e) => setProfileForm({ ...profileForm, pincode: e.target.value })}
                        className="w-full bg-[#FAF8F5] border border-[#D5CDC2] p-2.5 text-xs text-[#110D09]"
                      />
                    </div>
                  </div>

                  <div className="flex space-x-3 pt-2">
                    <button
                      type="submit"
                      className="btn-luxury-primary py-2.5 px-5 text-xs font-serif font-bold uppercase tracking-wider"
                    >
                      Save Details
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(false)}
                      className="px-4 py-2.5 border border-[#D5CDC2] text-xs font-mono uppercase"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4 text-xs font-mono">
                  <div className="grid grid-cols-2 gap-4 pb-4 border-b border-[#E8DFD3]">
                    <div>
                      <span className="text-[10px] text-[#8C6D42] uppercase block">Account Holder</span>
                      <span className="font-bold text-[#110D09] text-sm">{user.fullName}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#8C6D42] uppercase block">Email</span>
                      <span className="font-bold text-[#110D09]">{user.email}</span>
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#8C6D42] uppercase block">Saved Shipping Address</span>
                    <p className="font-bold text-[#110D09] text-sm mt-0.5">
                      {user.address || 'No address saved yet. Edit to save your default address.'}
                    </p>
                    {user.city && (
                      <p className="text-[#110D09]/70 mt-0.5">
                        {user.city}, {user.state} - {user.pincode}
                      </p>
                    )}
                    {user.phone && (
                      <p className="text-[#110D09]/70 mt-0.5">Phone: {user.phone}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: TRACK GUEST ORDER */}
        {activeTab === 'lookup' && (
          <div className="py-8 max-w-xl mx-auto animate-fade-in">
            <div className="bg-white border border-[#E8DFD3] p-6 sm:p-8 shadow-sm space-y-5">
              <div className="space-y-1">
                <span className="text-[10px] font-mono uppercase text-[#8C6D42] font-bold block">
                  Reference Search
                </span>
                <h3 className="text-xl font-serif font-bold uppercase text-[#110D09]">
                  Lookup Order by Reference ID
                </h3>
                <p className="text-xs text-[#110D09]/70 font-light">
                  Enter your VALCURA order reference (e.g. VAL-ORD-849201).
                </p>
              </div>

              <form onSubmit={handleLookup} className="space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Order ID (e.g. VAL-ORD-XXXXXX)"
                  value={lookupId}
                  onChange={(e) => setLookupId(e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D5CDC2] p-3 text-xs uppercase font-mono tracking-wider text-[#110D09] focus:outline-none focus:border-[#110D09]"
                />
                <input
                  type="text"
                  required
                  placeholder="Checkout Email or 10-digit Mobile"
                  value={lookupVerify}
                  onChange={(e) => setLookupVerify(e.target.value)}
                  className="w-full bg-[#FAF8F5] border border-[#D5CDC2] p-3 text-xs font-mono text-[#110D09] focus:outline-none focus:border-[#110D09]"
                />
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="w-full btn-luxury-primary py-3 text-xs font-serif font-bold uppercase tracking-[0.2em]"
                >
                  {lookupLoading ? 'Searching...' : 'Find Order Details'}
                </button>
              </form>

              {lookupError && (
                <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700">
                  {lookupError}
                </div>
              )}

              {lookupOrder && (
                <div className="p-5 bg-[#FAF6EE] border border-[#110D09] space-y-3 text-xs font-mono">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-[#110D09]">{lookupOrder.id}</span>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 bg-emerald-100 text-emerald-800">
                      {lookupOrder.orderStatus}
                    </span>
                  </div>
                  <div className="space-y-1 border-t border-[#E8DFD3] pt-2">
                    <p>Recipient: <span className="font-bold text-[#110D09]">{lookupOrder.customer.fullName}</span></p>
                    <p>Total Value: <span className="font-bold text-[#110D09]">₹{lookupOrder.totalOrderValue}</span></p>
                    <p>Date: {new Date(lookupOrder.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
