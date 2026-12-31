import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import Razorpay from 'razorpay';
import { getDb, saveDb, Order } from '@/lib/db';
import { getOrderFromCloud, syncOrderToCloud } from '@/lib/cloudDb';
import {
  checkRateLimit,
  getClientIp,
  parseJsonBody,
  sanitizeString,
  verifyAdminSessionToken,
  verifyCustomerSessionToken,
  verifyOrderAccessToken,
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
  const rate = checkRateLimit(`rzp_create:${clientIp}`, 20, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: `Too many payment attempts. Please wait ${rate.retryAfterSec} seconds.`,
      },
      { status: 429, headers: { 'Retry-After': `${rate.retryAfterSec}` } }
    );
  }

  try {
    const parsedBody = await parseJsonBody(req);
    if (!parsedBody.ok) {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON request payload.' },
        { status: 400 }
      );
    }
    const body = parsedBody.data;
    const valcuraOrderId = sanitizeString(body?.valcuraOrderId || body?.orderId, 64);
    const orderToken = typeof body?.orderToken === 'string' ? body.orderToken.trim() : '';
    const paymentPurpose = body?.paymentPurpose === 'balance' ? 'balance' : 'initial';

    if (!valcuraOrderId) {
      return NextResponse.json(
        { success: false, error: 'Order reference is required to initialize payment.' },
        { status: 400 }
      );
    }

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return NextResponse.json(
        {
          success: false,
          code: 'RAZORPAY_NOT_CONFIGURED',
          error:
            'Razorpay gateway keys are not configured yet on the server. Please add NEXT_PUBLIC_RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
        },
        { status: 503 }
      );
    }

    // Fetch authoritative order from server DB / Supabase
    const db = getDb();
    let order: Order | undefined = db.orders.find((o) => o.id === valcuraOrderId);
    if (!order) {
      order = (await getOrderFromCloud(valcuraOrderId)) || undefined;
      if (order) {
        db.orders.unshift(order);
      }
    }

    if (!order) {
      return NextResponse.json(
        { success: false, error: 'Order not found on server.' },
        { status: 404 }
      );
    }

    // Authorize caller (Order capability token, Admin session, or matching Customer session)
    const cookieStore = cookies();
    const adminAuth = verifyAdminSessionToken(cookieStore.get('valcura_admin_session')?.value);
    const customerAuth = verifyCustomerSessionToken(cookieStore.get('valcura_customer_session')?.value);
    const hasValidToken = verifyOrderAccessToken(order.id, orderToken);
    const isMatchingCustomer =
      customerAuth.valid &&
      customerAuth.email &&
      order.customer?.email?.toLowerCase() === customerAuth.email.toLowerCase();

    if (!hasValidToken && !adminAuth.valid && !isMatchingCustomer) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Valid order session required to initiate payment.' },
        { status: 401 }
      );
    }

    if (order.paymentStatus === 'Fully Paid' || order.orderStatus === 'Cancelled') {
      return NextResponse.json(
        {
          success: false,
          error: `This order cannot be paid (status: ${order.paymentStatus}).`,
        },
        { status: 400 }
      );
    }

    // Strictly compute payable amount on server — NEVER trust client amount
    const payableAmount =
      paymentPurpose === 'balance'
        ? Number(order.remainingBalance)
        : Number(order.amountPaidToday);

    if (!Number.isFinite(payableAmount) || payableAmount <= 0) {
      return NextResponse.json(
        { success: false, error: 'No payable amount remaining on this order.' },
        { status: 400 }
      );
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const rzpOrder = await razorpay.orders.create({
      amount: Math.round(payableAmount * 100), // exact paise from DB
      currency: 'INR',
      receipt: order.id.slice(0, 40),
      notes: {
        valcuraOrderId: order.id,
        paymentPurpose,
        customerName: order.customer.fullName || '',
        customerPhone: order.customer.phone || '',
        customerEmail: order.customer.email || '',
        ...(order.promoCode ? { promoCode: order.promoCode } : {}),
        ...(order.discountAmount ? { discountAmount: `₹${order.discountAmount}` } : {}),
      },
    });

    // Bind Razorpay Order ID to our order so verify-payment can enforce exact match
    order.razorpayOrderId = rzpOrder.id;
    const idx = db.orders.findIndex((o) => o.id === order!.id);
    if (idx >= 0) {
      db.orders[idx] = order;
    } else {
      db.orders.unshift(order);
    }
    saveDb(db);
    await syncOrderToCloud(order);

    return NextResponse.json({
      success: true,
      rzpOrderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      keyId,
    });
  } catch (err: any) {
    console.error('Razorpay create order error:', err);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to initialize Razorpay order.',
      },
      { status: 500 }
    );
  }
}
