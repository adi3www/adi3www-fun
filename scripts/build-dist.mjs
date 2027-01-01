// Cloudflare discovers functions/ separately. Only publish known browser assets.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { discover, origin } from './site-index.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(root, 'dist');
const pages = discover();
const files = [
  '_headers', '_routes.json', '_redirects', '.well-known/security.txt',
  'robots.txt', 'llms.txt', 'sitemap.xml', 'bd2af4ba86a5eb8bf3c1f6d7eede81ad.txt',
  '404.html', 'apple-touch-icon.png', 'favicon.ico', 'favicon-32.png',
  'style.css', 'gtag-init.js',
  'tools/examples.js', 'tools/ip/core.js', 'tools/ip/ui.js', 'tools/ip/ip.css',
  'tools/be/be.js', 'tools/dca/dca.js',
  ...['', 'about/', 'privacy/', 'tools/', 'tools/be/', 'tools/dca/', 'tools/ip/'].map(dir => dir + 'social-preview.png'),
  ...pages.map(page => page.file)
];

fs.rmSync(output, { recursive: true, force: true });
for (const file of files) {
  const source = path.join(root, file);
  const dest = path.join(output, file);
  if (!dest.startsWith(output + path.sep) || fs.realpathSync(source) !== source || !fs.statSync(source).isFile()) {
    throw new Error('Invalid publish path ' + file);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(source, dest);
}
// Version both image URLs from the exact PNG being published. Leave canonical URLs alone.
for (const { indexed, file, url, html } of pages) {
  if (!indexed) continue;
  const image = url + 'social-preview.png';
  const bytes = fs.readFileSync(path.join(output, image.slice(1)));
  const version = createHash('sha256').update(bytes).digest('hex').slice(0, 10);
  const tag = /(<meta (?:property="og:image"|name="twitter:image") content=")([^"]+)"/g;
  const updated = html.replace(tag, (_, prefix, value) => {
    if (value.split('?')[0] !== origin + image) throw new Error('Wrong preview for ' + file);
    return prefix + origin + image + '?v=' + version + '"';
  });
  if (updated !== html) fs.writeFileSync(path.join(output, file), updated);
}
console.log('ok - wrote ' + files.length + ' public files to dist/');
