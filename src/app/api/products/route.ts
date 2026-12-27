import { NextRequest, NextResponse } from 'next/server';
import { getEffectiveProducts } from '@/lib/cloudDb';
import { checkRateLimit, getClientIp, sanitizeString } from '@/lib/security';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`products-read:${clientIp}`, 60, 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Wait ${rate.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const products = await getEffectiveProducts();
    const { searchParams } = new URL(req.url);
    const idParam = sanitizeString(searchParams.get('id') || '', 64).toLowerCase();
    const slugParam = sanitizeString(searchParams.get('slug') || '', 64).toLowerCase();

    if (idParam || slugParam) {
      const matched = products.find(
        (p) =>
          (idParam && p.id.toLowerCase() === idParam) ||
          (slugParam && p.slug.toLowerCase() === slugParam)
      );

      if (!matched) {
        return NextResponse.json(
          { success: false, error: 'Product not found.' },
          { status: 404, headers: { 'Cache-Control': 'no-store' } }
        );
      }

      return NextResponse.json(
        { success: true, product: matched },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      { success: true, products },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    console.error('Products fetch error:', err);
    return NextResponse.json(
      { success: false, error: 'Unable to load catalog.' },
      { status: 500 }
    );
  }
}
