import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb, saveDb, Order } from '@/lib/db';
import { syncOrderToCloud, getOrderFromCloud } from '@/lib/cloudDb';
import { sendOrderDispatchEmail } from '@/lib/mailer';
import { parseJsonBody, verifyAdminSessionToken, sanitizeString, verifySameOrigin } from '@/lib/security';

const ALLOWED_ORDER_STATUSES = new Set([
  'Payment Pending',
  'Deposit Paid — Awaiting Availability',
  'Ready for Balance Payment',
  'Fully Paid',
  'Ready for Fulfilment',
  'Shipped',
  'Completed',
  'Delivered',
  'Cancelled',
  'Refunded',
]);

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden: Invalid request origin' }, { status: 403 });
  }

  try {
    const cookieStore = cookies();
    const sessionCookie = cookieStore.get('valcura_admin_session');
    const auth = verifyAdminSessionToken(sessionCookie?.value);
    if (!auth.valid) {
      return NextResponse.json({ error: 'Unauthorized: Atelier session required' }, { status: 401 });
    }

    const parsedBody = await parseJsonBody(req);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
    }
    const body = parsedBody.data;
    const { orderId, newStatus, note, isDelivered, trackingNumber, trackingPartner } = body;

    const cleanOrderId = sanitizeString(orderId, 64);
    const cleanNote = sanitizeString(note || '', 300);
    if (!cleanOrderId) {
      return NextResponse.json({ error: 'Order ID is required' }, { status: 400 });
    }

    const db = getDb();
    let order: any = db.orders.find((o) => o.id === cleanOrderId);

    if (!order) {
      const cloudOrder = await getOrderFromCloud(cleanOrderId);
      if (cloudOrder) {
        order = cloudOrder;
        db.orders.unshift(cloudOrder);
      }
    }

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const previousTracking = order.trackingNumber || '';

    // Handle delivery tick checkbox
    if (typeof isDelivered === 'boolean') {
      order.isDelivered = isDelivered;
      if (isDelivered) {
        order.orderStatus = 'Delivered';
        order.deliveredAt = new Date().toISOString();
        if (!order.history) order.history = [];
        order.history.push({
          status: 'Delivered',
          timestamp: new Date().toISOString(),
          note: cleanNote || `Admin ticked order as DELIVERED to client ${order.customer?.fullName || ''}.`,
        });
      } else {
        order.orderStatus = 'Ready for Fulfilment';
        order.deliveredAt = null;
        if (!order.history) order.history = [];
        order.history.push({
          status: 'Ready for Fulfilment',
          timestamp: new Date().toISOString(),
          note: cleanNote || 'Admin unticked delivered status. Order reset to Ready for Fulfilment.',
        });
      }
    } else if (newStatus) {
      const cleanStatus = sanitizeString(newStatus, 80);
      if (!ALLOWED_ORDER_STATUSES.has(cleanStatus)) {
        return NextResponse.json({ error: 'Invalid order status value.' }, { status: 400 });
      }
      order.orderStatus = cleanStatus;

      if (cleanStatus === 'Delivered') {
        order.isDelivered = true;
        order.deliveredAt = new Date().toISOString();
      } else if (cleanStatus === 'Fully Paid') {
        order.paymentStatus = 'Fully Paid';
        order.remainingBalance = 0;
      } else if (cleanStatus === 'Cancelled') {
        order.orderStatus = 'Cancelled';
        order.paymentStatus = 'Cancelled';
      } else if (cleanStatus === 'Refunded') {
        order.orderStatus = 'Cancelled';
        order.paymentStatus = 'Refunded';
      }

      if (!order.history) order.history = [];
      order.history.push({
        status: cleanStatus,
        timestamp: new Date().toISOString(),
        note: cleanNote || `Admin updated order status to "${cleanStatus}".`,
      });
    }

    // Handle courier tracking info safely
    if (trackingNumber !== undefined) {
      order.trackingNumber = sanitizeString(trackingNumber, 100);
      if (order.trackingNumber && order.orderStatus === 'Ready for Fulfilment') {
        order.orderStatus = 'Shipped';
      }
    }
    if (trackingPartner !== undefined) {
      order.trackingPartner = sanitizeString(trackingPartner, 100);
    }

    const finalIndex = db.orders.findIndex((o) => o.id === order.id);
    if (finalIndex >= 0) {
      db.orders[finalIndex] = order;
    } else {
      db.orders.unshift(order);
    }
    saveDb(db);

    await syncOrderToCloud(order);

    if (order.trackingNumber && order.trackingNumber !== previousTracking) {
      void sendOrderDispatchEmail(order).catch(() => {});
    }

    return NextResponse.json({ success: true, order });
  } catch (err: any) {
    console.error('Update order error:', err);
    return NextResponse.json({ error: 'Failed to update order' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden: Invalid request origin' }, { status: 403 });
  }

  try {
    const cookieStore = cookies();
    const sessionCookie = cookieStore.get('valcura_admin_session');
    const auth = verifyAdminSessionToken(sessionCookie?.value);
    if (!auth.valid) {
      return NextResponse.json({ error: 'Unauthorized: Atelier session required' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const orderId = sanitizeString(searchParams.get('id') || '');
    if (!orderId) {
      return NextResponse.json({ error: 'Order ID is required' }, { status: 400 });
    }

    // 1. Remove from local store
    const db = getDb();
    const beforeCount = db.orders.length;
    db.orders = db.orders.filter((o) => o.id !== orderId);
    saveDb(db);

    // 2. Remove from Supabase Cloud DB
    try {
      const { deleteOrderFromCloud } = await import('@/lib/cloudDb');
      await deleteOrderFromCloud(orderId);
    } catch (e) {
      console.warn('Failed to delete order from cloud:', e);
    }

    return NextResponse.json({
      success: true,
      message: `Order #${orderId} deleted successfully from database and cloud.`,
      deletedCount: beforeCount - db.orders.length,
    });
  } catch (err: any) {
    console.error('Delete order error:', err);
    return NextResponse.json({ error: 'Failed to delete order' }, { status: 500 });
  }
}
