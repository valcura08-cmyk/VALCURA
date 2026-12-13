import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import { getDb, saveDb, Order } from '@/lib/db';
import {
  getEffectiveProducts,
  syncOrderToCloud,
  syncProductToCloud,
  getOrderFromCloud,
  getOrdersFromCloud,
} from '@/lib/cloudDb';
import { sendOrderConfirmationEmail } from '@/lib/mailer';
import {
  checkRateLimit,
  createOrderAccessToken,
  getClientIp,
  parseJsonBody,
  sanitizeOrderForClient,
  sanitizeString,
  verifyHexSignature,
  verifySameOrigin,
} from '@/lib/security';

export const dynamic = 'force-dynamic';

const activePaymentVerifications = new Set<string>();

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { success: false, error: 'Forbidden: Invalid request origin.' },
      { status: 403 }
    );
  }

  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`rzp_verify:${clientIp}`, 30, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: `Too many verification requests. Wait ${rate.retryAfterSec}s.` },
      { status: 429, headers: { 'Retry-After': `${rate.retryAfterSec}` } }
    );
  }

  let lockedPaymentId = '';
  try {
    const parsedBody = await parseJsonBody(req);
    if (!parsedBody.ok) {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON request payload.' },
        { status: 400 }
      );
    }
    const body = parsedBody.data;
    const razorpay_order_id = sanitizeString(body?.razorpay_order_id, 100);
    const razorpay_payment_id = sanitizeString(body?.razorpay_payment_id, 100);
    const razorpay_signature = sanitizeString(body?.razorpay_signature, 200);
    const valcuraOrderId = sanitizeString(body?.valcuraOrderId, 64);
    const paymentPurpose = body?.paymentPurpose === 'balance' ? 'balance' : 'initial';

    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature ||
      !valcuraOrderId
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Incomplete payment proof received from Razorpay.',
        },
        { status: 400 }
      );
    }

    if (activePaymentVerifications.has(razorpay_payment_id)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Payment verification is already in progress for this transaction.',
        },
        { status: 409 }
      );
    }
    activePaymentVerifications.add(razorpay_payment_id);
    lockedPaymentId = razorpay_payment_id;

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return NextResponse.json(
        {
          success: false,
          error: 'Server payment key is not configured for signature verification.',
        },
        { status: 500 }
      );
    }

    // 1. Constant-time Cryptographic HMAC-SHA256 Signature Verification
    const expectedSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (!verifyHexSignature(razorpay_signature, expectedSignature)) {
      console.error('Razorpay signature verification mismatch for order:', valcuraOrderId);
      return NextResponse.json(
        {
          success: false,
          error: 'Security validation failed: Payment signature mismatch.',
        },
        { status: 400 }
      );
    }

    // 2. Fetch Order from local DB or Supabase cloud
    const db = getDb();
    let order: Order | undefined = db.orders.find((o) => o.id === valcuraOrderId);

    if (!order) {
      const cloudOrder = await getOrderFromCloud(valcuraOrderId);
      if (cloudOrder) {
        order = cloudOrder;
        db.orders.unshift(cloudOrder);
      }
    }

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Order reference not found on server.' },
        { status: 404 }
      );
    }

    if (order.orderStatus === 'Cancelled' || order.paymentStatus === 'Refunded') {
      return NextResponse.json(
        { success: false, error: 'This order is cancelled or refunded and cannot be verified.' },
        { status: 400 }
      );
    }

    // 3. Ensure razorpay_order_id matches the one generated for this VALCURA order
    if (order.razorpayOrderId && order.razorpayOrderId !== razorpay_order_id) {
      return NextResponse.json(
        {
          success: false,
          error: 'Security validation failed: Gateway order reference mismatch.',
        },
        { status: 400 }
      );
    }

    // 4. Idempotency & Replay Protection
    const orderToken = createOrderAccessToken(order.id);
    if (
      order.paymentStatus === 'Fully Paid' &&
      (order.paymentTransactionId === razorpay_payment_id ||
        order.balanceTransactionId === razorpay_payment_id)
    ) {
      return NextResponse.json({
        success: true,
        verified: true,
        orderId: order.id,
        orderToken,
        paymentId: razorpay_payment_id,
        redirectUrl: `/order-confirmation/${order.id}?token=${encodeURIComponent(orderToken)}`,
      });
    }

    const duplicateLocal = db.orders.find(
      (o) =>
        o.id !== order!.id &&
        (o.paymentTransactionId === razorpay_payment_id ||
          o.balanceTransactionId === razorpay_payment_id)
    );
    if (duplicateLocal) {
      return NextResponse.json(
        {
          success: false,
          error: 'Security alert: This payment ID has already been applied to another order.',
        },
        { status: 409 }
      );
    }

    try {
      const cloudOrders = await getOrdersFromCloud();
      const duplicateCloud = cloudOrders.find(
        (o) =>
          o.id !== order!.id &&
          (o.paymentTransactionId === razorpay_payment_id ||
            o.balanceTransactionId === razorpay_payment_id)
      );
      if (duplicateCloud) {
        return NextResponse.json(
          {
            success: false,
            error: 'Security alert: This payment ID is already registered.',
          },
          { status: 409 }
        );
      }
    } catch {
      // Continue if cloud lookup unavailable
    }

    // 5. Server-to-Server Razorpay Payment & Order Verification
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const [rzpOrderDetails, initialPaymentDetails] = await Promise.all([
      razorpay.orders.fetch(razorpay_order_id),
      razorpay.payments.fetch(razorpay_payment_id),
    ]);
    let paymentDetails = initialPaymentDetails;

    const expectedRupees =
      paymentPurpose === 'balance'
        ? Number(order.remainingBalance)
        : Number(order.amountPaidToday);
    const expectedPaise = Math.round(expectedRupees * 100);

    // Cryptographically bind Razorpay order metadata back to this exact VALCURA order
    const boundValcuraOrderId = String(rzpOrderDetails?.notes?.valcuraOrderId || '');
    const boundReceipt = String(rzpOrderDetails?.receipt || '');
    if (
      (boundValcuraOrderId && boundValcuraOrderId !== order.id) ||
      (boundReceipt && boundReceipt !== order.id.slice(0, 40)) ||
      rzpOrderDetails?.currency !== 'INR' ||
      Number(rzpOrderDetails?.amount) !== expectedPaise
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Security validation failed: Gateway order reference does not match this order.',
        },
        { status: 400 }
      );
    }

    // Reject failed, refunded, or incomplete payments immediately and log reason
    if (paymentDetails.status === 'failed' || paymentDetails.status === 'refunded' || paymentDetails.status === 'created') {
      const failureReason =
        paymentDetails.error_description ||
        paymentDetails.error_reason ||
        `Payment status is ${paymentDetails.status}`;

      if (!Array.isArray(order.history)) order.history = [];
      order.history.push({
        status: 'Payment Failed',
        timestamp: new Date().toISOString(),
        note: `Attempted Razorpay payment ${razorpay_payment_id} was not successful (${failureReason}). Order remains unpaid.`,
      });
      const failIdx = db.orders.findIndex((o) => o.id === order!.id);
      if (failIdx >= 0) db.orders[failIdx] = order;
      saveDb(db);
      await syncOrderToCloud(order);

      return NextResponse.json(
        {
          success: false,
          error: `Payment was not completed (${failureReason}). No order has been booked.`,
        },
        { status: 402 }
      );
    }

    // Validate exact order ID, currency, and exact paise amount
    if (
      paymentDetails.order_id !== razorpay_order_id ||
      paymentDetails.currency !== 'INR' ||
      Number(paymentDetails.amount) !== expectedPaise
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Payment amount or currency mismatch detected by Razorpay verification.',
        },
        { status: 400 }
      );
    }

    // If payment is only authorized (not yet captured), capture it immediately on server
    if (paymentDetails.status === 'authorized') {
      try {
        paymentDetails = await razorpay.payments.capture(
          razorpay_payment_id,
          expectedPaise,
          'INR'
        );
      } catch (capErr: any) {
        return NextResponse.json(
          {
            success: false,
            error:
              capErr?.error?.description ||
              'Bank authorization could not be captured. Please retry payment.',
          },
          { status: 402 }
        );
      }
    }

    // Require final status === 'captured' so uncaptured payments NEVER mark an order paid
    if (paymentDetails.status !== 'captured' || !paymentDetails.captured) {
      return NextResponse.json(
        {
          success: false,
          error: 'Payment funds were not captured by the bank. Order remains unpaid.',
        },
        { status: 402 }
      );
    }

    // 6. Mark Order as Fully Paid & Ready for Fulfilment
    const methodLabel = paymentDetails.method
      ? `Razorpay (${paymentDetails.method.toUpperCase()})`
      : 'Razorpay Payment Gateway';

    if (paymentPurpose === 'balance') {
      order.amountPaidToday = order.totalOrderValue;
      order.balancePaidAt = new Date().toISOString();
      order.balanceTransactionId = razorpay_payment_id;
    } else {
      order.paymentTransactionId = razorpay_payment_id;
    }

    order.paymentStatus = 'Fully Paid';
    order.orderStatus = 'Ready for Fulfilment';
    order.remainingBalance = 0;
    order.paymentMethod = methodLabel;
    order.razorpayOrderId = razorpay_order_id;
    order.razorpaySignature = razorpay_signature;

    if (!Array.isArray(order.history)) order.history = [];
    order.history.push({
      status: 'Fully Paid',
      timestamp: new Date().toISOString(),
      note: `Captured ₹${expectedRupees} via ${methodLabel}. Payment ID: ${razorpay_payment_id}, Order ID: ${razorpay_order_id}.`,
    });

    // Decrement tracked inventory for live available (non-preorder) items in both store.json and Supabase
    if (paymentPurpose !== 'balance') {
      const liveProducts = await getEffectiveProducts();
      for (const item of order.items) {
        const liveProd = liveProducts.find((p) => p.id === item.productId);
        if (liveProd && liveProd.isAvailable && !liveProd.isPreorder && liveProd.inventory > 0) {
          liveProd.inventory = Math.max(0, liveProd.inventory - item.quantity);
          if (liveProd.inventory === 0) {
            liveProd.isAvailable = false;
            liveProd.status = 'Out of Stock';
          }
          const prodIdx = db.products.findIndex((p) => p.id === liveProd.id);
          if (prodIdx >= 0) db.products[prodIdx] = liveProd;
          await syncProductToCloud(liveProd);
        }
      }
    }

    const index = db.orders.findIndex((o) => o.id === order!.id);
    if (index >= 0) {
      db.orders[index] = order;
    } else {
      db.orders.unshift(order);
    }
    saveDb(db);

    await syncOrderToCloud(order);
    void sendOrderConfirmationEmail(order).catch(() => {});

    return NextResponse.json({
      success: true,
      verified: true,
      orderId: order.id,
      orderToken,
      order: sanitizeOrderForClient(order),
      paymentId: razorpay_payment_id,
      redirectUrl: `/order-confirmation/${order.id}?token=${encodeURIComponent(orderToken)}`,
    });
  } catch (err: any) {
    console.error('Verify official payment error:', err);
    return NextResponse.json(
      {
        success: false,
        error: 'Server error while verifying official payment.',
      },
      { status: 500 }
    );
  } finally {
    if (lockedPaymentId) {
      activePaymentVerifications.delete(lockedPaymentId);
    }
  }
}
