import { NextRequest, NextResponse } from 'next/server';
import { getEffectiveProducts } from '@/lib/cloudDb';
import { evaluateFragranceRecommendation, QuizAnswers } from '@/lib/recommendation';
import { checkRateLimit, getClientIp, sanitizeString, verifySameOrigin } from '@/lib/security';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`rec:${clientIp}`, 30, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  try {
    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request payload.' }, { status: 400 });
    }
    const answers: QuizAnswers = {
      occasion: sanitizeString(body?.occasion, 80) || 'Everyday',
      mood: sanitizeString(body?.mood, 80) || 'Fresh and Uplifting',
      notes: sanitizeString(body?.notes, 80) || 'Citrus and Fresh',
      direction: sanitizeString(body?.direction, 80) || 'Balanced and Unisex',
    };

    const products = await getEffectiveProducts();
    const result = evaluateFragranceRecommendation(answers, products);

    return NextResponse.json(result);
  } catch (err: any) {
    console.error('Recommendation API error:', err);
    return NextResponse.json(
      { error: 'Failed to process recommendation' },
      { status: 500 }
    );
  }
}
