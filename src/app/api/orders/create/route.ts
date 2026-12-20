import { NextRequest, NextResponse } from 'next/server';
import { getDb, saveDb, Order, OrderItem } from '@/lib/db';
import { getEffectiveProducts, syncOrderToCloud } from '@/lib/cloudDb';
import { getAddonById } from '@/lib/addons';
import {
  checkRateLimit,
  createOrderAccessToken,
  generateSecureOrderId,
  getClientIp,
  normalizeIndianPhone,
  sanitizeString,
  verifySameOrigin,
} from '@/lib/security';
import { validateOrderSmartly } from '@/lib/smartValidator';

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
    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid JSON request payload.' }, { status: 400 });
    }
    const { customer, items } = body;

    const fullName = sanitizeString(customer?.fullName, 100);
    const email = sanitizeString(customer?.email, 254).toLowerCase();
    const rawPhone = sanitizeString(customer?.phone, 20);
    const phone = normalizeIndianPhone(rawPhone);
    const addressLine1 = sanitizeString(customer?.addressLine1 || customer?.address, 280);
    const city = sanitizeString(customer?.city, 100);
    const state = sanitizeString(customer?.state, 100);
    const pincode = sanitizeString(customer?.pincode, 10);
    const giftNote = sanitizeString(body?.giftNote || customer?.giftNote, 160);

    // Run Smart AI Validation across all mandatory customer fields & PIN-to-State match
    const smartCheck = validateOrderSmartly({
      fullName,
      email,
      phone,
      addressLine1,
      pincode,
      state,
      city,
    });

    if (!smartCheck.valid) {
      const firstError =
        Object.values(smartCheck.errors)[0] ||
        'Please complete all mandatory delivery fields accurately.';
      return NextResponse.json(
        {
          success: false,
          error: firstError,
          fieldErrors: smartCheck.errors,
        },
        { status: 400 }
      );
    }

    if (!items || !Array.isArray(items) || items.length === 0 || items.length > 15) {
      return NextResponse.json(
        { success: false, error: 'Your bag has no valid items to process.' },
        { status: 400 }
      );
    }

    // Aggregate quantities per productId so split arrays cannot bypass quantity/inventory caps
    const mergedQuantities = new Map<string, number>();
    for (const item of items) {
      const productId = sanitizeString(item?.productId, 64);
      const qty = Number(item?.quantity);
      if (!productId || !Number.isInteger(qty) || qty < 1 || qty > 10) {
        return NextResponse.json(
          { success: false, error: 'Quantity per product must be between 1 and 10.' },
          { status: 400 }
        );
      }
      mergedQuantities.set(productId, (mergedQuantities.get(productId) || 0) + qty);
    }

    const db = getDb();
    const liveProducts = await getEffectiveProducts();
    const orderItems: OrderItem[] = [];
    let overallPaidToday = 0;
    let overallTotalValue = 0;
    let totalBottleQty = 0;

    for (const [productId, requestedQty] of Array.from(mergedQuantities.entries())) {
      const addon = getAddonById(productId);
      if (addon) {
        if (requestedQty > addon.maxQuantity) {
          return NextResponse.json(
            {
              success: false,
              error: `Maximum ${addon.maxQuantity} units allowed for ${addon.name}.`,
            },
            { status: 400 }
          );
        }

        const addonTotal = addon.fullPrice * requestedQty;
        orderItems.push({
          productId: addon.id,
          productName: addon.name,
          category: `${addon.category} | ${addon.volume}`,
          quantity: requestedQty,
          paymentPlan: 'standard_full',
          unitDeposit: addon.fullPrice,
          unitBalance: 0,
          unitTotal: addon.fullPrice,
          paidToday: addonTotal,
          remainingBalance: 0,
          totalItemValue: addonTotal,
        });

        overallPaidToday += addonTotal;
        overallTotalValue += addonTotal;
        continue;
      }

      const product = liveProducts.find((p) => p.id === productId);

      if (!product || (!product.isPreorder && !product.isAvailable)) {
        return NextResponse.json(
          {
            success: false,
            error: `${product?.name || productId || 'This fragrance'} is currently not open for ordering.`,
          },
          { status: 400 }
        );
      }

      if (requestedQty > 20 || totalBottleQty + requestedQty > 20) {
        return NextResponse.json(
          { success: false, error: 'Maximum 20 bottles per checkout order.' },
          { status: 400 }
        );
      }

      if (
        product.isAvailable &&
        !product.isPreorder &&
        product.inventory > 0 &&
        requestedQty > product.inventory
      ) {
        return NextResponse.json(
          {
            success: false,
            error: `Only ${product.inventory} bottle(s) of ${product.name} remaining in stock.`,
          },
          { status: 400 }
        );
      }

      totalBottleQty += requestedQty;

      // Compute price strictly on server from product catalog (₹499)
      const serverUnitPrice =
        Number(product.fullPrice) || Number(product.standardPrice) || 499;
      const lineTotal = serverUnitPrice * requestedQty;

      orderItems.push({
        productId: product.id,
        productName: product.name,
        category: `${product.category} | ${product.volume}`,
        quantity: requestedQty,
        paymentPlan: 'standard_full',
        unitDeposit: serverUnitPrice,
        unitBalance: 0,
        unitTotal: serverUnitPrice,
        paidToday: lineTotal,
        remainingBalance: 0,
        totalItemValue: lineTotal,
      });

      overallPaidToday += lineTotal;
      overallTotalValue += lineTotal;
    }

    if (totalBottleQty < 1) {
      return NextResponse.json(
        { success: false, error: 'Please include at least one fragrance bottle in your order.' },
        { status: 400 }
      );
    }

    const orderId = generateSecureOrderId();
    const orderToken = createOrderAccessToken(orderId);
    const fullAddress = `${addressLine1}, ${city}, ${state} - ${pincode}`;

    const newOrder: Order = {
      id: orderId,
      createdAt: new Date().toISOString(),
      customer: {
        fullName,
        email,
        phone,
        address: fullAddress,
        addressLine1,
        city,
        state,
        pincode,
      },
      items: orderItems,
      plan: 'standard_full',
      totalQuantity: totalBottleQty,
      amountPaidToday: overallPaidToday,
      remainingBalance: 0,
      totalOrderValue: overallTotalValue,
      paymentStatus: 'Payment Pending',
      orderStatus: 'Payment Pending',
      paymentMethod: 'Razorpay (Awaiting Payment)',
      paymentTransactionId: '',
      availabilityNotified: false,
      history: [
        {
          status: 'Payment Pending',
          timestamp: new Date().toISOString(),
          note: `Order initialized via Smart Checkout for Razorpay. Payable total: ₹${overallPaidToday}.${giftNote ? ` Gift Note: "${giftNote}"` : ''}`,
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
      remainingBalance: 0,
      totalOrderValue: overallTotalValue,
      currency: 'INR',
    });
  } catch (err: any) {
    console.error('Order creation error:', err);
    return NextResponse.json({ success: false, error: 'Server error creating order' }, { status: 500 });
  }
}
