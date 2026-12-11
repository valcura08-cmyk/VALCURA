import { NextRequest, NextResponse } from 'next/server';
import { getDb, saveDb } from '@/lib/db';
import { getUserOrdersFromCloud, upsertCustomerProfile } from '@/lib/cloudDb';
import {
  checkRateLimit,
  createCustomerSessionToken,
  generateSecureId,
  getClientIp,
  hashPassword,
  isValidEmail,
  normalizeIndianPhone,
  sanitizeString,
  verifyPassword,
  verifySameOrigin,
} from '@/lib/security';

export const dynamic = 'force-dynamic';

const CUSTOMER_SESSION_COOKIE = 'valcura_customer_session';

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden: Invalid request origin.' }, { status: 403 });
  }

  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`customer_auth:${clientIp}`, 20, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many authentication attempts. Try again in ${rate.retryAfterSec}s.` },
      { status: 429, headers: { 'Retry-After': `${rate.retryAfterSec}` } }
    );
  }

  try {
    const body = await req.json();
    const email = sanitizeString(body?.email, 254).toLowerCase();
    const fullName = sanitizeString(body?.fullName, 100);
    const phone = sanitizeString(body?.phone || '', 20);
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }

    if (!password || password.length < 6 || password.length > 128) {
      return NextResponse.json(
        { error: 'Please enter a password between 6 and 128 characters.' },
        { status: 400 }
      );
    }

    const cleanName = fullName || email.split('@')[0];
    const timestamp = new Date().toISOString();

    const db = getDb();
    if (!db.settings) db.settings = {};
    if (!Array.isArray(db.settings.registeredUsers)) {
      db.settings.registeredUsers = [];
    }

    const existingIndex = db.settings.registeredUsers.findIndex(
      (u: any) => u.email?.toLowerCase() === email
    );

    let userRecord: any;

    if (existingIndex !== -1) {
      userRecord = db.settings.registeredUsers[existingIndex];

      if (userRecord.passwordHash) {
        if (!verifyPassword(password, userRecord.passwordHash)) {
          return NextResponse.json(
            { error: 'Invalid email or password.' },
            { status: 401 }
          );
        }
      } else {
        userRecord.passwordHash = hashPassword(password);
      }

      userRecord.provider = 'email';
      userRecord.lastLoginAt = timestamp;
      if (fullName) userRecord.fullName = cleanName;
      if (phone) userRecord.phone = phone;
      db.settings.registeredUsers[existingIndex] = userRecord;
    } else {
      // Cold serverless lambda protection: if this email already has orders on Supabase,
      // require matching 10-digit checkout phone before issuing a customer session cookie.
      const existingCloudOrders = await getUserOrdersFromCloud(email);
      if (existingCloudOrders.length > 0) {
        const normalizedProvided = normalizeIndianPhone(phone);
        const matchesOrderPhone =
          normalizedProvided.length === 10 &&
          existingCloudOrders.some(
            (ord) => normalizeIndianPhone(ord.customer?.phone || '') === normalizedProvided
          );
        if (!matchesOrderPhone) {
          return NextResponse.json(
            {
              error:
                'Security verification required: This email already has orders on file. Please include your checkout 10-digit mobile number to verify ownership, or use Guest Order Lookup.',
            },
            { status: 401 }
          );
        }
      }

      userRecord = {
        id: generateSecureId('usr'),
        email,
        fullName: cleanName,
        phone,
        provider: 'email',
        passwordHash: hashPassword(password),
        registeredAt: timestamp,
        lastLoginAt: timestamp,
        memberSince: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      };
      db.settings.registeredUsers.unshift(userRecord);
    }

    saveDb(db);

    await upsertCustomerProfile({
      fullName: userRecord.fullName,
      email: userRecord.email,
      phone: userRecord.phone,
    });

    const sessionToken = createCustomerSessionToken(userRecord.email);

    const response = NextResponse.json({
      success: true,
      user: {
        id: userRecord.id,
        email: userRecord.email,
        fullName: userRecord.fullName,
        phone: userRecord.phone || '',
        provider: userRecord.provider || 'email',
        memberSince: userRecord.memberSince || 'November 2026',
      },
    });

    response.cookies.set({
      name: CUSTOMER_SESSION_COOKIE,
      value: sessionToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (err: any) {
    console.error('Auth processing error:', err);
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const response = NextResponse.json({ success: true });
  response.cookies.set({
    name: CUSTOMER_SESSION_COOKIE,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}
