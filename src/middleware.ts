import { NextResponse, type NextRequest } from 'next/server';

// Common hacker probe and bot attack paths to block immediately
const BLOCKED_PROBE_PATTERNS = [
  /\.env(\..*)?$/i,
  /\.git(\/.*)?$/i,
  /\.ds_store$/i,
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
  /\.(bak|old|sql|tar|gz|zip|rar|7z|log|ini|swp)$/i,
];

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
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com https://accounts.google.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com https://checkout.razorpay.com https://*.supabase.co https://accounts.google.com",
  "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://accounts.google.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // 1. Block Malicious Probes & Scanner Bots
  for (const pattern of BLOCKED_PROBE_PATTERNS) {
    if (pattern.test(pathname)) {
      return new NextResponse(
        JSON.stringify({ error: 'Forbidden: Security policy violation.' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }
  }

  // 2. Reject excessively long query strings
  if (search && search.length > 2048) {
    return new NextResponse(
      JSON.stringify({ error: 'Bad Request: Query string exceeds limit.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // 3. Block Malicious Query Parameters (SQLi, XSS, Path Traversal) safely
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

  // 4. Inject Strict HTTP Security Headers
  const response = NextResponse.next();

  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), interest-cohort=()'
  );
  response.headers.set('X-Permitted-Cross-Domain-Policies', 'none');
  response.headers.set('Content-Security-Policy', CONTENT_SECURITY_POLICY);

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|brand/|products/|moods/|editorial/|icons/).*)',
  ],
};
