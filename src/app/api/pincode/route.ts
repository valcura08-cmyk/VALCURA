import { NextRequest, NextResponse } from 'next/server';
import {
  findCanonicalStateName,
  matchCityInState,
  resolveFallbackFromPincode,
} from '@/data/indiaLocations';
import { checkRateLimit, getClientIp } from '@/lib/security';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`pincode_lookup:${clientIp}`, 60, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many PIN lookup requests. Please wait a moment.' },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(req.url);
  const code = (searchParams.get('code') || '').trim();

  if (!/^[1-9]\d{5}$/.test(code)) {
    return NextResponse.json(
      { success: false, error: 'Please enter a valid 6-digit Indian PIN code.' },
      { status: 400 }
    );
  }

  // 1. Live India Post PIN Lookup (with fast 3.5s timeout)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(`https://api.postalpincode.in/pincode/${code}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    clearTimeout(timer);

    if (res.ok) {
      const payload = await res.json();
      const first = Array.isArray(payload) ? payload[0] : null;
      const postOffice =
        first?.Status === 'Success' && Array.isArray(first.PostOffice) && first.PostOffice[0]
          ? first.PostOffice[0]
          : null;

      if (postOffice) {
        const canonicalState =
          findCanonicalStateName(postOffice.State) || postOffice.State || '';
        const rawCity =
          postOffice.Block && postOffice.Block !== 'NA'
            ? postOffice.Block
            : postOffice.District || postOffice.Division || postOffice.Name || '';
        const matchedCity =
          matchCityInState(canonicalState, postOffice.District || rawCity) ||
          matchCityInState(canonicalState, rawCity) ||
          postOffice.District ||
          rawCity;

        if (canonicalState) {
          return NextResponse.json({
            success: true,
            pincode: code,
            state: canonicalState,
            city: matchedCity,
            district: postOffice.District || matchedCity,
            postOffice: postOffice.Name || '',
            source: 'india-post',
          });
        }
      }

      if (first?.Status === 'Error') {
        const fallback = resolveFallbackFromPincode(code);
        if (!fallback) {
          return NextResponse.json(
            { success: false, error: `PIN code ${code} was not found in India Post directory.` },
            { status: 404 }
          );
        }
      }
    }
  } catch {
    // Gracefully fall back to prefix resolver below
  }

  // 2. Deterministic Postal Prefix Fallback
  const fallback = resolveFallbackFromPincode(code);
  if (fallback) {
    return NextResponse.json({
      success: true,
      pincode: code,
      state: fallback.state,
      city: fallback.city,
      district: fallback.city,
      postOffice: '',
      source: 'postal-prefix',
    });
  }

  return NextResponse.json(
    { success: false, error: `Could not verify PIN code ${code}.` },
    { status: 404 }
  );
}
