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
  // The IP calculator only needs local assets and Cloudflare's same-origin challenge.
  const csp = ['/tools/ip/', '/id/tools/ip/'].includes(new URL(request.url).pathname)
    ? "default-src 'none'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    : headers.get('Content-Security-Policy');
  headers.set('Content-Security-Policy', csp.replace(/\bscript-src\s+/, "script-src 'nonce-" + nonce + "' "));
  headers.set('Cache-Control', 'private, no-store');
  headers.delete('ETag');
  headers.delete('Last-Modified');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
