import React from 'react';
import Link from 'next/link';
import { cookies } from 'next/headers';
import {
  CheckCircle2,
  Clock,
  ShieldCheck,
  MapPin,
  Mail,
  Sparkles,
  ArrowRight,
  Lock,
} from 'lucide-react';
import { getDb, Order } from '@/lib/db';
import { getOrderFromCloud } from '@/lib/cloudDb';
import {
  sanitizeString,
  verifyAdminSessionToken,
  verifyCustomerSessionToken,
  verifyOrderAccessToken,
} from '@/lib/security';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface Props {
  params: { orderId: string };
  searchParams?: { token?: string };
}

export default async function OrderConfirmationPage({ params, searchParams }: Props) {
  const orderId = sanitizeString(params.orderId, 64);
  const db = getDb();
  let order: Order | undefined = db.orders.find((o) => o.id === orderId);

  if (!order && orderId) {
    try {
      order = (await getOrderFromCloud(orderId)) || undefined;
    } catch (e) {
      console.warn('Could not fetch cloud order in confirmation page:', e);
    }
  }

  const cookieStore = cookies();
  const adminAuth = verifyAdminSessionToken(cookieStore.get('valcura_admin_session')?.value);
  const customerAuth = verifyCustomerSessionToken(cookieStore.get('valcura_customer_session')?.value);
  const hasToken = order ? verifyOrderAccessToken(order.id, searchParams?.token) : false;
  const isOwner =
    Boolean(order) &&
    customerAuth.valid &&
    customerAuth.email &&
    order?.customer?.email?.trim().toLowerCase() === customerAuth.email.toLowerCase();

  const isAuthorized = Boolean(order) && (adminAuth.valid || hasToken || isOwner);

  if (!order || !isAuthorized) {
    return (
      <div className="bg-[#FAF7F2] text-[#110D09] min-h-screen py-20 px-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white border border-[#E8DFD3] rounded-2xl p-8 text-center space-y-4 shadow-md">
          <div className="w-14 h-14 rounded-full bg-[#FAF6EE] border border-[#E8DFD3] mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6 text-[#8C6D42]" />
          </div>
          <span className="text-[10px] tracking-luxury uppercase text-[#8C6D42] font-mono font-bold block">
            Protected Receipt
          </span>
          <h1 className="text-2xl font-serif font-bold uppercase text-[#110D09]">
            {order ? 'Verification Required' : 'Order Not Found'}
          </h1>
          <p className="text-xs text-[#554D45] leading-relaxed">
            {order
              ? 'For your privacy and security, order receipts are protected. Please sign in or verify your email/mobile on the Account tracking page.'
              : `No verified order found for reference ${orderId || 'provided'}.`}
          </p>
          <div className="pt-2 flex flex-col gap-2.5">
            <Link href="/account" className="btn-luxury-primary text-xs">
              Verify &amp; Track Order
            </Link>
            <Link href="/shop" className="btn-luxury-outline text-xs">
              Return to Store
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Strictly block unpaid, failed, cancelled, or refunded orders from showing as "Booked / Paid"
  if (order.paymentStatus !== 'Fully Paid') {
    const isRefunded = order.paymentStatus === 'Refunded';
    const isCancelled = order.paymentStatus === 'Cancelled' || order.orderStatus === 'Cancelled';
    return (
      <div className="bg-[#FAF7F2] text-[#110D09] min-h-screen py-20 px-4 flex items-center justify-center">
        <div className="max-w-md w-full bg-white border border-amber-300 rounded-2xl p-8 text-center space-y-4 shadow-md">
          <div className="w-14 h-14 rounded-full bg-amber-50 border border-amber-300 mx-auto flex items-center justify-center">
            <Clock className="w-6 h-6 text-amber-800" />
          </div>
          <span className="text-[10px] tracking-luxury uppercase text-amber-900 font-mono font-bold block">
            Order #{order.id} • {order.paymentStatus}
          </span>
          <h1 className="text-2xl font-serif font-bold uppercase text-[#110D09]">
            {isRefunded
              ? 'Order Refunded'
              : isCancelled
              ? 'Order Cancelled'
              : 'Payment Not Completed'}
          </h1>
          <p className="text-xs text-[#554D45] leading-relaxed">
            {isRefunded
              ? 'This order has been refunded and is no longer scheduled for dispatch.'
              : isCancelled
              ? 'This order was cancelled and will not be processed.'
              : 'Your payment was not captured by the bank (for example, due to bank decline, timeout, or insufficient balance). Your bottle is not booked until payment succeeds.'}
          </p>
          <div className="pt-2 flex flex-col gap-2.5">
            {!isRefunded && !isCancelled && (
              <Link href="/checkout" className="btn-luxury-primary text-xs">
                Retry Payment Securely
              </Link>
            )}
            <Link href="/account" className="btn-luxury-outline text-xs">
              View Account &amp; Orders
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF8F5] text-[#110D09] min-h-screen pb-24">
      {/* Top Hero Banner */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 border-b border-[#E8E2D8] bg-white text-center">
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="w-20 h-20 rounded-full bg-emerald-50 border-2 border-emerald-500/30 mx-auto flex items-center justify-center shadow-lg">
            <CheckCircle2 className="w-10 h-10 text-emerald-600" />
          </div>

          <span className="text-xs tracking-luxury uppercase text-[#8C6D42] font-mono block font-bold">
            VALCURA • Official Order Confirmation
          </span>

          {/* EXACT REQUESTED HEADINGS */}
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-serif uppercase tracking-wide text-[#110D09] font-bold">
            Your Order is Booked
          </h1>

          <div className="inline-flex items-center space-x-2 px-5 py-2 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-900 font-mono text-xs uppercase tracking-wider font-bold shadow-sm">
            <Clock className="w-4 h-4 text-emerald-700 animate-pulse" />
            <span>You will be notified soon</span>
          </div>

          <p className="text-xs sm:text-sm text-[#110D09]/70 font-mono pt-1">
            Order Reference: <strong className="text-[#110D09] font-bold">{order.id}</strong>
          </p>
        </div>
      </section>

      {/* Main Order Details Card */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14">
        <div className="bg-white border border-[#E8E2D8] rounded-2xl p-6 sm:p-10 shadow-xl space-y-8">
          {/* Notification & Live Allocation Reassurance */}
          <div className="bg-[#FAF8F5] border-2 border-[#8C6D42]/30 rounded-xl p-5 sm:p-7 space-y-4">
            <div className="flex items-start space-x-3.5">
              <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center shrink-0 mt-0.5 border border-emerald-300">
                <ShieldCheck className="w-5 h-5 text-emerald-700" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base sm:text-lg font-serif font-bold text-[#110D09]">
                  Payment Verified • Bottle Reservation Officially Locked
                </h2>
                <p className="text-xs sm:text-sm text-[#554D45] leading-relaxed">
                  Thank you, <strong className="text-[#110D09]">{order.customer.fullName}</strong>. Our Concierge has received your payment confirmation for order <strong className="text-[#110D09]">#{order.id}</strong>. Your handcrafted bottle is locked in our allocation with priority fulfillment status.
                </p>
              </div>
            </div>

            <div className="p-4 bg-white border border-[#E8E2D8] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono">
              <div className="flex items-center space-x-2 text-emerald-800">
                <Sparkles className="w-4 h-4 text-[#8C6D42] shrink-0" />
                <span className="font-bold">Updates sent via Email &amp; Live Account Tracking</span>
              </div>
              <div className="text-[#554D45]">
                Primary contact: <strong className="text-[#110D09]">+91 {order.customer.phone}</strong>
              </div>
            </div>

            {/* 4-Step Live Order Status Tracker */}
            <div className="pt-2">
              <span className="text-[10px] tracking-luxury uppercase text-[#8C6D42] font-mono block font-bold mb-3">
                Order Status Tracker
              </span>
              {(() => {
                const isDelivered = order.isDelivered === true || order.orderStatus === 'Delivered' || order.orderStatus === 'Completed';
                const isShipped = isDelivered || order.orderStatus === 'Shipped' || Boolean(order.trackingNumber);
                return (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs font-mono">
                      <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-900 shadow-sm">
                        <span className="block text-[10px] font-bold text-emerald-700 uppercase">Step 1 • Completed</span>
                        <p className="font-bold mt-0.5">✓ Order Booked</p>
                      </div>
                      <div className={`p-3 rounded-lg border shadow-sm ${isShipped ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-amber-50 border-amber-300 text-amber-900'}`}>
                        <span className={`block text-[10px] font-bold uppercase ${isShipped ? 'text-emerald-700' : 'text-amber-700'}`}>
                          Step 2 • {isShipped ? 'Completed' : 'In Progress'}
                        </span>
                        <p className="font-bold mt-0.5">{isShipped ? '✓ Packed & Sealed' : '⏳ Preparing Dispatch'}</p>
                      </div>
                      <div className={`p-3 rounded-lg border ${isDelivered ? 'bg-emerald-50 border-emerald-300 text-emerald-900 shadow-sm' : isShipped ? 'bg-amber-50 border-amber-300 text-amber-900 shadow-sm' : 'bg-white border-[#E8E2D8] text-[#554D45]'}`}>
                        <span className={`block text-[10px] uppercase ${isDelivered ? 'font-bold text-emerald-700' : isShipped ? 'font-bold text-amber-700' : 'text-[#8C6D42]'}`}>
                          Step 3 • {isDelivered ? 'Completed' : isShipped ? 'In Transit' : 'Upcoming'}
                        </span>
                        <p className="font-medium mt-0.5">{isShipped ? '✓ Dispatched' : '📦 Sealed Dispatch'}</p>
                      </div>
                      <div className={`p-3 rounded-lg border ${isDelivered ? 'bg-emerald-50 border-emerald-300 text-emerald-900 shadow-sm' : 'bg-white border-[#E8E2D8] text-[#554D45]'}`}>
                        <span className={`block text-[10px] uppercase ${isDelivered ? 'font-bold text-emerald-700' : 'text-[#8C6D42]'}`}>
                          Step 4 • {isDelivered ? 'Completed' : 'Upcoming'}
                        </span>
                        <p className="font-medium mt-0.5">{isDelivered ? '✓ Delivered' : '🏠 Doorstep Delivery'}</p>
                      </div>
                    </div>
                    {order.trackingNumber && (
                      <div className="p-3 bg-white border border-[#E8E2D8] rounded-lg text-xs font-mono text-[#110D09]">
                        Courier Tracking: <strong>{order.trackingPartner || 'Express Courier'}</strong> • AWB:{' '}
                        <strong>{order.trackingNumber}</strong>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Reserved Items Table */}
          <div className="space-y-4">
            <h3 className="text-xs tracking-luxury uppercase text-[#8C6D42] font-mono border-b border-[#E8E2D8] pb-2 font-bold">
              Ordered Bottles
            </h3>
            <div className="divide-y divide-[#E8E2D8]">
              {order.items.map((item, idx) => (
                <div key={idx} className="py-4 flex items-center justify-between">
                  <div>
                    <h4 className="text-base sm:text-lg font-serif text-[#110D09] font-bold">
                      {item.productName || 'Cacao Citrine'}
                    </h4>
                    <p className="text-xs text-[#8C6D42] font-mono">
                      {item.category || '50 ML Eau de Parfum'} • Qty: {item.quantity} • ₹{item.unitTotal || 499}/bottle
                    </p>
                  </div>
                  <div className="text-right text-xs font-mono">
                    <p className="text-[#110D09] font-bold text-sm sm:text-base">
                      ₹{item.paidToday || 499}
                    </p>
                    <span className="text-[10px] text-emerald-700 font-bold uppercase">
                      ✓ Paid in Full
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {(() => {
              const itemsSubtotal = order.items.reduce(
                (sum, item) => sum + Number(item.totalItemValue || item.paidToday || 0),
                0
              );
              const discountAmount =
                Number(order.discountAmount) ||
                Math.max(0, itemsSubtotal - Number(order.amountPaidToday || 0));

              return (
                <div className="p-3.5 bg-[#FAF8F5] border border-[#E8E2D8] rounded-xl space-y-2 text-xs font-mono">
                  {discountAmount > 0 && (
                    <>
                      <div className="flex items-center justify-between text-[#554D45]">
                        <span>Items Subtotal:</span>
                        <span>₹{order.subtotalBeforeDiscount || itemsSubtotal}</span>
                      </div>
                      <div className="flex items-center justify-between text-emerald-700 font-semibold">
                        <span>
                          Promo Discount
                          {order.promoCode ? ` (${order.promoCode})` : ''}:
                        </span>
                        <span>-₹{discountAmount}</span>
                      </div>
                      <div className="border-t border-[#E8E2D8]" />
                    </>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-[#554D45]">Total Amount Settled:</span>
                    <strong className="text-emerald-800 font-bold text-sm sm:text-base">
                      ₹{order.amountPaidToday || 499}
                    </strong>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Customer & Shipping Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[#E8E2D8] text-xs">
            <div className="p-4 bg-[#FAF8F5] border border-[#E8E2D8] rounded-xl space-y-2">
              <div className="flex items-center space-x-1.5 text-[10px] tracking-luxury uppercase text-[#8C6D42] font-mono font-bold">
                <MapPin className="w-3.5 h-3.5 text-[#8C6D42]" />
                <span>Delivery Address</span>
              </div>
              <p className="text-[#110D09] font-bold text-sm">{order.customer.fullName}</p>
              <p className="text-[#110D09]/80 font-light leading-relaxed">
                {order.customer.addressLine1 || order.customer.address}
              </p>
              {order.customer.addressLine2 && (
                <p className="text-[#110D09]/80 font-light">{order.customer.addressLine2}</p>
              )}
              {order.customer.landmark && (
                <p className="text-amber-900 font-mono font-medium text-[11px]">
                  Landmark: {order.customer.landmark}
                </p>
              )}
              <p className="text-[#110D09] font-semibold">
                {order.customer.city}, {order.customer.state} — {order.customer.pincode}
              </p>
              <p className="text-[#110D09] font-mono text-[11px] pt-1">
                Mobile: +91 {order.customer.phone}
              </p>
            </div>

            <div className="p-4 bg-[#FAF8F5] border border-[#E8E2D8] rounded-xl space-y-2">
              <div className="flex items-center space-x-1.5 text-[10px] tracking-luxury uppercase text-[#8C6D42] font-mono font-bold">
                <Mail className="w-3.5 h-3.5 text-[#8C6D42]" />
                <span>Notification &amp; Concierge Channel</span>
              </div>
              <p className="text-[#110D09]/80 font-light">
                Updates dispatched to: <strong className="text-[#110D09] font-mono">{order.customer.email}</strong>
              </p>
              <p className="text-[11px] text-[#554D45] leading-relaxed font-light">
                As soon as your bottle is packaged and sealed for courier dispatch, our concierge will notify you with live AWB tracking details via email and SMS.
              </p>
              <div className="pt-2">
                <Link
                  href="/contact"
                  className="inline-flex items-center space-x-2 px-4 py-2.5 bg-[#110D09] hover:bg-[#8C6D42] text-white rounded-xl text-xs font-serif font-bold uppercase tracking-wider transition-colors shadow-sm"
                >
                  <Mail className="w-4 h-4 text-[#DFCBB5]" />
                  <span>Contact Client Concierge</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="pt-4 border-t border-[#E8E2D8] flex flex-col sm:flex-row gap-4">
            <Link
              href="/"
              className="py-3.5 px-6 border border-[#110D09] text-[#110D09] hover:bg-[#110D09] hover:text-white rounded-xl text-xs font-mono uppercase tracking-luxury text-center font-bold transition-all flex-1"
            >
              Return to Homepage
            </Link>
            <Link
              href="/collections/cacaoaveil"
              className="py-3.5 px-6 bg-[#110D09] hover:bg-[#8C6D42] text-white rounded-xl text-xs font-mono uppercase tracking-luxury text-center font-bold transition-all shadow-md flex-1 flex items-center justify-center space-x-2"
            >
              <span>Explore Cacaoaveil Collection</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
