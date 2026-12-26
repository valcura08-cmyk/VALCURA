import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getDb, saveDb } from '@/lib/db';
import { getContactInquiriesFromCloud, updateContactInquiryInCloud } from '@/lib/cloudDb';
import { parseJsonBody, verifyAdminSessionToken, sanitizeString, verifySameOrigin } from '@/lib/security';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const cookieStore = cookies();
    const sessionCookie = cookieStore.get('valcura_admin_session');
    const auth = verifyAdminSessionToken(sessionCookie?.value);
    if (!auth.valid) {
      return NextResponse.json({ error: 'Unauthorized: Atelier session required' }, { status: 401 });
    }

    const db = getDb();
    const localRequests = Array.isArray(db.settings?.contactInquiries)
      ? db.settings.contactInquiries
      : [];
    const cloudRequests = await getContactInquiriesFromCloud().catch(() => [] as any[]);

    const map = new Map<string, any>();
    localRequests.forEach((r: any) => {
      if (r?.id) map.set(r.id, r);
    });
    cloudRequests.forEach((r: any) => {
      if (r?.id) map.set(r.id, { ...(map.get(r.id) || {}), ...r });
    });

    const requests = Array.from(map.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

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

    const parsedBody = await parseJsonBody(req);
    if (!parsedBody.ok) {
      return NextResponse.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
    }
    const body = parsedBody.data;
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

    let index = db.settings.contactInquiries.findIndex((r: any) => r.id === cleanRequestId);
    let currentReq = index >= 0 ? db.settings.contactInquiries[index] : null;

    if (!currentReq) {
      const cloudRequests = await getContactInquiriesFromCloud().catch(() => [] as any[]);
      currentReq = cloudRequests.find((r: any) => r.id === cleanRequestId) || null;
    }

    if (!currentReq) {
      return NextResponse.json({ error: 'Inquiry not found' }, { status: 404 });
    }

    const ALLOWED_REQUEST_STATUSES = new Set(['New', 'In Progress', 'Resolved']);
    let newStatus = sanitizeString(status, 40) || currentReq.status || 'New';
    if (resolved === true) {
      newStatus = 'Resolved';
    } else if (resolved === false) {
      newStatus = 'In Progress';
    } else if (!ALLOWED_REQUEST_STATUSES.has(newStatus)) {
      return NextResponse.json({ error: 'Invalid inquiry status value.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const updated = {
      ...currentReq,
      status: newStatus,
      adminNote:
        adminNote !== undefined
          ? sanitizeString(adminNote, 1000)
          : currentReq.adminNote || '',
      updatedAt: now,
      resolvedAt: newStatus === 'Resolved' ? (currentReq.resolvedAt || now) : null,
    };

    if (index >= 0) {
      db.settings.contactInquiries[index] = updated;
    } else {
      db.settings.contactInquiries.unshift(updated);
    }
    saveDb(db);

    await updateContactInquiryInCloud(cleanRequestId, {
      status: updated.status,
      adminNote: updated.adminNote,
      updatedAt: updated.updatedAt,
      resolvedAt: updated.resolvedAt,
    });

    return NextResponse.json({ success: true, request: updated });
  } catch (err: any) {
    console.error('Update request error:', err);
    return NextResponse.json({ error: 'Failed to update request' }, { status: 500 });
  }
}
