// Cloudflare discovers functions/ separately. Only publish known browser assets.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { discover } from './site-index.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(root, 'dist');
const files = [
  '_headers', '_routes.json', '_redirects', '.well-known/security.txt',
  'robots.txt', 'llms.txt', 'sitemap.xml', 'bd2af4ba86a5eb8bf3c1f6d7eede81ad.txt',
  '404.html', 'apple-touch-icon.png', 'favicon.ico', 'favicon-32.png',
  'style.css', 'gtag-init.js', 'home-links.js', 'i18n.js', 'journal/journal.css',
  'tools/examples.js', 'tools/ip/core.js', 'tools/ip/ui.js', 'tools/ip/ip.css',
  'tools/be/be.js', 'tools/dca/dca.js',
  ...['', 'about/', 'journal/', 'tools/', 'tools/be/', 'tools/dca/', 'tools/ip/'].map(dir => dir + 'social-preview.png'),
  ...discover().map(page => page.file)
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
console.log('ok - wrote ' + files.length + ' public files to dist/');
