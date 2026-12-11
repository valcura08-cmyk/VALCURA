import { NextRequest, NextResponse } from 'next/server';
import { getDb, saveDb } from '@/lib/db';
import { upsertCustomerProfile } from '@/lib/cloudDb';
import {
  checkRateLimit,
  createCustomerSessionToken,
  generateSecureId,
  getClientIp,
  hashPassword,
  isValidEmail,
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
    const provider = sanitizeString(body?.provider || 'email', 20);

    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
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

      // If account has a stored password hash and caller is using email login, verify password
      if (provider === 'email' && userRecord.passwordHash) {
        if (!password || !verifyPassword(password, userRecord.passwordHash)) {
          return NextResponse.json(
            { error: 'Invalid email or password.' },
            { status: 401 }
          );
        }
      } else if (provider === 'email' && password && password.length >= 6 && !userRecord.passwordHash) {
        userRecord.passwordHash = hashPassword(password);
      }

      userRecord.lastLoginAt = timestamp;
      if (fullName) userRecord.fullName = cleanName;
      if (phone) userRecord.phone = phone;
      db.settings.registeredUsers[existingIndex] = userRecord;
    } else {
      userRecord = {
        id: generateSecureId('usr'),
        email,
        fullName: cleanName,
        phone,
        provider: provider || 'email',
        passwordHash: password && password.length >= 6 ? hashPassword(password) : undefined,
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
