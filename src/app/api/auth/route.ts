import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb, saveDb } from '@/lib/db';
import {
  getCustomerFromCloud,
  getUserOrdersFromCloud,
  upsertCustomerProfile,
} from '@/lib/cloudDb';
import {
  checkRateLimit,
  createCustomerSessionToken,
  generateSecureId,
  getClientIp,
  hashPassword,
  isValidEmail,
  isValidIndianPhone,
  isValidPincode,
  normalizeIndianPhone,
  parseJsonBody,
  sanitizeString,
  verifyCustomerSessionToken,
  verifyPassword,
  verifySameOrigin,
} from '@/lib/security';

export const dynamic = 'force-dynamic';

const CUSTOMER_SESSION_COOKIE = 'valcura_customer_session';

export async function GET() {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(CUSTOMER_SESSION_COOKIE)?.value;
    const auth = verifyCustomerSessionToken(token);
    if (!auth.valid || !auth.email) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    const cleanEmail = auth.email.toLowerCase().trim();
    const db = getDb();
    const localUser = db.settings?.registeredUsers?.find(
      (u: any) => u.email?.toLowerCase() === cleanEmail
    );
    const cloudUser = await getCustomerFromCloud(cleanEmail);

    return NextResponse.json({
      authenticated: true,
      user: {
        id: localUser?.id || `usr_${cleanEmail.replace(/[^a-z0-9]/g, '').slice(0, 12)}`,
        email: cleanEmail,
        fullName: cloudUser?.full_name || localUser?.fullName || cleanEmail.split('@')[0],
        phone: cloudUser?.phone || localUser?.phone || '',
        address: cloudUser?.address || localUser?.address || '',
        city: cloudUser?.city || localUser?.city || '',
        state: cloudUser?.state || localUser?.state || '',
        pincode: cloudUser?.pincode || localUser?.pincode || '',
        provider: 'email',
        memberSince:
          cloudUser?.member_since ||
          localUser?.memberSince ||
          new Date(cloudUser?.created_at || Date.now()).toLocaleDateString('en-US', {
            month: 'long',
            year: 'numeric',
          }),
      },
    });
  } catch {
    return NextResponse.json({ authenticated: false }, { status: 500 });
  }
}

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
    const parsedBody = await parseJsonBody(req);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
    }
    const body = parsedBody.data;
    const mode = body?.mode === 'signup' ? 'signup' : 'signin';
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
    const localRecord = existingIndex !== -1 ? db.settings.registeredUsers[existingIndex] : null;
    const cloudRecord = await getCustomerFromCloud(email);

    const existingHash: string | undefined =
      cloudRecord?.password_hash || localRecord?.passwordHash;
    const hasExistingAccount = Boolean(existingHash);

    let userRecord: any;

    if (mode === 'signup' && hasExistingAccount) {
      return NextResponse.json(
        { error: 'An account with this email already exists. Please sign in instead.' },
        { status: 409 }
      );
    }

    if (hasExistingAccount && existingHash) {
      if (!verifyPassword(password, existingHash)) {
        return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
      }

      userRecord = {
        id: localRecord?.id || generateSecureId('usr'),
        email,
        fullName: fullName || cloudRecord?.full_name || localRecord?.fullName || cleanName,
        phone: phone || cloudRecord?.phone || localRecord?.phone || '',
        address: cloudRecord?.address || localRecord?.address || '',
        city: cloudRecord?.city || localRecord?.city || '',
        state: cloudRecord?.state || localRecord?.state || '',
        pincode: cloudRecord?.pincode || localRecord?.pincode || '',
        provider: 'email',
        passwordHash: existingHash,
        registeredAt: localRecord?.registeredAt || cloudRecord?.created_at || timestamp,
        lastLoginAt: timestamp,
        memberSince:
          cloudRecord?.member_since ||
          localRecord?.memberSince ||
          new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      };

      if (existingIndex !== -1) {
        db.settings.registeredUsers[existingIndex] = userRecord;
      } else {
        db.settings.registeredUsers.unshift(userRecord);
      }
    } else {
      // No password account exists yet for this email
      const existingCloudOrders = await getUserOrdersFromCloud(email);
      const existingLocalOrders = db.orders.filter(
        (o) => o.customer?.email?.toLowerCase().trim() === email
      );
      const allExistingOrders = [...existingCloudOrders, ...existingLocalOrders];

      if (mode === 'signin') {
        if (allExistingOrders.length > 0) {
          const normalizedProvided = normalizeIndianPhone(phone);
          const matchesOrderPhone =
            normalizedProvided.length === 10 &&
            allExistingOrders.some(
              (ord) => normalizeIndianPhone(ord.customer?.phone || '') === normalizedProvided
            );
          if (!matchesOrderPhone) {
            return NextResponse.json(
              {
                error:
                  'This email has previous guest orders. Please enter your 10-digit checkout mobile number to claim and secure your account.',
              },
              { status: 401 }
            );
          }
        } else {
          return NextResponse.json(
            { error: 'No account found for this email. Please switch to "Create Account".' },
            { status: 401 }
          );
        }
      } else if (mode === 'signup' && allExistingOrders.length > 0) {
        const normalizedProvided = normalizeIndianPhone(phone);
        const matchesOrderPhone =
          normalizedProvided.length === 10 &&
          allExistingOrders.some(
            (ord) => normalizeIndianPhone(ord.customer?.phone || '') === normalizedProvided
          );
        if (!matchesOrderPhone) {
          return NextResponse.json(
            {
              error:
                'Security verification required: This email already has orders on file. Please include your checkout 10-digit mobile number to verify ownership.',
            },
            { status: 401 }
          );
        }
      }

      const newHash = hashPassword(password);
      const memberSince =
        localRecord?.memberSince ||
        new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

      userRecord = {
        id: localRecord?.id || generateSecureId('usr'),
        email,
        fullName: cleanName,
        phone: phone || cloudRecord?.phone || '',
        address: cloudRecord?.address || '',
        city: cloudRecord?.city || '',
        state: cloudRecord?.state || '',
        pincode: cloudRecord?.pincode || '',
        provider: 'email',
        passwordHash: newHash,
        registeredAt: localRecord?.registeredAt || timestamp,
        lastLoginAt: timestamp,
        memberSince,
      };

      if (existingIndex !== -1) {
        db.settings.registeredUsers[existingIndex] = userRecord;
      } else {
        db.settings.registeredUsers.unshift(userRecord);
      }
    }

    saveDb(db);

    await upsertCustomerProfile({
      fullName: userRecord.fullName,
      email: userRecord.email,
      phone: userRecord.phone,
      address: userRecord.address,
      city: userRecord.city,
      state: userRecord.state,
      pincode: userRecord.pincode,
      passwordHash: userRecord.passwordHash,
      provider: 'email',
      memberSince: userRecord.memberSince,
    });

    const sessionToken = createCustomerSessionToken(userRecord.email);

    const response = NextResponse.json({
      success: true,
      user: {
        id: userRecord.id,
        email: userRecord.email,
        fullName: userRecord.fullName,
        phone: userRecord.phone || '',
        address: userRecord.address || '',
        city: userRecord.city || '',
        state: userRecord.state || '',
        pincode: userRecord.pincode || '',
        provider: 'email',
        memberSince: userRecord.memberSince,
      },
    });

    response.cookies.set({
      name: CUSTOMER_SESSION_COOKIE,
      value: sessionToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err: any) {
    console.error('Auth processing error:', err);
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const cookieStore = cookies();
    const auth = verifyCustomerSessionToken(cookieStore.get(CUSTOMER_SESSION_COOKIE)?.value);
    if (!auth.valid || !auth.email) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsedBody = await parseJsonBody(req);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const body = parsedBody.data;
    const cleanEmail = auth.email.toLowerCase().trim();
    const hasFullName = body?.fullName !== undefined;
    const hasPhone = body?.phone !== undefined;
    const hasAddress = body?.address !== undefined;
    const hasCity = body?.city !== undefined;
    const hasState = body?.state !== undefined;
    const hasPincode = body?.pincode !== undefined;

    const fullName = hasFullName ? sanitizeString(body.fullName, 100) : undefined;
    const rawPhone = hasPhone ? sanitizeString(body.phone, 20) : undefined;
    const phone = rawPhone ? normalizeIndianPhone(rawPhone) : rawPhone;
    const address = hasAddress ? sanitizeString(body.address, 280) : undefined;
    const city = hasCity ? sanitizeString(body.city, 100) : undefined;
    const state = hasState ? sanitizeString(body.state, 100) : undefined;
    const pincode = hasPincode ? sanitizeString(body.pincode, 10) : undefined;

    if (phone && !isValidIndianPhone(phone)) {
      return NextResponse.json({ error: 'Please enter a valid 10-digit Indian mobile number.' }, { status: 400 });
    }
    if (pincode && !isValidPincode(pincode)) {
      return NextResponse.json({ error: 'Please enter a valid 6-digit Indian PIN code.' }, { status: 400 });
    }

    const db = getDb();
    if (!db.settings) db.settings = {};
    if (!Array.isArray(db.settings.registeredUsers)) db.settings.registeredUsers = [];
    const idx = db.settings.registeredUsers.findIndex(
      (u: any) => u.email?.toLowerCase() === cleanEmail
    );
    const existingLocal = idx !== -1 ? db.settings.registeredUsers[idx] : {};
    const existingCloud = await getCustomerFromCloud(cleanEmail);

    const nextProfile = {
      fullName: fullName || existingCloud?.full_name || existingLocal?.fullName || cleanEmail.split('@')[0],
      phone: phone !== undefined ? phone : (existingCloud?.phone || existingLocal?.phone || ''),
      address: address !== undefined ? address : (existingCloud?.address || existingLocal?.address || ''),
      city: city !== undefined ? city : (existingCloud?.city || existingLocal?.city || ''),
      state: state !== undefined ? state : (existingCloud?.state || existingLocal?.state || ''),
      pincode: pincode !== undefined ? pincode : (existingCloud?.pincode || existingLocal?.pincode || ''),
    };

    if (idx !== -1) {
      db.settings.registeredUsers[idx] = {
        ...db.settings.registeredUsers[idx],
        ...nextProfile,
      };
      saveDb(db);
    }

    await upsertCustomerProfile({
      email: cleanEmail,
      ...nextProfile,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Profile update error:', err);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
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
