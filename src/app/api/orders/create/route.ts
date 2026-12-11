import { NextRequest, NextResponse } from 'next/server';
import { getDb, saveDb, Order, OrderItem, calculatePreorderPricing } from '@/lib/db';
import { syncOrderToCloud } from '@/lib/cloudDb';
import {
  checkRateLimit,
  createOrderAccessToken,
  generateSecureOrderId,
  getClientIp,
  isValidEmail,
  isValidIndianPhone,
  isValidPincode,
  normalizeIndianPhone,
  sanitizeString,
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
  const rate = checkRateLimit(`order_create:${clientIp}`, 15, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        success: false,
        error: `Too many order requests. Please wait ${rate.retryAfterSec} seconds and try again.`,
      },
      { status: 429, headers: { 'Retry-After': `${rate.retryAfterSec}` } }
    );
  }

  try {
    const body = await req.json();
    const { customer, items } = body;

    const fullName = sanitizeString(customer?.fullName, 100);
    const email = sanitizeString(customer?.email, 254).toLowerCase();
    const rawPhone = sanitizeString(customer?.phone, 20);
    const phone = normalizeIndianPhone(rawPhone);
    const addressLine1 = sanitizeString(customer?.addressLine1 || customer?.address, 250);
    const addressLine2 = sanitizeString(customer?.addressLine2 || '', 200);
    const landmark = sanitizeString(customer?.landmark || '', 150);
    const city = sanitizeString(customer?.city, 100);
    const state = sanitizeString(customer?.state, 100);
    const pincode = sanitizeString(customer?.pincode, 10);

    if (!fullName || fullName.length < 2) {
      return NextResponse.json(
        { success: false, error: 'Please enter your full name (at least 2 characters).' },
        { status: 400 }
      );
    }

    if (!isValidEmail(email)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid email address for your receipt and tracking updates.' },
        { status: 400 }
      );
    }

    if (!isValidIndianPhone(phone)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid 10-digit Indian mobile number.' },
        { status: 400 }
      );
    }

    if (!addressLine1 || addressLine1.length < 5) {
      return NextResponse.json(
        { success: false, error: 'Please enter your complete street address / house number.' },
        { status: 400 }
      );
    }

    if (!city || !state) {
      return NextResponse.json(
        { success: false, error: 'Please select or enter your City and State.' },
        { status: 400 }
      );
    }

    if (!isValidPincode(pincode)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid 6-digit Indian PIN code.' },
        { status: 400 }
      );
    }

    if (!items || !Array.isArray(items) || items.length === 0 || items.length > 10) {
      return NextResponse.json(
        { success: false, error: 'Your bag has no valid items to process.' },
        { status: 400 }
      );
    }

    const db = getDb();
    const orderItems: OrderItem[] = [];
    let overallPaidToday = 0;
    let overallRemainingBalance = 0;
    let overallTotalValue = 0;
    let totalQty = 0;

    for (const item of items) {
      const productId = sanitizeString(item?.productId, 64);
      const product = db.products.find((p) => p.id === productId);

      if (!product || (!product.isPreorder && !product.isAvailable)) {
        return NextResponse.json(
          {
            success: false,
            error: `${product?.name || productId || 'This fragrance'} is currently not open for ordering. Please join the restock notification list.`,
          },
          { status: 400 }
        );
      }

      const requestedQty = Number(item?.quantity);
      if (!Number.isInteger(requestedQty) || requestedQty < 1 || requestedQty > 10) {
        return NextResponse.json(
          { success: false, error: 'Quantity per product must be between 1 and 10.' },
          { status: 400 }
        );
      }

      if (product.isAvailable && !product.isPreorder && product.inventory > 0 && requestedQty > product.inventory) {
        return NextResponse.json(
          {
            success: false,
            error: `Only ${product.inventory} bottle(s) of ${product.name} remaining in this batch.`,
          },
          { status: 400 }
        );
      }

      totalQty += requestedQty;

      // Compute price strictly on server from product catalog
      const serverUnitPrice =
        product.isPreorder
          ? Number(product.fullPrice) || 399
          : Number(product.fullPrice) || Number(product.standardPrice) || 399;

      const calc = calculatePreorderPricing(requestedQty, 'preorder_full');
      const lineTotal = serverUnitPrice * requestedQty;

      orderItems.push({
        productId: product.id,
        productName: product.name,
        category: `${product.category} | ${product.volume}`,
        quantity: requestedQty,
        paymentPlan: 'preorder_full',
        unitDeposit: serverUnitPrice,
        unitBalance: 0,
        unitTotal: serverUnitPrice,
        paidToday: lineTotal,
        remainingBalance: 0,
        totalItemValue: lineTotal || calc.totalPlanPrice,
      });

      overallPaidToday += lineTotal;
      overallTotalValue += lineTotal;
    }

    const orderId = generateSecureOrderId();
    const orderToken = createOrderAccessToken(orderId);

    const fullAddress = [
      addressLine1,
      addressLine2,
      landmark ? `(Landmark: ${landmark})` : '',
      `${city}, ${state} - ${pincode}`,
    ]
      .filter(Boolean)
      .join(', ');

    const newOrder: Order = {
      id: orderId,
      createdAt: new Date().toISOString(),
      customer: {
        fullName,
        email,
        phone,
        address: fullAddress,
        addressLine1,
        addressLine2,
        landmark,
        city,
        state,
        pincode,
      },
      items: orderItems,
      plan: 'preorder_full',
      totalQuantity: totalQty,
      amountPaidToday: overallPaidToday,
      remainingBalance: overallRemainingBalance,
      totalOrderValue: overallTotalValue,
      paymentStatus: 'Payment Pending',
      orderStatus: 'Payment Pending',
      paymentMethod: 'Razorpay (Awaiting Checkout)',
      paymentTransactionId: '',
      availabilityNotified: false,
      history: [
        {
          status: 'Payment Pending',
          timestamp: new Date().toISOString(),
          note: `Order initialized for Razorpay checkout. Payable total: ₹${overallPaidToday}.`,
        },
      ],
    };

    db.orders.unshift(newOrder);
    saveDb(db);

    await syncOrderToCloud(newOrder);

    return NextResponse.json({
      success: true,
      orderId,
      orderToken,
      amountPayableToday: overallPaidToday,
      remainingBalance: overallRemainingBalance,
      totalOrderValue: overallTotalValue,
      currency: 'INR',
    });
  } catch (err: any) {
    console.error('Order creation error:', err);
    return NextResponse.json({ success: false, error: 'Server error creating order' }, { status: 500 });
  }
}
