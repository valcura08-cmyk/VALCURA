import { NextRequest, NextResponse } from 'next/server';
import { getDb, saveDb } from '@/lib/db';
import { recordContactInquiry } from '@/lib/cloudDb';
import {
  checkRateLimit,
  generateCustomerAccountId,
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
  const rate = checkRateLimit(`contact:${clientIp}`, 10, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Please wait ${rate.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const parsedBody = await parseJsonBody(req);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
    }
    const body = parsedBody.data;
    const name = sanitizeString(body?.name, 100);
    const cleanEmail = sanitizeString(body?.email, 254).toLowerCase();
    const cleanPhone = sanitizeString(body?.phone || '', 20);
    const subject = sanitizeString(body?.subject || 'General Inquiry', 150);
    const message = sanitizeString(body?.message, 2000);
    const category = sanitizeString(
      body?.category ||
        (subject.toLowerCase().includes('cancel')
          ? '24-Hour Cancellation'
          : subject.toLowerCase().includes('damage')
          ? 'Damaged Bottle Guarantee'
          : 'Concierge Inquiry'),
      80
    );

    if (!name || !isValidEmail(cleanEmail) || !message) {
      return NextResponse.json(
        { error: 'Please provide your name, a valid email address, and your message.' },
        { status: 400 }
      );
    }

    const accountId = generateCustomerAccountId(cleanEmail, cleanPhone);

    const inquiry = {
      id: generateSecureId('inq'),
      accountId,
      name,
      email: cleanEmail,
      phone: cleanPhone,
      subject,
      category,
      message,
      createdAt: new Date().toISOString(),
      status: 'New',
      adminNote: '',
    };

    const db = getDb();
    if (!db.settings) db.settings = {};
    if (!Array.isArray(db.settings.contactInquiries)) {
      db.settings.contactInquiries = [];
    }
    db.settings.contactInquiries.unshift(inquiry);
    saveDb(db);

    await recordContactInquiry(inquiry);

    return NextResponse.json({
      success: true,
      message: 'Inquiry received. Our concierge will get back to you within 24 hours.',
      inquiryId: inquiry.id,
      accountId,
    });
  } catch (err: any) {
    console.error('Contact form submission error:', err);
    return NextResponse.json({ error: 'Failed to submit inquiry' }, { status: 500 });
  }
}
