import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb, saveDb } from '@/lib/db';
import { verifyAdminSessionToken, sanitizeString, verifySameOrigin } from '@/lib/security';

export async function GET() {
  try {
    const cookieStore = cookies();
    const sessionCookie = cookieStore.get('valcura_admin_session');
    const auth = verifyAdminSessionToken(sessionCookie?.value);
    if (!auth.valid) {
      return NextResponse.json({ error: 'Unauthorized: Atelier session required' }, { status: 401 });
    }

    const db = getDb();
    const requests = Array.isArray(db.settings?.contactInquiries)
      ? db.settings.contactInquiries
      : [];
    return NextResponse.json({ success: true, requests });
  } catch (err: any) {
    console.error('Fetch requests error:', err);
    return NextResponse.json({ error: 'Failed to fetch customer requests' }, { status: 500 });
  }
}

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

    const body = await req.json();
    const { requestId, status, adminNote, resolved } = body;

    const cleanRequestId = sanitizeString(requestId, 64);
    if (!cleanRequestId) {
      return NextResponse.json({ error: 'Request ID is required' }, { status: 400 });
    }

    const db = getDb();
    if (!db.settings) db.settings = {};
    if (!Array.isArray(db.settings.contactInquiries)) {
      db.settings.contactInquiries = [];
    }

    const index = db.settings.contactInquiries.findIndex(
      (r: any) => r.id === requestId
    );

    if (index === -1) {
      return NextResponse.json({ error: 'Inquiry not found' }, { status: 404 });
    }

    const currentReq = db.settings.contactInquiries[index];

    const ALLOWED_REQUEST_STATUSES = new Set(['New', 'In Progress', 'Resolved']);
    let newStatus = sanitizeString(status, 40) || currentReq.status || 'New';
    if (resolved === true) {
      newStatus = 'Resolved';
    } else if (resolved === false) {
      newStatus = 'In Progress';
    } else if (!ALLOWED_REQUEST_STATUSES.has(newStatus)) {
      return NextResponse.json({ error: 'Invalid inquiry status value.' }, { status: 400 });
    }

    const updated = {
      ...currentReq,
      status: newStatus,
      adminNote:
        adminNote !== undefined
          ? sanitizeString(adminNote, 1000)
          : currentReq.adminNote || '',
      updatedAt: new Date().toISOString(),
      resolvedAt: newStatus === 'Resolved' ? (currentReq.resolvedAt || new Date().toISOString()) : null,
    };

    db.settings.contactInquiries[index] = updated;
    saveDb(db);

    return NextResponse.json({ success: true, request: updated });
  } catch (err: any) {
    console.error('Update request error:', err);
    return NextResponse.json({ error: 'Failed to update request' }, { status: 500 });
  }
}
