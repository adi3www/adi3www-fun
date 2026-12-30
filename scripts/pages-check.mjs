import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
if (process.env.CF_PAGES === '1') {
  execFileSync('npm', ['run','journal'], {stdio: 'inherit'});
  execFileSync('npm', ['test'], {stdio: 'inherit'});
  const count = execFileSync('git', ['rev-list', '--count', 'HEAD'], {encoding:'utf8'}).trim();
  const shallow = execFileSync('git', ['rev-parse', '--is-shallow-repository'], {encoding:'utf8'}).trim();
  appendFileSync('sitemap.xml', '<!-- Preview build. History size ' + count + '. Shallow ' + shallow + '. -->\n');
}
