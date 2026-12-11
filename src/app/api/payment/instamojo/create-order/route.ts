import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST() {
  return NextResponse.json(
    {
      success: false,
      error: 'Legacy payment endpoint disabled. VALCURA payments are powered exclusively by Razorpay.',
    },
    { status: 410 }
  );
}
