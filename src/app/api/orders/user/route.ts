import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb, Order } from '@/lib/db';
import { getUserOrdersFromCloud } from '@/lib/cloudDb';
import {
  isValidEmail,
  sanitizeOrderForClient,
  sanitizeString,
  verifyAdminSessionToken,
  verifyCustomerSessionToken,
} from '@/lib/security';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const emailParam = sanitizeString(searchParams.get('email') || '', 254).toLowerCase();

    if (!emailParam || !isValidEmail(emailParam)) {
      return NextResponse.json({ error: 'Valid email parameter required' }, { status: 400 });
    }

    // Require active Admin session OR matching Customer session cookie
    const cookieStore = cookies();
    const adminAuth = verifyAdminSessionToken(cookieStore.get('valcura_admin_session')?.value);
    const customerAuth = verifyCustomerSessionToken(cookieStore.get('valcura_customer_session')?.value);

    const isAuthorizedCustomer =
      customerAuth.valid &&
      customerAuth.email &&
      customerAuth.email.toLowerCase() === emailParam;

    if (!adminAuth.valid && !isAuthorizedCustomer) {
      return NextResponse.json(
        { error: 'Unauthorized: Please sign in to view your order history.' },
        { status: 401 }
      );
    }

    const db = getDb();

    const localUserOrders = db.orders.filter(
      (order) => order.customer?.email?.trim().toLowerCase() === emailParam
    );

    let cloudUserOrders: Order[] = [];
    try {
      cloudUserOrders = await getUserOrdersFromCloud(emailParam);
    } catch {
      // Gracefully continue
    }

    const orderMap = new Map<string, Order>();
    [...cloudUserOrders, ...localUserOrders].forEach((ord) => {
      if (ord && ord.id) {
        orderMap.set(ord.id, ord);
      }
    });

    const userOrders = Array.from(orderMap.values()).map((o) => sanitizeOrderForClient(o));
    userOrders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return NextResponse.json({
      success: true,
      orders: userOrders,
    });
  } catch (err: any) {
    console.error('Failed to retrieve user orders:', err);
    return NextResponse.json(
      { error: 'Failed to retrieve orders' },
      { status: 500 }
    );
  }
}
