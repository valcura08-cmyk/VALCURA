import { NextRequest, NextResponse } from 'next/server';
import { getDb, saveDb } from '@/lib/db';
import {
  recordContactInquiry,
  recordNewsletterLead,
  recordRestockWaitlistInCloud,
} from '@/lib/cloudDb';
import { sendRestockNotification } from '@/lib/mailer';
import {
  checkRateLimit,
  generateSecureId,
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
  const rate = checkRateLimit(`restock:${clientIp}`, 10, 15 * 60 * 1000);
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
    const cleanPhone = sanitizeString(body?.phone || '', 20);
    const cleanName = sanitizeString(body?.name || '', 100);
    const product = sanitizeString(body?.product || 'Cacao Citrine', 100);

    if (!isValidEmail(cleanEmail)) {
      return NextResponse.json(
        { error: 'Please enter a valid email address so we can notify you.' },
        { status: 400 }
      );
    }

    const timestamp = new Date().toISOString();

    const db = getDb();
    if (!db.settings) db.settings = {};
    if (!Array.isArray(db.settings.restockWaitlist)) {
      db.settings.restockWaitlist = [];
    }

    const existingIndex = db.settings.restockWaitlist.findIndex(
      (item: any) => item.email?.toLowerCase() === cleanEmail && item.product === product
    );

    const leadEntry = {
      id: generateSecureId('lead'),
      email: cleanEmail,
      phone: cleanPhone,
      name: cleanName,
      product,
      createdAt: timestamp,
      notified: false,
    };

    if (existingIndex >= 0) {
      db.settings.restockWaitlist[existingIndex] = {
        ...db.settings.restockWaitlist[existingIndex],
        phone: cleanPhone || db.settings.restockWaitlist[existingIndex].phone,
        updatedAt: timestamp,
      };
    } else {
      db.settings.restockWaitlist.unshift(leadEntry);
    }

    if (!Array.isArray(db.settings.newsletterSubscribers)) {
      db.settings.newsletterSubscribers = [];
    }
    if (!db.settings.newsletterSubscribers.some((s: any) => s.email?.toLowerCase() === cleanEmail)) {
      db.settings.newsletterSubscribers.push({
        email: cleanEmail,
        source: `waitlist-${product.toLowerCase().replace(/\s+/g, '-')}`,
        createdAt: timestamp,
      });
    }

    saveDb(db);

    try {
      await Promise.allSettled([
        recordRestockWaitlistInCloud({
          id: leadEntry.id,
          email: cleanEmail,
          phone: cleanPhone,
          name: cleanName,
          product,
          createdAt: timestamp,
        }),
        recordContactInquiry({
          id: leadEntry.id,
          name: cleanName || 'Waitlist Customer',
          email: cleanEmail,
          phone: cleanPhone,
          category: 'Restock Waitlist',
          subject: `Restock Slot Request: ${product}`,
          message: `Customer joined priority waitlist for ${product}. Phone: ${cleanPhone || 'None'}. Timestamp: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST.`,
          createdAt: timestamp,
        }),
        recordNewsletterLead(cleanEmail, `waitlist:${product}`),
      ]);
    } catch (cloudErr) {
      console.error('Cloud DB sync notice:', cloudErr);
    }

    await sendRestockNotification({
      email: cleanEmail,
      phone: cleanPhone,
      name: cleanName,
      product,
      source: 'Next Slot Notify Form',
    });

    return NextResponse.json({
      success: true,
      message: `Thank you! You are on our VIP priority list. We will email you at ${cleanEmail} the moment our new batch slot opens.`,
      email: cleanEmail,
    });
  } catch (err: any) {
    console.error('Error in notify-restock API:', err);
    return NextResponse.json(
      { error: 'Could not record notification request. Please try again.' },
      { status: 500 }
    );
  }
}
