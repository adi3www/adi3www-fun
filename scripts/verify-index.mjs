import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { discover, origin, sitemapHeader } from './site-index.mjs';
import { validDate } from './page-dates.mjs';

const read = (name) => fs.readFileSync(new URL('../' + name, import.meta.url), 'utf8');

function verifyPages(pages) {
  for (const { url, html } of pages) {
    assert.match(html, /<html lang="en">/, url);
    if (['/tools/dca/', '/tools/be/', '/tools/ip/'].includes(url)) {
      assert.doesNotMatch(html, /gtag-init|googletagmanager|google-analytics|cloudflareinsights/i, 'unexpected analytics ' + url);
      assert.match(html, /id="clear-all"/, 'missing clear button ' + url);
      assert.match(html, /class="privacy"/, 'missing privacy notice ' + url);
      for (const [field] of html.matchAll(/<(?:input|textarea)\b[^>]*>/g)) {
        assert.match(field, /autocomplete="off"/, 'field autocomplete enabled ' + url);
      }
    }
  }
}

export function verifyIndex() {
  const pages = discover().filter((page) => page.indexed);
  const expected = pages.map((page) => origin + page.url).sort();
  const xml = read('sitemap.xml');
  const footer = '</urlset>\n';
  assert.ok(xml.startsWith(sitemapHeader) && xml.endsWith(footer), 'invalid sitemap envelope');
  const body = xml.slice(sitemapHeader.length, -footer.length);
  const entries = [...body.matchAll(/  <url>\n    <loc>([^<>&\s]+)<\/loc>\n(?:    <lastmod>([^<]+)<\/lastmod>\n)?  <\/url>\n/g)];
  assert.equal(entries.map((m) => m[0]).join(''), body, 'unexpected or broken XML');
  assert.deepEqual(entries.map((m) => m[1]).sort(), expected, 'sitemap does not match public pages');
  verifyPages(pages);
  const dates = new Map(entries.map(([, url, date]) => [url, date && validDate(date, url)]));
  assert.ok(dates.size && dates.size === entries.length, 'empty or duplicate sitemap');
  const guide = read('llms.txt');
  assert.match(guide, /^# adiew — unfiltered mind\n\n> /);
  const links = [...guide.matchAll(/^- \[.+\]\((https:\/\/[^)]+)\)/gm)].map((m) => m[1]);
  assert.deepEqual(links.filter((url) => url.startsWith(origin + '/')).sort(), expected, 'llms.txt is out of sync');
  assert.match(read('robots.txt'), /^Sitemap:\s*https:\/\/adi3www\.fun\/sitemap\.xml\s*$/mi);
  console.log('validated sitemap, robots.txt and llms.txt');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) verifyIndex();
