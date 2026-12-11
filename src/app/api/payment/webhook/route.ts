import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getDb, saveDb, Order } from '@/lib/db';
import { getOrderFromCloud, syncOrderToCloud } from '@/lib/cloudDb';
import { verifyHexSignature } from '@/lib/security';

export const dynamic = 'force-dynamic';

/**
 * Official Razorpay Webhook Handler
 * Verifies x-razorpay-signature over the raw request body using RAZORPAY_WEBHOOK_SECRET.
 */
export async function POST(req: NextRequest) {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      return NextResponse.json(
        { error: 'Webhook secret not configured.' },
        { status: 503 }
      );
    }

    const signature = req.headers.get('x-razorpay-signature') || '';
    const rawBody = await req.text();

    if (!signature || !rawBody) {
      return NextResponse.json({ error: 'Missing webhook signature or payload.' }, { status: 400 });
    }

    const expectedSignature = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    if (!verifyHexSignature(signature, expectedSignature)) {
      return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
    }

    const event = JSON.parse(rawBody);
    const eventType: string = event?.event || '';

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const paymentEntity = event?.payload?.payment?.entity;
      const orderEntity = event?.payload?.order?.entity;

      const valcuraOrderId =
        paymentEntity?.notes?.valcuraOrderId ||
        orderEntity?.notes?.valcuraOrderId ||
        orderEntity?.receipt;

      const rzpPaymentId = paymentEntity?.id;
      const rzpOrderId = paymentEntity?.order_id || orderEntity?.id;
      const amountPaise = Number(paymentEntity?.amount || orderEntity?.amount_paid || 0);

      if (valcuraOrderId && rzpPaymentId) {
        const db = getDb();
        let order: Order | undefined = db.orders.find((o) => o.id === valcuraOrderId);
        if (!order) {
          order = (await getOrderFromCloud(valcuraOrderId)) || undefined;
        }

        if (order && order.paymentStatus !== 'Fully Paid') {
          const expectedPaise = Math.round(Number(order.amountPaidToday || order.totalOrderValue) * 100);
          if (amountPaise >= expectedPaise && paymentEntity?.currency === 'INR') {
            order.paymentStatus = 'Fully Paid';
            order.orderStatus = 'Ready for Fulfilment';
            order.remainingBalance = 0;
            order.paymentTransactionId = rzpPaymentId;
            if (rzpOrderId) order.razorpayOrderId = rzpOrderId;
            order.paymentMethod = `Razorpay Webhook (${(paymentEntity?.method || 'VERIFIED').toUpperCase()})`;

            if (!Array.isArray(order.history)) order.history = [];
            order.history.push({
              status: 'Fully Paid',
              timestamp: new Date().toISOString(),
              note: `Webhook confirmed payment ${rzpPaymentId} (₹${(amountPaise / 100).toFixed(0)}).`,
            });

            const idx = db.orders.findIndex((o) => o.id === order!.id);
            if (idx >= 0) {
              db.orders[idx] = order;
            } else {
              db.orders.unshift(order);
            }
            saveDb(db);
            await syncOrderToCloud(order);
          }
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err: any) {
    console.error('Razorpay webhook error:', err);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 500 });
  }
}
