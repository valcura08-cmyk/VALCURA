import { getExpectedStatesForPincode } from '@/data/indiaLocations';

export interface SmartCheckoutInput {
  fullName: string;
  email: string;
  phone: string;
  addressLine1: string;
  pincode: string;
  state: string;
  city: string;
  detectedPinState?: string | null;
}

export interface SmartCheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface SmartValidationReport {
  valid: boolean;
  score: number;
  emailSuggestion: string | null;
  errors: Record<string, string>;
  warnings: string[];
  checks: SmartCheckItem[];
}

const EMAIL_DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'hotmal.com': 'hotmail.com',
  'icloud.co': 'icloud.com',
};

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  '10minutemail.com',
  'guerrillamail.com',
  'yopmail.com',
  'throwawaymail.com',
  'fakeinbox.com',
]);

const TEST_STRING_PATTERNS = /^(test|testing|asdf|qwerty|abc|xyz|none|nil|na|n\/a|demo|sample|dummy|fake|user|admin)$/i;

export function normalizeIndianMobile(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

function isSuspiciousPhone(digits: string): boolean {
  if (!/^[6-9]\d{9}$/.test(digits)) return true;
  // Reject all identical digits (e.g. 9999999999) or well-known dummy sequences
  if (/^(\d)\1{9}$/.test(digits)) return true;
  if (
    digits === '9876543210' ||
    digits === '9999999999' ||
    digits === '8888888888' ||
    digits === '7777777777' ||
    digits === '6666666666' ||
    digits === '9012345678'
  ) {
    return true;
  }
  return false;
}

/**
 * VALCURA Smart AI Integrity Validator
 * Runs identical intelligence both in real-time UI and strictly on the server before creating an order.
 */
export function validateOrderSmartly(input: SmartCheckoutInput): SmartValidationReport {
  const errors: Record<string, string> = {};
  const warnings: string[] = [];
  let emailSuggestion: string | null = null;

  const fullName = (input.fullName || '').trim();
  const email = (input.email || '').trim().toLowerCase();
  const phone = normalizeIndianMobile(input.phone || '');
  const addressLine1 = (input.addressLine1 || '').trim();
  const pincode = (input.pincode || '').trim();
  const state = (input.state || '').trim();
  const city = (input.city || '').trim();

  // 1. Name check
  const nameWords = fullName.split(/\s+/).filter(Boolean);
  const nameValid =
    fullName.length >= 2 &&
    fullName.length <= 100 &&
    /[a-zA-Z]{2,}/.test(fullName) &&
    !/^\d+$/.test(fullName) &&
    !TEST_STRING_PATTERNS.test(fullName) &&
    !/(.)\1{4,}/.test(fullName);

  if (!fullName) {
    errors.fullName = 'Full name is required.';
  } else if (!nameValid) {
    errors.fullName = 'Please enter a valid customer name (no dummy text or numbers).';
  } else if (nameWords.length === 1 && fullName.length < 4) {
    warnings.push('Tip: Adding your surname helps courier delivery.');
  }

  // 2. Email check + typo smart suggestion
  const emailFormatValid =
    email.length <= 254 &&
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(email);
  const emailParts = email.split('@');
  const emailDomain = emailParts[1] || '';

  if (emailDomain && EMAIL_DOMAIN_TYPOS[emailDomain]) {
    emailSuggestion = `${emailParts[0]}@${EMAIL_DOMAIN_TYPOS[emailDomain]}`;
  }

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!emailFormatValid) {
    errors.email = 'Please enter a valid email address.';
  } else if (DISPOSABLE_DOMAINS.has(emailDomain)) {
    errors.email = 'Disposable email addresses cannot be used for insured order receipts.';
  } else if (emailSuggestion) {
    warnings.push(`Did you mean ${emailSuggestion}?`);
  }

  // 3. Indian +91 10-digit Mobile check
  const phoneValid = !isSuspiciousPhone(phone);
  if (!phone) {
    errors.phone = '10-digit Indian mobile number is required.';
  } else if (!/^[6-9]\d{9}$/.test(phone)) {
    errors.phone = 'Enter a valid 10-digit Indian mobile number (+91) starting with 6, 7, 8, or 9.';
  } else if (!phoneValid) {
    errors.phone = 'Please enter your active personal mobile number (dummy numbers are blocked).';
  }

  // 4. Address Line check
  const addressValid =
    addressLine1.length >= 6 &&
    addressLine1.length <= 280 &&
    /[a-zA-Z]/.test(addressLine1) &&
    !TEST_STRING_PATTERNS.test(addressLine1) &&
    !/(.)\1{5,}/.test(addressLine1);

  if (!addressLine1) {
    errors.addressLine1 = 'Complete street/house address line is required.';
  } else if (!addressValid) {
    errors.addressLine1 = 'Please enter your complete house/flat number, building, and street name.';
  }

  // 5. PIN Code & State/City cross-verification
  const pinValid = /^[1-9]\d{5}$/.test(pincode);
  if (!pincode) {
    errors.pincode = '6-digit Indian PIN code is required.';
  } else if (!pinValid) {
    errors.pincode = 'Please enter a valid 6-digit Indian PIN code.';
  }

  if (!state) {
    errors.state = 'Please select your State.';
  }
  if (!city) {
    errors.city = 'Please select your City.';
  }

  let pinStateMatch = true;
  if (pinValid && state) {
    const allowedStates = getExpectedStatesForPincode(pincode);
    if (
      input.detectedPinState &&
      input.detectedPinState.toLowerCase() !== state.toLowerCase()
    ) {
      pinStateMatch = false;
      errors.state = `PIN ${pincode} belongs to ${input.detectedPinState}. Please match State & City with your PIN code.`;
    } else if (
      allowedStates.length > 0 &&
      !allowedStates.some((s) => s.toLowerCase() === state.toLowerCase())
    ) {
      pinStateMatch = false;
      errors.state = `PIN ${pincode} usually belongs to ${allowedStates[0]}. Please verify your State or PIN code.`;
    }
  }

  const checks: SmartCheckItem[] = [
    {
      id: 'identity',
      label: 'Customer Identity & Email',
      passed: Boolean(fullName && nameValid && email && emailFormatValid && !errors.email),
      detail: errors.fullName || errors.email || (emailSuggestion ? `Verify ${emailSuggestion}` : 'Verified'),
    },
    {
      id: 'phone',
      label: 'Indian +91 Mobile Number',
      passed: Boolean(phone && phoneValid && !errors.phone),
      detail: errors.phone || `+91 ${phone} Valid`,
    },
    {
      id: 'address',
      label: 'Delivery Address Line',
      passed: Boolean(addressLine1 && addressValid && !errors.addressLine1),
      detail: errors.addressLine1 || 'Complete Address Ready',
    },
    {
      id: 'geo',
      label: 'PIN Code ↔ State & City Match',
      passed: Boolean(pinValid && state && city && pinStateMatch && !errors.state && !errors.city),
      detail:
        errors.pincode ||
        errors.state ||
        errors.city ||
        `${city}, ${state} (${pincode})`,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);
  const valid = Object.keys(errors).length === 0;

  return {
    valid,
    score,
    emailSuggestion,
    errors,
    warnings,
    checks,
  };
}
