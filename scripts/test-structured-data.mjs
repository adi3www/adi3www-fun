import assert from 'node:assert/strict';
import { discover, origin } from './site-index.mjs';

const calculatorNames = {
  dca: 'memecoin dca calculator',
  be: 'crypto break even calculator',
  ip: 'ip subnet calculator'
};
const pages = new Map();
for (const { url, html, indexed } of discover()) {
  // Keep auto-discovery open to other hand-written pages without a profile.
  if (!indexed || !/^\/(?:$|(?:about|privacy|tools(?:\/(?:dca|be|ip))?)\/$)/.test(url)) continue;
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length, 1, url + ' needs one JSON-LD block');
  const data = JSON.parse(blocks[0][1]);
  assert.equal(data['@context'], 'https://schema.org', url);
  pages.set(origin + url, { html, graph: data['@graph'] });
}

const home = pages.get(origin + '/');
const [site, page] = home.graph;
const person = site.publisher;
assert.equal(site['@type'], 'WebSite');
assert.equal(site['@id'], origin + '/#website');
assert.equal(site.url, origin + '/');
assert.equal(site.inLanguage, 'en');
assert.equal(site.name, 'adiew');
assert.equal(page.about['@id'], origin + '/#person');
assert.equal(page.isPartOf['@id'], site['@id']);
assert.equal(person['@type'], 'Person');
assert.equal(person['@id'], page.about['@id']);
assert.equal(person.name, site.name);
assert.equal(person.alternateName, 'adi3www');
assert.equal(person.url, origin + '/about/');
assert.ok(person.sameAs.includes('https://github.com/adi3www'));
assert.ok(person.sameAs.includes('https://x.com/adi3www'));
const pumpProfile = 'https://pump.fun/profile/adi3www';
const pumpReferral = 'https://pump.fun/u/adi3www';
assert.ok(person.sameAs.includes(pumpProfile));
assert.ok(!person.sameAs.includes(pumpReferral));
assert.equal(new Set(person.sameAs).size, person.sameAs.length);
for (const url of person.sameAs) {
  const menuUrl = url === pumpProfile ? pumpReferral : url;
  assert.ok(home.html.includes('href="' + menuUrl + '"'), 'missing menu link ' + menuUrl);
  assert.ok(['x.com', 'github.com', 'pump.fun', 'open.spotify.com'].includes(new URL(url).hostname), 'unexpected identity link ' + url);
}

for (const [url, { graph, html }] of pages) {
  if (url === site.url) continue;
  const [main, crumbs] = graph;
  const profile = origin + '/about/';
  assert.equal(main.url, url, url);
  assert.ok(main['@id'].startsWith(url + '#'), url);
  assert.equal(main.inLanguage, 'en', url);
  assert.equal(main.isPartOf['@id'], site['@id'], url);
  assert.equal(crumbs['@type'], 'BreadcrumbList', url);
  assert.equal(crumbs.itemListElement.at(-1).item, url, url);
  if (url === profile) {
    assert.equal(main['@type'], 'ProfilePage', url);
    const owner = main.mainEntity;
    for (const key of ['@type', '@id', 'name', 'alternateName', 'image', 'sameAs']) {
      assert.deepEqual(owner[key], person[key], url + ' ' + key);
    }
    assert.equal(owner.url, profile);
    const roles = ['accountant', 'musician', 'tinkerer', 'degen'];
    assert.equal(owner.description, roles.join(', '));
    assert.deepEqual(owner.jobTitle, roles.slice(0, 2));
    for (const role of roles) assert.ok(html.includes('[ ' + role + ' ]</h2>'), role);
    assert.ok(owner.knowsAbout.includes('artificial intelligence'));
    continue;
  }
  assert.equal(pages.get(profile).graph[0].mainEntity['@id'], main.author['@id'], url);
  assert.equal(main.author['@type'], 'Person', url);
  if (url === origin + '/privacy/') assert.equal(main['@type'], 'WebPage');
  assert.equal(main.author.name, person.name, url);
  assert.equal(main.author.url, profile, url);
  const tool = url.match(/\/tools\/(dca|be|ip)\/$/)?.[1];
  if (tool) {
    assert.equal(main['@type'], 'WebApplication', url);
    assert.equal(main.name, calculatorNames[tool], url);
    assert.equal(main.alternateName, html.match(/<h1>([^<]+)<\/h1>/)[1], url);
    const title = html.match(/<title>([^<]+)<\/title>/)[1].replaceAll('&amp;', '&');
    const desc = html.match(/<meta name="description" content="([^"]+)">/)[1].replaceAll('&amp;', '&');
    assert.ok(title.startsWith(main.name + ' – ') && title.endsWith(' | adiew'), url);
    assert.ok(title.length <= 70 && desc.length >= 50 && desc.length <= 160, url);
    assert.equal(main.description, desc, url);
  }
}
console.log('ok - one adiew identity, profile and authorship across ' + pages.size + ' managed pages');
