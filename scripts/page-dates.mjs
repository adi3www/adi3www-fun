// Content dates are commit dates in Jakarta, never checkout mtimes or deployment dates.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 8e6 }).trimEnd();
const day = (when) => new Date(when + 7 * 3600000).toISOString().slice(0, 10);
export const latest = (...dates) => dates.filter(Boolean).sort().at(-1);

export function validDate(value, source) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString().slice(0, 10) !== value) throw new Error(source + ': invalid date ' + value);
  return value;
}

let historyAvailable = fs.existsSync(cwd + '.git');
if (historyAvailable && git('rev-parse', '--is-shallow-repository') === 'true') {
  if (process.env.CF_PAGES === '1') {
    // Pages can check out a single revision. Only read public history, without credentials.
    git('fetch', '--no-tags', '--unshallow', 'https://github.com/adi3www/adi3www-fun.git', git('rev-parse', 'HEAD'));
  } else {
    console.warn('Shallow checkout. Fetch full history for accurate lastmod dates.');
    historyAvailable = false;
  }
}
if (!historyAvailable && process.env.CF_PAGES === '1') throw new Error('Pages build needs Git history');

function history(paths, options = []) {
  if (!historyAvailable) return [];
  const log = git('log', '--format=%H %ct', ...options, '--', ...paths);
  return log ? log.split('\n').map((row) => {
    const [sha, seconds] = row.split(' ');
    return { sha, date: day(Number(seconds) * 1000) };
  }) : [];
}

// Ignore formatting, analytics, asset version strings and copyright-only updates.
// Retain visible content, link destinations, metadata and structured data.
function significant(text, file) {
  if (file.endsWith('.html')) {
    text = text.replace(/<script\b(?![^>]*application\/ld\+json)[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<link\b[^>]*\brel=["'](?:stylesheet|icon|apple-touch-icon)["'][^>]*>/gi, '')
      .replace(/(?:©|&copy;)\s*\d{4}/gi, '©');
  }
  return text.replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ').trim();
}

export function sourceDate(file, published) {
  const revisions = history([file]);
  if (!revisions.length) return published || (historyAvailable ? day(Date.now()) : undefined);
  const current = significant(fs.readFileSync(cwd + file, 'utf8'), file);
  for (let i = 0; i < revisions.length; i++) {
    const item = revisions[i];
    // Only look at the prior version. Stop at a deletion/recreation boundary.
    if (!git('ls-tree', '--name-only', item.sha, '--', file)) break;
    const old = significant(git('show', item.sha + ':' + file), file);
    if (old !== current) return i ? revisions[i - 1].date : day(Date.now());
    if (i === revisions.length - 1) return published || item.date;
  }
  return revisions[0].date;
}

export function journalDate(posts) {
  // Deleting the latest post is also an update to the list.
  const changes = history([':(glob)content/journal/*.md', ':(exclude)content/journal/_*.md'], ['--diff-filter=ADR']);
  return latest(...posts.map((p) => p.modified), changes.length > 1 && changes[0].date);
}

export function pageDate(file, html) {
  const dates = [sourceDate(file)];
  // Calculator logic is part of the page. Ignore global trackers, styling and cache keys.
  if (file.startsWith('tools/')) {
    const dir = file.slice(0, file.lastIndexOf('/') + 1);
    for (const script of fs.readdirSync(cwd + dir)) {
      if (script.endsWith('.js') && (html.includes('/' + dir + script) || script === 'core.js')) {
        dates.push(sourceDate(dir + script));
      }
    }
  }
  return latest(...dates);
}
