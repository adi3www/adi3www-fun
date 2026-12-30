// Exercise the real calculator module with a small in-memory DOM and clipboard.
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

const root = 'https://adi3www.fun/tools/ip/';
const cases = [
  ['calc', ['calc-in'], ['192.0.2.21/26']],
  ['subnet', ['sub-net', 'sub-prefix', 'sub-count'], ['198.51.100.0/24', '26', '']],
  ['vlsm', ['vlsm-net', 'vlsm-req', 'vlsm-model'], ['203.0.113.0/24', 'demo-lab 42\ndemo-room 12', 'aws']],
  ['range', ['range-in'], ['192.0.2.4 - 192.0.2.7\n198.51.100.0/25']],
  ['check', ['chk-a', 'chk-b'], ['2001:db8::/32', '2001:db8:abcd::/48']]
];
let clipboard = '';
let loads = 0;
const writes = [];
const forbidden = () => assert.fail('unexpected network or storage access');
globalThis.fetch = forbidden;
globalThis.localStorage = globalThis.sessionStorage = { setItem: forbidden };
Object.defineProperty(globalThis, 'navigator', { value: {
  sendBeacon: forbidden, clipboard: { writeText: async (text) => { clipboard = text; } }
} });

async function load(url) {
  const el = new Map();
  const get = (id) => {
    if (!el.has(id)) el.set(id, {
      value: '', focus() {}, querySelectorAll: () => [], classList: { toggle() {} },
      setAttribute() {}, getAttribute: () => id, addEventListener(type, fn) { this[type] = fn; }
    });
    return el.get(id);
  };
  globalThis.location = new URL(url);
  globalThis.history = { replaceState(state, title, path) {
    writes.push(path);
    globalThis.location = new URL(path, location);
  } };
  globalThis.window = { history, I18N: { t: (text) => text }, addEventListener(type, fn) { this[type] = fn; } };
  globalThis.document = {
    getElementById: get, addEventListener(type, fn) { this[type] = fn; },
    querySelectorAll: (q) => q === '#tabs .tab' ? cases.map(([name]) => get(name)) : []
  };
  await import('../tools/ip/ui.js?test=' + ++loads);
  return get;
}

function checkEmpty(get) {
  for (const [, fields] of cases) {
    for (const id of fields) assert.equal(get(id).value, id === 'vlsm-model' ? 'std' : '');
  }
  assert.doesNotMatch(get('out').innerHTML, /data-copylink|demo-lab/);
}

const get = await load(root + '?source=sample');
const shared = [];
for (const [name, fields, vals] of cases) {
  get(name).click();
  fields.forEach((id, i) => { get(id).value = vals[i]; });
  get(fields[0]).input();
  await delay(145);
  document.langchange();
  assert.match(get('out').innerHTML, /data-copylink/);
  assert.equal(clipboard, '');
  assert.equal(location.href, root + '?source=sample');
  document.click({ target: { closest: () => ({ hasAttribute: (key) => key === 'data-copylink' }) } });
  assert.equal(clipboard, root + '#' + name + ':' + encodeURIComponent(JSON.stringify(vals)));
  shared.push(clipboard);
  clipboard = '';
}
assert.deepEqual(writes, [], 'no URL changes while typing, calculating, switching languages or copying');
get('clear-all').click();
checkEmpty(get);

for (const [i, [name, fields, vals]] of cases.entries()) {
  const imported = await load(shared[i]);
  assert.equal(location.href, root, name + ' shared URL must be cleaned');
  assert.deepEqual(fields.map((id) => imported(id).value), vals);
  assert.match(imported('out').innerHTML, /data-copylink/);
  window.pagehide();
  window.pageshow({ persisted: true });
  checkEmpty(imported);
  checkEmpty(await load(location.href));
}
const bad = await load(root + '#calc:%broken');
assert.equal(location.href, root);
checkEmpty(bad);
for (const [name, id, text] of [
  ['calc', 'calc-in', 'invalid input'],
  ['range', 'range-in', '192.0.2.0/24\nprivate-note'],
  ['vlsm', 'vlsm-req', 'demo 12\nprivate-note']
]) {
  bad(name).click();
  if (name === 'vlsm') bad('vlsm-net').value = '203.0.113.0/24';
  bad(id).value = text;
  bad(id).input();
  await delay(145);
  assert.doesNotMatch(bad('out').innerHTML, /data-copylink/);
  assert.equal(location.href, root);
}
assert.equal(clipboard, '');
assert.ok(writes.every((path) => path === '/tools/ip/'));
console.log('ok - IP inputs stay local, explicit sharing, legacy links, clear all, navigation and invalid input');
