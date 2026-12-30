// Validate the actual publish directory without network access during builds.
// External requests are opt-in and run only on the trusted weekly/manual job.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';
import { origin } from './site-index.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const external = new Map();
const errors = new Set();
const files = new Set(fs.readdirSync(dist, { recursive: true }).filter(file =>
  fs.statSync(path.join(dist, file)).isFile()).map(file => file.split(path.sep).join('/')));
const read = file => fs.readFileSync(path.join(dist, file), 'utf8');
const markup = new Map();
let checked = 0;

function check(file, raw, sponsored = false) {
  if (/^(data:|mailto:|tel:)/i.test(raw)) return;
  const base = origin + '/' + file.replace(/index\.html$/, '');
  try {
    const url = new URL(raw.replaceAll('&amp;', '&'), base);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) throw Error('expected https');
    if (url.origin !== origin) {
      url.hash = '';
      const target = sponsored ? url.origin + '/' : url.href;
      external.set(target, sponsored ? 'referral domain only' : 'link');
      return;
    }
    const target = decodeURIComponent(url.pathname.slice(1));
    const fileName = url.pathname.endsWith('/') ? target + 'index.html' :
      files.has(target) ? target : target + '.html';
    if (!files.has(fileName) || fileName.startsWith('_')) throw Error('missing file');
    if (url.hash && fileName.endsWith('.html')) {
      const id = decodeURIComponent(url.hash.slice(1));
      if (!markup.has(fileName)) markup.set(fileName, new Set(
        [...read(fileName).matchAll(/\s(?:id|name)=["']([^"']+)["']/gi)].map(m => m[1])));
      if (!markup.get(fileName).has(id)) throw Error('missing anchor');
    }
    checked++;
  } catch (err) {
    errors.add(file + ' -> ' + raw + ' (' + err.message + ')');
  }
}

for (const file of files) {
  if (file.endsWith('.html')) {
    const text = read(file).replace(/<!--[\s\S]*?-->/g, '');
    for (const [tag] of text.matchAll(/<[a-z][^>]+>/gi)) {
      for (const [, value] of tag.matchAll(/\s(?:src|href|poster|action)=["']([^"']*)["']/gi)) {
        check(file, value, /\brel=["'][^"']*\bsponsored\b/.test(tag));
      }
      if (/ (?:property|name)="(?:og:(?:image|url)|twitter:image)"/.test(tag)) {
        check(file, tag.match(/ content="([^"]+)"/)[1]);
      }
    }
    for (const [, data] of text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      JSON.parse(data, (k, v) => {
        if (k === 'sameAs') for (const link of v) check(file, link);
        if (['url', 'item', 'image'].includes(k) && typeof v === 'string') check(file, v);
        return v;
      });
    }
  } else if (file.endsWith('.css')) {
    for (const [, ref] of read(file).matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) check(file, ref);
  } else if (file.endsWith('.js')) {
    for (const [, ref] of read(file).matchAll(/^\s*import\s+(?:.*?\s+from\s+)?['"]([^'"]+)['"]/gm)) check(file, ref);
  } else if (file === 'sitemap.xml') {
    for (const [, link] of read(file).matchAll(/<loc>([^<]+)<\/loc>/g)) check(file, link);
  } else if (['robots.txt', 'llms.txt', '.well-known/security.txt'].includes(file)) {
    for (const [link] of read(file).matchAll(/https?:\/\/[^\s<")]+/g)) check(file, link);
  }
}
console.log('checked ' + checked + ' local references in dist/');
const expires = Date.parse(read('.well-known/security.txt').match(/^Expires: (.+)$/m)?.[1]);
if (!(expires > Date.now())) errors.add('security.txt is missing a future expiration date');

// Never follow an arbitrary host from page content or an HTTP redirect.
const hosts = new Set([
  'github.com', 'open.spotify.com', 'x.com', 'pump.fun', 'trade.padre.gg', 't.me',
  'www.cloudflare.com', 'www.googletagmanager.com', 'myadcenter.google.com',
  'accounts.google.com', 'adssettings.google.com', 'www.google.com', 'policies.google.com', 'tools.google.com', 'support.google.com'
]);
async function probe(target, method) {
  let url = new URL(target);
  const signal = AbortSignal.timeout(12000);
  for (let redirects = 0; redirects <= 5; redirects++) {
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !hosts.has(url.hostname)) {
      return 'unapproved destination ' + url.hostname;
    }
    const res = await fetch(url, { method, redirect: 'manual', signal,
      headers: { 'User-Agent': 'adi3www.fun link checker (+https://github.com/adi3www/adi3www-fun)' } });
    await res.body?.cancel();
    if (![301, 302, 303, 307, 308].includes(res.status) || !res.headers.has('location')) return res.status;
    url = new URL(res.headers.get('location'), url);
  }
  return 'redirect loop';
}

if (process.argv.includes('--external')) {
  if (expires < Date.now() + 30 * 86400000) errors.add('renew security.txt within 30 days');
  const queue = [...external];
  async function worker() {
    while (queue.length) {
      const [target, label] = queue.shift();
      const info = target + ' (' + label + ')';
      try {
        let status = await probe(target, 'HEAD');
        if (typeof status === 'number' && status >= 400 && status !== 429) {
          status = await probe(target, 'GET');
        }
        if ([404, 410].includes(status)) {
          await wait(1000);
          status = await probe(target, 'GET');
          if ([404, 410].includes(status)) {
            errors.add(status + ' ' + info);
            continue;
          }
        }
        if (status >= 200 && status < 300) console.log(status + ' ' + info);
        else console.warn('::warning::unverified ' + info + ' (' + status + ')');
      } catch (err) {
        console.warn('::warning::unverified ' + info + ' (' + err.name + ')');
      }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
}
if (errors.size) {
  for (const issue of errors) console.error('::error::' + issue.replace(/[\r\n]+/g, ' '));
  process.exitCode = 1;
}
