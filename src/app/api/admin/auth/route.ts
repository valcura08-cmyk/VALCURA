import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import {
  createAdminSessionToken,
  verifyAdminSessionToken,
  verifySecretMatch,
  verifySameOrigin,
  getClientIp,
  isIpLockedOut,
  recordFailedLogin,
  clearFailedLogin,
  sanitizeString,
} from '@/lib/security';

export const dynamic = 'force-dynamic';

const VALID_USERNAMES = [
  'admin',
  'valcura',
  'valcura08@gmail.com',
  'admin@valcura.com',
];

const SESSION_COOKIE_NAME = 'valcura_admin_session';

export async function GET() {
  try {
    const cookieStore = cookies();
    const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);

    if (!sessionCookie || !sessionCookie.value) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    const verification = verifyAdminSessionToken(sessionCookie.value);

    if (verification.valid && verification.username) {
      return NextResponse.json({
        authenticated: true,
        user: {
          username: verification.username,
          role: 'Owner & Atelier Administrator',
        },
      });
    }

    return NextResponse.json(
      { authenticated: false, error: verification.error || 'Invalid session' },
      { status: 401 }
    );
  } catch (err: any) {
    console.error('Admin auth check error:', err);
    return NextResponse.json({ authenticated: false, error: 'Auth check failed' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ success: false, error: 'Forbidden: Invalid request origin.' }, { status: 403 });
  }

  const clientIp = getClientIp(req);

  // 1. Anti-Brute-Force Lockout Defense
  if (isIpLockedOut(clientIp)) {
    return NextResponse.json(
      {
        success: false,
        error:
          'Security Alert: Maximum login attempts exceeded. Your IP has been temporarily locked out for 15 minutes.',
      },
      { status: 429, headers: { 'Retry-After': '900' } }
    );
  }

  // 2. Fail closed if ADMIN_PASSWORD is not configured on the server
  const configuredAdminPassword = process.env.ADMIN_PASSWORD?.trim();
  if (!configuredAdminPassword) {
    return NextResponse.json(
      {
        success: false,
        error: 'Server security configuration incomplete: ADMIN_PASSWORD environment variable is required.',
      },
      { status: 503 }
    );
  }

  try {
    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON request payload.' },
        { status: 400 }
      );
    }
    const { username, password } = body || {};

    if (!username || !password) {
      return NextResponse.json(
        { success: false, error: 'Please enter both username and password.' },
        { status: 400 }
      );
    }

    const cleanUsername = sanitizeString(username, 120).toLowerCase();
    const cleanPassword = (typeof password === 'string' ? password : '').trim();

    const isUsernameValid = VALID_USERNAMES.some(
      (u) => u.toLowerCase() === cleanUsername
    );
    const isPasswordValid = verifySecretMatch(cleanPassword, configuredAdminPassword);

    if (!isUsernameValid || !isPasswordValid) {
      const lockout = recordFailedLogin(clientIp);

      if (lockout.isLocked) {
        return NextResponse.json(
          {
            success: false,
            error:
              'Security Alert: Multiple failed authentication attempts. Access is locked for 15 minutes.',
          },
          { status: 429, headers: { 'Retry-After': `${lockout.lockoutSeconds}` } }
        );
      }

      return NextResponse.json(
        {
          success: false,
          error: `Invalid Atelier credentials. (${lockout.remainingAttempts} attempts remaining before temporary security lockout).`,
        },
        { status: 401 }
      );
    }

    clearFailedLogin(clientIp);

    const signedSessionToken = createAdminSessionToken(cleanUsername);

    const response = NextResponse.json({
      success: true,
      message: 'Atelier session authenticated successfully.',
      user: {
        username: cleanUsername,
        role: 'Owner & Atelier Administrator',
      },
    });

    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: signedSessionToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: 60 * 60 * 24, // 24 hours
    });

    return response;
  } catch (err: any) {
    console.error('Admin login error:', err);
    return NextResponse.json({ success: false, error: 'Authentication failed' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ success: false, error: 'Forbidden: Invalid request origin.' }, { status: 403 });
  }

  try {
    const response = NextResponse.json({
      success: true,
      message: 'Logged out of Atelier portal.',
    });

    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: '',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: 0,
    });

    return response;
  } catch (err: any) {
    console.error('Admin logout error:', err);
    return NextResponse.json({ success: false, error: 'Logout failed' }, { status: 500 });
  }
}
