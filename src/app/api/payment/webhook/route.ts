import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getDb, saveDb, Order } from '@/lib/db';
import {
  decrementInventoryForOrder,
  getOrderFromCloud,
  getOrdersFromCloud,
  syncOrderToCloud,
} from '@/lib/cloudDb';
import { sendOrderConfirmationEmail } from '@/lib/mailer';
import { verifyHexSignature } from '@/lib/security';

export const dynamic = 'force-dynamic';

/**
 * Official Razorpay Webhook Handler
 * Verifies x-razorpay-signature over the raw request body using RAZORPAY_WEBHOOK_SECRET.
 * Handles: payment.captured, order.paid, payment.failed, refund.processed, payment.dispute.created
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

    const paymentEntity = event?.payload?.payment?.entity;
    const orderEntity = event?.payload?.order?.entity;
    const refundEntity = event?.payload?.refund?.entity;
    const disputeEntity = event?.payload?.dispute?.entity;

    const valcuraOrderId =
      paymentEntity?.notes?.valcuraOrderId ||
      orderEntity?.notes?.valcuraOrderId ||
      refundEntity?.notes?.valcuraOrderId ||
      orderEntity?.receipt;

    const rzpOrderId = paymentEntity?.order_id || orderEntity?.id;
    const rzpPayId = paymentEntity?.id || refundEntity?.payment_id || disputeEntity?.payment_id;

    const db = getDb();
    let order: Order | undefined = valcuraOrderId
      ? db.orders.find((o) => o.id === valcuraOrderId)
      : undefined;

    // Fallback lookup by razorpayOrderId or paymentTransactionId
    if (!order) {
      order = db.orders.find(
        (o) =>
          (rzpOrderId && o.razorpayOrderId === rzpOrderId) ||
          (rzpPayId &&
            (o.paymentTransactionId === rzpPayId || o.balanceTransactionId === rzpPayId))
      );
    }

    if (!order && valcuraOrderId) {
      order = (await getOrderFromCloud(valcuraOrderId)) || undefined;
    }

    if (!order && (rzpOrderId || rzpPayId)) {
      try {
        const cloudOrders = await getOrdersFromCloud();
        order = cloudOrders.find(
          (o) =>
            (rzpOrderId && o.razorpayOrderId === rzpOrderId) ||
            (rzpPayId &&
              (o.paymentTransactionId === rzpPayId || o.balanceTransactionId === rzpPayId))
        );
      } catch {
        // Ignore cloud scan failure
      }
    }

    if (!order) {
      return NextResponse.json({ received: true });
    }

    if (!Array.isArray(order.history)) order.history = [];

    // 1. Successful capture / paid order
    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const rzpPaymentId = paymentEntity?.id;
      const capturedOrderId = paymentEntity?.order_id || orderEntity?.id;
      const amountPaise = Number(paymentEntity?.amount || orderEntity?.amount_paid || 0);
      const isBalancePayment = paymentEntity?.notes?.paymentPurpose === 'balance';
      const isCaptured =
        eventType === 'order.paid'
          ? orderEntity?.status === 'paid'
          : paymentEntity?.status === 'captured' && paymentEntity?.captured === true;

      if (
        rzpPaymentId &&
        isCaptured &&
        order.paymentStatus !== 'Fully Paid' &&
        order.orderStatus !== 'Cancelled'
      ) {
        const expectedRupees = isBalancePayment
          ? Number(order.remainingBalance || 0)
          : Number(order.amountPaidToday || order.totalOrderValue);
        const expectedPaise = Math.round(expectedRupees * 100);
        const currencyOk = (paymentEntity?.currency || orderEntity?.currency) === 'INR';

        if (currencyOk && expectedPaise > 0 && amountPaise >= expectedPaise) {
          order.paymentStatus = 'Fully Paid';
          order.orderStatus = 'Ready for Fulfilment';
          order.remainingBalance = 0;
          if (isBalancePayment) {
            order.amountPaidToday = order.totalOrderValue;
            order.balancePaidAt = new Date().toISOString();
            order.balanceTransactionId = rzpPaymentId;
          } else {
            order.paymentTransactionId = rzpPaymentId;
          }
          if (capturedOrderId) order.razorpayOrderId = capturedOrderId;
          order.paymentMethod = `Razorpay Webhook (${(paymentEntity?.method || 'VERIFIED').toUpperCase()})`;

          order.history.push({
            status: 'Fully Paid',
            timestamp: new Date().toISOString(),
            note: `Webhook confirmed captured payment ${rzpPaymentId} (₹${(amountPaise / 100).toFixed(0)}).`,
          });

          if (!isBalancePayment) {
            await decrementInventoryForOrder(order, db.products);
          }

          void sendOrderConfirmationEmail(order).catch(() => {});
        }
      }
    }

    // 2. Payment failed (low balance, bank decline, OTP cancel, timeout)
    else if (eventType === 'payment.failed') {
      if (order.paymentStatus !== 'Fully Paid') {
        const reason =
          paymentEntity?.error_description ||
          paymentEntity?.error_reason ||
          paymentEntity?.error_code ||
          'Declined by bank / insufficient funds';

        order.paymentStatus = 'Payment Pending';
        order.orderStatus = 'Payment Pending';
        order.history.push({
          status: 'Payment Failed',
          timestamp: new Date().toISOString(),
          note: `Razorpay payment ${paymentEntity?.id || ''} failed (${reason}). Order NOT booked.`,
        });
      }
    }

    // 3. Refund processed
    else if (eventType === 'refund.processed') {
      order.paymentStatus = 'Refunded';
      order.orderStatus = 'Cancelled';
      order.history.push({
        status: 'Refunded',
        timestamp: new Date().toISOString(),
        note: `Razorpay refund ${refundEntity?.id || ''} processed (₹${((Number(refundEntity?.amount) || 0) / 100).toFixed(0)}).`,
      });
    }

    // 4. Chargeback / Dispute alert
    else if (eventType === 'payment.dispute.created') {
      order.history.push({
        status: 'Dispute Alert',
        timestamp: new Date().toISOString(),
        note: `Razorpay dispute ${disputeEntity?.id || ''} opened (${disputeEntity?.reason_code || 'review required'}).`,
      });
    }

    const idx = db.orders.findIndex((o) => o.id === order!.id);
    if (idx >= 0) {
      db.orders[idx] = order;
    } else {
      db.orders.unshift(order);
    }
    saveDb(db);
    await syncOrderToCloud(order);

    return NextResponse.json({ received: true });
  } catch (err: any) {
    console.error('Razorpay webhook error:', err);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 500 });
  }
}
