// One set of canonical HTML files drives the sitemap, the AI guide and Pages routes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pageDate, journalDate, validDate, sourceDate, latest } from './page-dates.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
export const origin = 'https://adi3www.fun';
const ignored = new Set(['node_modules', 'functions', 'scripts', 'content', 'dist', 'coverage']);
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
function attr(tag, key) {
  for (const match of tag.matchAll(/\s+([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
    if (match[1].toLowerCase() === key) return match[2] ?? match[3] ?? match[4];
  }
  return '';
}

function* files(dir = '') {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (/^[._]/.test(entry.name) || ignored.has(entry.name)) continue;
    const file = dir + entry.name;
    if (entry.isDirectory()) yield* files(file + '/');
    else if (entry.isFile() && entry.name.endsWith('.html') && entry.name !== '404.html') yield file;
  }
}

// Respect the project's static Pages noindex header rules as well as HTML meta tags.
function excludedByHeader() {
  const patterns = [];
  let route = '';
  for (const line of read('_headers').split(/\r?\n/)) {
    if (line.startsWith('/')) route = line.trim();
    if (route && /^\s+X-Robots-Tag:\s*.*\b(?:noindex|none)\b/i.test(line)) {
      patterns.push(route.split('*'));
    }
  }
  return (url) => patterns.some(([prefix, suffix]) => suffix === undefined ? url === prefix :
    url.startsWith(prefix) && url.endsWith(suffix));
}

export function discover() {
  const excluded = excludedByHeader();
  const pages = [];
  const seen = new Set();
  for (const file of files()) {
    const html = read(file);
    const head = html.split(/<\/head\s*>/i)[0].replace(/<!--[\s\S]*?-->/g, '');
    const meta = head.match(/<meta\b[^>]*>/gi) || [];
    const robots = meta.filter((tag) => /^(robots|googlebot)$/i.test(attr(tag, 'name')));
    const allowIndex = !robots.some((tag) => /\b(noindex|none)\b/i.test(attr(tag, 'content')));
    const url = '/' + file.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '').split('/').map(encodeURIComponent).join('/');
    if (seen.has(url)) throw new Error('Duplicate public path ' + url);
    seen.add(url);
    const indexed = allowIndex && !excluded(url);
    if (indexed) {
      const canonicals = (head.match(/<link\b[^>]*>/gi) || []).filter((tag) => /\bcanonical\b/i.test(attr(tag, 'rel')));
      if (canonicals.length !== 1 || attr(canonicals[0], 'href') !== origin + url) {
        throw new Error(file + ' needs one canonical pointing to ' + origin + url);
      }
    }
    const title = (head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/\s+/g, ' ').trim();
    if (indexed && !title) throw new Error(file + ' has no title');
    pages.push({ file, url, title, indexed, html });
  }
  return pages.sort((a, b) => a.url < b.url ? -1 : a.url > b.url ? 1 : 0);
}

const labels = new Map([
  ['/', ['Homepage']],
  ['/about/', ['About adiew', 'Accounting, music, software projects and onchain interests.']],
  ['/tools/', ['All tools', 'The calculators run in the browser.']],
  ['/tools/dca/', ['DCA calculator', 'Estimate the new average entry market cap after buying more of a token.']],
  ['/tools/be/', ['Break-even calculator', 'Estimate the gain needed to break even from a loss percentage or market cap.']],
  ['/tools/ip/', ['IP subnet calculator', 'Plan IPv4 and IPv6 subnets, merge CIDR blocks and check cloud reserved addresses in the browser. Copy Link includes the active tab’s inputs.']],
  ['/journal/', ['Journal index', 'Personal notes, newest first.']]
]);

function guide(pages) {
  const sections = ['# adiew — unfiltered mind\n\n> Personal site of adiew (@adi3www), an accountant, musician, tinkerer and degen. The site includes free browser-based calculators and a personal journal.'];
  const groups = { About: [], 'Free tools': [], Journal: [], Indonesia: [], 'Other pages': [] };
  for (const { url, title, post } of pages) {
    const [name, description] = labels.get(url) || [title];
    const label = (post ? post.title : name.replace(/ \| adiew$/, '').replaceAll('&amp;', '&'))
      .replace(/[\\[\]*_`<>]/g, '\\$&');
    const section = url.startsWith('/id/') ? 'Indonesia' : url.startsWith('/tools/') ? 'Free tools' : url.startsWith('/journal/') ? 'Journal' :
      labels.has(url) ? 'About' : 'Other pages';
    const note = post?.date || description;
    groups[section].push('- [' + label + '](' + origin + url + ')' + (note ? ': ' + note : ''));
  }
  for (const [name, lines] of Object.entries(groups)) {
    if (lines.length) sections.push('## ' + name + '\n\n' + lines.join('\n'));
  }
  sections.push('## Optional\n\n- [GitHub](https://github.com/adi3www)\n- [X](https://x.com/adi3www)');
  return sections.join('\n\n') + '\n';
}

export const sitemapHeader = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<!-- Generated by npm run build. Edit the HTML pages or Markdown posts. -->\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

function sitemap(pages) {
  if (!pages.length || pages.length > 50000) throw new Error('Invalid sitemap URL count');
  const entries = pages.map(({url, date}) => {
    const loc = origin + url;
    if (loc.length >= 2048) throw new Error('URL too long ' + url);
    const modified = date ? '    <lastmod>' + validDate(date, url) + '</lastmod>\n' : '';
    return '  <url>\n    <loc>' + loc + '</loc>\n' + modified + '  </url>\n';
  });
  const xml = sitemapHeader + entries.join('') + '</urlset>\n';
  if (Buffer.byteLength(xml) > 52428800) throw new Error('Sitemap too large');
  return xml;
}

export function buildIndex(posts) {
  const all = discover();
  const byUrl = new Map(posts.map((p) => [p.path, p]));
  const pages = all.filter((p) => p.indexed);
  const rank = new Map([...labels.keys(), ...byUrl.keys()].map((url, i) => [url, i]));
  pages.sort((a, b) => (rank.get(a.url) ?? Infinity) - (rank.get(b.url) ?? Infinity));
  const translationDate = sourceDate('i18n.js');
  const listDate = journalDate(posts);
  for (const p of pages) {
    p.post = byUrl.get(p.url);
    const translated = p.html.includes('<!-- generated by scripts/locales.mjs -->');
    const source = translated ? p.file.slice(3) : p.file;
    if (p.post) p.date = p.post.modified;
    else if (source === 'journal/index.html') p.date = listDate;
    else p.date = latest(pageDate(source, p.html), translated && translationDate);
  }

  const routes = JSON.parse(read('_routes.json'));
  // Match HTML only. The existing journal wildcard also covers new posts.
  routes.include = [...all.filter((p) => !/^\/(?:id\/)?journal\//.test(p.url)).map((p) => p.url), '/journal/*', '/id/journal/*', '/404', '/csp-report'];
  if (routes.include.length + routes.exclude.length > 100 || [...routes.include, ...routes.exclude].some((r) => r.length > 100)) {
    throw new Error('Pages routing limit reached. Group routes before deploying.');
  }
  const outputs = {
    'sitemap.xml': sitemap(pages), 'llms.txt': guide(pages), '_routes.json': JSON.stringify(routes, null, 2) + '\n'
  };
  for (const [name, contents] of Object.entries(outputs)) fs.writeFileSync(path.join(root, name), contents);
  console.log('sitemap and llms.txt generated for ' + pages.length + ' pages');
}
