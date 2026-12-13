import { NextResponse, type NextRequest } from 'next/server';

// Common hacker probe, scanner, and bot attack paths to block immediately
const BLOCKED_PROBE_PATTERNS = [
  /\.env(\..*)?$/i,
  /\.git(\/.*)?$/i,
  /\.ds_store$/i,
  /\.vscode(\/.*)?$/i,
  /\.ssh(\/.*)?$/i,
  /\.htaccess$/i,
  /\/wp-(admin|login|content|includes|json)/i,
  /\/phpmyadmin/i,
  /\/xmlrpc\.php/i,
  /\/\.aws(\/.*)?$/i,
  /\/config\.(php|json|yml|yaml|ini)/i,
  /\/boaform/i,
  /\/actuator/i,
  /\/vendor\/phpunit/i,
  /\/solr/i,
  /\/autodiscover/i,
  /\/cgi-bin/i,
  /\/server-status/i,
  /\/etc\/passwd/i,
  /\/proc\/self/i,
  /\/trace\.axd/i,
  /\.(bak|old|sql|tar|gz|zip|rar|7z|log|ini|swp|sh|bat|ps1)$/i,
];

// Known automated exploit scanner User-Agent signatures
const BLOCKED_SCANNER_UA = /\b(sqlmap|nikto|acunetix|nessus|masscan|zgrab|gobuster|dirbuster|wpscan|havij)\b/i;

// Dangerous query parameter patterns (SQL injection, XSS, null bytes, path traversal)
const MALICIOUS_PARAM_PATTERNS = [
  /<script\b/i,
  /javascript:/i,
  /vbscript:/i,
  /on(error|load|click|mouseover)\s*=/i,
  /union(\s+all)?\s+select/i,
  /drop\s+table/i,
  /insert\s+into/i,
  /exec(\s|\()+/i,
  /--\s*$/m,
  /\0/,
  /\.\.\//,
  /%2e%2e%2f/i,
  /%2e%2e\\/i,
];

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.razorpay.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://*.razorpay.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.razorpay.com https://*.supabase.co",
  "frame-src 'self' https://*.razorpay.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://*.razorpay.com",
  "frame-ancestors 'none'",
  ...(process.env.NODE_ENV === 'production' ? ['upgrade-insecure-requests'] : []),
].join('; ');

const SENSITIVE_NO_CACHE_PREFIXES = [
  '/api/',
  '/admin',
  '/checkout',
  '/account',
  '/order-confirmation',
  '/pay-balance',
];

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const userAgent = request.headers.get('user-agent') || '';

  // 1. Block known exploit scanners
  if (BLOCKED_SCANNER_UA.test(userAgent)) {
    return new NextResponse(
      JSON.stringify({ error: 'Forbidden: Automated scanner blocked.' }),
      { status: 403, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // 2. Block Malicious Probes & Scanner Bots
  for (const pattern of BLOCKED_PROBE_PATTERNS) {
    if (pattern.test(pathname)) {
      return new NextResponse(
        JSON.stringify({ error: 'Forbidden: Security policy violation.' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }
  }

  // 3. Enforce request body size & JSON content-type on API mutations
  if (pathname.startsWith('/api/')) {
    const contentLengthHeader = request.headers.get('content-length');
    const contentLength = contentLengthHeader ? parseInt(contentLengthHeader, 10) : 0;
    if (Number.isFinite(contentLength) && contentLength > 1_048_576) {
      return new NextResponse(
        JSON.stringify({ error: 'Payload Too Large' }),
        { status: 413, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const method = request.method.toUpperCase();
    const isMutation = method === 'POST' || method === 'PUT' || method === 'PATCH';
    if (isMutation && pathname !== '/api/payment/webhook' && contentLength > 0) {
      const contentType = (request.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('application/json')) {
        return new NextResponse(
          JSON.stringify({ error: 'Unsupported Media Type: Expected application/json.' }),
          { status: 415, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }
  }

  // 4. Reject excessively long query strings (generous 4096 cap for ad UTM params)
  if (search && search.length > 4096) {
    return new NextResponse(
      JSON.stringify({ error: 'Bad Request: Query string exceeds limit.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // 5. Block Malicious Query Parameters (SQLi, XSS, Path Traversal) safely
  if (search) {
    let decodedSearch = search;
    try {
      decodedSearch = decodeURIComponent(search);
    } catch {
      return new NextResponse(
        JSON.stringify({ error: 'Bad Request: Malformed URL encoding.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    for (const pattern of MALICIOUS_PARAM_PATTERNS) {
      if (pattern.test(search) || pattern.test(decodedSearch)) {
        return new NextResponse(
          JSON.stringify({ error: 'Bad Request: Malicious parameters detected.' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }
  }

  // 6. Inject Strict HTTP Security Headers
  const response = NextResponse.next();

  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('X-Download-Options', 'noopen');
  response.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(self "https://checkout.razorpay.com" "https://api.razorpay.com"), interest-cohort=()'
  );
  response.headers.set('X-Permitted-Cross-Domain-Policies', 'none');
  response.headers.set('Content-Security-Policy', CONTENT_SECURITY_POLICY);

  if (pathname.startsWith('/api/')) {
    response.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
  }

  // Prevent proxy/browser caching of private API responses, admin views, checkout & receipts
  if (SENSITIVE_NO_CACHE_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    response.headers.set('Pragma', 'no-cache');
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|brand/|products/|moods/|editorial/|icons/).*)',
  ],
};
