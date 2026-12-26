import { NextRequest, NextResponse } from 'next/server';
import { getDb, saveDb } from '@/lib/db';
import { recordNewsletterLead } from '@/lib/cloudDb';
import {
  checkRateLimit,
  getClientIp,
  isValidEmail,
  parseJsonBody,
  sanitizeString,
  verifySameOrigin,
} from '@/lib/security';

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden: Invalid request origin' }, { status: 403 });
  }

  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`newsletter:${clientIp}`, 10, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Wait ${rate.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const parsedBody = await parseJsonBody(req);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
    }
    const body = parsedBody.data;
    const cleanEmail = sanitizeString(body?.email, 254).toLowerCase();
    const source = sanitizeString(body?.source || 'footer', 50);

    if (!isValidEmail(cleanEmail)) {
      return NextResponse.json({ error: 'Please provide a valid email address.' }, { status: 400 });
    }

    const timestamp = new Date().toISOString();

    const db = getDb();
    if (!db.settings) db.settings = {};
    if (!Array.isArray(db.settings.newsletterSubscribers)) {
      db.settings.newsletterSubscribers = [];
    }

    const existing = db.settings.newsletterSubscribers.find(
      (s: any) => s.email?.toLowerCase() === cleanEmail
    );

    if (!existing) {
      db.settings.newsletterSubscribers.push({
        email: cleanEmail,
        source,
        createdAt: timestamp,
      });
      saveDb(db);
    }

    await recordNewsletterLead(cleanEmail, source);

    return NextResponse.json({
      success: true,
      message: 'Subscribed to VALCURA private journal successfully.',
    });
  } catch (err: any) {
    console.error('Newsletter subscription error:', err);
    return NextResponse.json({ error: 'Subscription failed' }, { status: 500 });
  }
}
