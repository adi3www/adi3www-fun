import { retired } from '../scripts/retired.mjs';

// Pages Functions may not inherit _headers. Keep this fallback in sync via npm test.
const defaults = {
  'Content-Security-Policy': "default-src 'none'; img-src 'self' data: https://*.google-analytics.com https://*.googletagmanager.com; style-src 'self'; script-src 'self' https://static.cloudflareinsights.com https://*.googletagmanager.com; connect-src 'self' https://cloudflareinsights.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload'
};

export async function onRequest({ request, next }) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return next();

  const url = new URL(request.url);
  if (retired.some(rule => rule.endsWith('*') ? url.pathname.startsWith(rule.slice(0, -1)) : url.pathname === rule)) {
    const body = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<title>page removed | adiew</title><link rel="stylesheet" href="/style.css">' +
      '<body class="page-center"><main><h1>410</h1><p>this page has been removed.</p><a href="/">[ home ]</a></main></body></html>';
    return new Response(request.method === 'HEAD' ? null : body, {
      status: 410, headers: { ...defaults, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Content-Type': 'text/html; charset=utf-8' }
    });
  }

  // Don't revalidate a cached body whose injected script carries a previous nonce.
  const incoming = new Headers(request.headers);
  incoming.delete('If-None-Match');
  incoming.delete('If-Modified-Since');
  const response = await next(request, { headers: incoming });
  if (!/^text\/html\b/i.test(response.headers.get('Content-Type') || '')) return response;

  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(defaults)) {
    if (!headers.has(key)) headers.set(key, value);
  }

  // Cloudflare reads this header and applies the nonce to its own injected scripts.
  // Never grant it to arbitrary inline scripts in the HTML.
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
  // Keep analytics off the calculators and the privacy notice.
  const csp = /^\/(?:tools\/(?:ip|dca|be)|privacy)\/$/.test(url.pathname)
    ? "default-src 'none'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    : headers.get('Content-Security-Policy');
  const enforced = csp.replace(/\bscript-src\s+/, "script-src 'nonce-" + nonce + "' ");
  headers.set('Content-Security-Policy', enforced);

  // Trial a narrower tag-manager host list and disable workers in the trial.
  // Keep the same nonce so Cloudflare challenges work under both policies.
  const trial = enforced.replaceAll('https://*.googletagmanager.com', 'https://www.googletagmanager.com');
  headers.set('Reporting-Endpoints', 'csp="' + url.origin + '/csp-report"');
  headers.set('Content-Security-Policy-Report-Only', trial +
    "; script-src-attr 'none'; worker-src 'none'; report-uri /csp-report; report-to csp");
  headers.set('Cache-Control', 'private, no-store');
  headers.delete('ETag');
  headers.delete('Last-Modified');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
