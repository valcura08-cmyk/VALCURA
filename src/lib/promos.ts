export interface PromoOffer {
  code: string;
  title: string;
  description: string;
  discountPercent: number;
  minOrderAmount: number;
  active: boolean;
}

export interface PromoEvaluation {
  valid: boolean;
  code: string;
  offer: PromoOffer | null;
  subtotal: number;
  discountAmount: number;
  finalTotal: number;
  amountNeededForMin: number;
  error?: string;
}

export const PROMO_OFFERS: PromoOffer[] = [
  {
    code: 'NEWYEAR2K27',
    title: 'New Year Sale',
    description: 'Flat 20% off on orders above ₹799',
    discountPercent: 20,
    minOrderAmount: 799,
    active: true,
  },
];

export function normalizePromoCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').trim().toUpperCase().slice(0, 32);
}

export function evaluatePromoCode(rawCode: unknown, subtotalRupees: number): PromoEvaluation {
  const safeSubtotal = Math.max(0, Math.round(Number(subtotalRupees) || 0));
  const code = normalizePromoCode(rawCode);

  if (!code) {
    return {
      valid: false,
      code: '',
      offer: null,
      subtotal: safeSubtotal,
      discountAmount: 0,
      finalTotal: safeSubtotal,
      amountNeededForMin: 0,
    };
  }

  const offer = PROMO_OFFERS.find((o) => o.code === code) || null;
  if (!offer || !offer.active) {
    return {
      valid: false,
      code,
      offer: null,
      subtotal: safeSubtotal,
      discountAmount: 0,
      finalTotal: safeSubtotal,
      amountNeededForMin: 0,
      error: `Promo code "${code}" is invalid or not currently active.`,
    };
  }

  if (safeSubtotal < offer.minOrderAmount) {
    const needed = offer.minOrderAmount - safeSubtotal;
    return {
      valid: false,
      code: offer.code,
      offer,
      subtotal: safeSubtotal,
      discountAmount: 0,
      finalTotal: safeSubtotal,
      amountNeededForMin: needed,
      error: `${offer.code} is valid on orders of ₹${offer.minOrderAmount} & above. Add ₹${needed} more to unlock ${offer.discountPercent}% off.`,
    };
  }

  const rawDiscount = Math.round((safeSubtotal * offer.discountPercent) / 100);
  const discountAmount = Math.max(0, Math.min(Math.max(0, safeSubtotal - 1), rawDiscount));
  const finalTotal = Math.max(1, safeSubtotal - discountAmount);

  return {
    valid: true,
    code: offer.code,
    offer,
    subtotal: safeSubtotal,
    discountAmount,
    finalTotal,
    amountNeededForMin: 0,
  };
}
