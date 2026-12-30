// Accept both browser formats. Never store the payload or log attacker-controlled text.
const limit = 16384;
const directives = new Set(['script-src', 'script-src-elem', 'script-src-attr', 'style-src',
  'style-src-elem', 'style-src-attr', 'img-src', 'connect-src', 'frame-src', 'font-src',
  'worker-src', 'base-uri', 'form-action', 'manifest-src', 'media-src']);
const reply = status => new Response(null, { status, headers: {
  'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Allow: 'POST'
} });

export async function onRequest({ request }) {
  if (request.method !== 'POST') return reply(405);
  const media = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const batch = media === 'application/reports+json';
  if (!batch && media !== 'application/csp-report') return reply(415);
  if (Number(request.headers.get('content-length')) > limit) return reply(413);
  if (!request.body) return reply(400);
  const origin = new URL(request.url).origin;
  const reader = request.body.getReader();
  const buffer = new Uint8Array(limit);
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (size + value.byteLength > limit) {
        await reader.cancel();
        return reply(413);
      }
      buffer.set(value, size);
      size += value.byteLength;
    }
    const data = JSON.parse(new TextDecoder().decode(buffer.subarray(0, size)));
    const reports = batch ? data : [{ type: 'csp-violation', body: data['csp-report'] }];
    if (!Array.isArray(reports) || reports.length < 1 || reports.length > 20) return reply(400);
    const counts = Object.create(null);
    for (const { type, body } of reports) {
      if (type !== 'csp-violation' || !body) return reply(400);
      const doc = new URL(body.documentURL ?? body['document-uri']);
      const name = body.effectiveDirective ?? body['effective-directive'];
      if (doc.origin !== origin || typeof name !== 'string') return reply(400);
      const key = directives.has(name) ? name : 'other';
      counts[key] = (counts[key] || 0) + 1;
    }
    console.info('csp-report-only', counts);
    return reply(204);
  } catch {
    return reply(400);
  }
}
