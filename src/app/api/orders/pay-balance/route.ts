import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb, saveDb } from '@/lib/db';
import { syncOrderToCloud, getOrderFromCloud } from '@/lib/cloudDb';
import { parseJsonBody, verifyAdminSessionToken, verifySameOrigin, sanitizeString } from '@/lib/security';

export const dynamic = 'force-dynamic';

/**
 * Balance settlement is handled via /api/payment/create-order + /api/payment/verify-payment (Razorpay).
 * Direct manual settlement here is restricted strictly to authenticated Atelier Administrators.
 */
export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden: Invalid request origin' }, { status: 403 });
  }

  try {
    const cookieStore = cookies();
    const auth = verifyAdminSessionToken(cookieStore.get('valcura_admin_session')?.value);
    if (!auth.valid) {
      return NextResponse.json(
        {
          error:
            'Unauthorized: Balance payments must be completed via the official Razorpay payment gateway.',
        },
        { status: 401 }
      );
    }

    const parsedBody = await parseJsonBody(req);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
    }
    const body = parsedBody.data;
    const orderId = sanitizeString(body?.orderId, 64);
    const balanceTransactionId = sanitizeString(body?.balanceTransactionId, 100);
    const paymentMethod = sanitizeString(body?.paymentMethod, 100);

    if (!orderId || !balanceTransactionId) {
      return NextResponse.json(
        { error: 'Order ID and verified transaction reference are required.' },
        { status: 400 }
      );
    }

    const db = getDb();
    let orderIndex = db.orders.findIndex((o) => o.id === orderId);
    let order = orderIndex >= 0 ? db.orders[orderIndex] : await getOrderFromCloud(orderId);

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (order.remainingBalance <= 0) {
      return NextResponse.json({ message: 'This order is already fully paid.', order });
    }

    const balancePaid = order.remainingBalance;
    order.amountPaidToday = order.totalOrderValue;
    order.remainingBalance = 0;
    order.paymentStatus = 'Fully Paid';
    order.orderStatus = 'Ready for Fulfilment';
    order.balancePaidAt = new Date().toISOString();
    order.balanceTransactionId = balanceTransactionId;

    if (!Array.isArray(order.history)) order.history = [];
    order.history.push({
      status: 'Ready for Fulfilment',
      timestamp: new Date().toISOString(),
      note: `Admin verified balance settlement of ₹${balancePaid} (${paymentMethod || 'Razorpay / Bank'}).`,
    });

    if (orderIndex >= 0) {
      db.orders[orderIndex] = order;
    } else {
      db.orders.unshift(order);
    }
    saveDb(db);
    await syncOrderToCloud(order);

    return NextResponse.json({ success: true, order });
  } catch (err: any) {
    console.error('Balance payment error:', err);
    return NextResponse.json({ error: 'Balance payment failed' }, { status: 500 });
  }
}
