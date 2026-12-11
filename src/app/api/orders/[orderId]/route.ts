import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb } from '@/lib/db';
import { getOrderFromCloud } from '@/lib/cloudDb';
import {
  checkRateLimit,
  getClientIp,
  normalizeIndianPhone,
  sanitizeOrderForClient,
  sanitizeString,
  verifyAdminSessionToken,
  verifyCustomerSessionToken,
  verifyOrderAccessToken,
} from '@/lib/security';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(
  req: NextRequest,
  { params }: { params: { orderId: string } }
) {
  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`order_lookup:${clientIp}`, 30, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many lookup requests. Try again in ${rate.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const orderId = sanitizeString(params.orderId, 64);
    if (!orderId) {
      return NextResponse.json({ error: 'Order ID required' }, { status: 400 });
    }

    const db = getDb();
    let order = db.orders.find((o) => o.id === orderId);

    if (!order) {
      order = (await getOrderFromCloud(orderId)) || undefined;
    }

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Verify authorization: Admin session, matching Customer session, signed order token, OR matching email/phone verification
    const { searchParams } = new URL(req.url);
    const token = searchParams.get('token');
    const verifyContact = sanitizeString(searchParams.get('verify') || '', 254).toLowerCase();

    const cookieStore = cookies();
    const adminAuth = verifyAdminSessionToken(cookieStore.get('valcura_admin_session')?.value);
    const customerAuth = verifyCustomerSessionToken(cookieStore.get('valcura_customer_session')?.value);

    const hasValidToken = verifyOrderAccessToken(order.id, token);
    const isMatchingCustomer =
      customerAuth.valid &&
      customerAuth.email &&
      order.customer?.email?.trim().toLowerCase() === customerAuth.email.toLowerCase();

    const orderEmail = (order.customer?.email || '').trim().toLowerCase();
    const orderPhone = normalizeIndianPhone(order.customer?.phone || '');
    const verifyPhone = normalizeIndianPhone(verifyContact);
    const isContactVerified =
      Boolean(verifyContact) &&
      ((orderEmail && verifyContact === orderEmail) ||
        (orderPhone && verifyPhone.length === 10 && verifyPhone === orderPhone));

    if (!adminAuth.valid && !hasValidToken && !isMatchingCustomer && !isContactVerified) {
      return NextResponse.json(
        { error: 'Verification required: Please enter the email or mobile number used for this order.' },
        { status: 401 }
      );
    }

    return NextResponse.json(sanitizeOrderForClient(order));
  } catch (err: any) {
    console.error('Fetch order error:', err);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
