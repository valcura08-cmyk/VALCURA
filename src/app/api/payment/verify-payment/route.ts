import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import { getDb, saveDb, Order } from '@/lib/db';
import { syncOrderToCloud, getOrderFromCloud, getOrdersFromCloud } from '@/lib/cloudDb';
import {
  checkRateLimit,
  createOrderAccessToken,
  getClientIp,
  sanitizeString,
  verifyHexSignature,
  verifySameOrigin,
} from '@/lib/security';

export const dynamic = 'force-dynamic';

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

  try {
    const body = await req.json();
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

    // Check that this razorpay_payment_id hasn't been used on a different order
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

    // 5. Server-to-Server Razorpay Payment API Verification (Amount, Currency & Status)
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const paymentDetails = await razorpay.payments.fetch(razorpay_payment_id);

    const expectedRupees =
      paymentPurpose === 'balance'
        ? Number(order.remainingBalance)
        : Number(order.amountPaidToday);
    const expectedPaise = Math.round(expectedRupees * 100);

    if (
      paymentDetails.order_id !== razorpay_order_id ||
      paymentDetails.currency !== 'INR' ||
      Number(paymentDetails.amount) !== expectedPaise ||
      (paymentDetails.status !== 'captured' && paymentDetails.status !== 'authorized')
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Payment amount or bank status could not be verified with Razorpay.',
        },
        { status: 400 }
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
      note: `Official payment captured via ${methodLabel}. Payment ID: ${razorpay_payment_id}, Order ID: ${razorpay_order_id}.`,
    });

    const index = db.orders.findIndex((o) => o.id === order!.id);
    if (index >= 0) {
      db.orders[index] = order;
    } else {
      db.orders.unshift(order);
    }
    saveDb(db);

    await syncOrderToCloud(order);

    return NextResponse.json({
      success: true,
      verified: true,
      orderId: order.id,
      orderToken,
      paymentId: razorpay_payment_id,
      redirectUrl: `/order-confirmation/${order.id}?token=${encodeURIComponent(orderToken)}`,
    });
  } catch (err: any) {
    console.error('Verify official payment error:', err);
    return NextResponse.json(
      {
        success: false,
        error: err.message || 'Server error while verifying official payment.',
      },
      { status: 500 }
    );
  }
}
