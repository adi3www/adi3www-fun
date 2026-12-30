// Exercise the actual calculator handlers without granting storage or network access.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

for (const name of ['dca', 'be']) {
  const inputs = name === 'be' ? ['avg', 'now', 'loss'] : ['avg', 'inv', 'now', 'amt'];
  const elements = new Map();
  let focused;
  const element = id => {
    if (!elements.has(id)) elements.set(id, {
      id, value: '', innerHTML: '', classList: { toggle() {} },
      focus() { focused = id; },
      addEventListener(event, fn) { this[event] = fn; },
      getAttribute(key) { return key === 'data-mode' ? id : null; },
      setAttribute(key, value) { this[key] = value; }
    });
    return elements.get(id);
  };
  const win = { I18N: { t: text => text }, addEventListener(event, fn) { this[event] = fn; } };
  const doc = {
    getElementById: element,
    querySelectorAll(selector) {
      if (selector === 'main input') return inputs.map(element);
      if (selector === '[data-mode]') return ['mc', 'loss'].map(element);
      assert.fail('unexpected selector ' + selector);
    },
    addEventListener(event, fn) { this[event] = fn; }
  };
  const source = fs.readFileSync(new URL('../tools/' + name + '/' + name + '.js', import.meta.url), 'utf8');
  vm.runInNewContext(source, { document: doc, window: win });
  const fill = () => {
    const values = { avg: '200k', now: '100k', inv: '500', amt: '300', loss: '75' };
    for (const id of inputs) {
      element(id).value = values[id];
      element(id).input();
    }
  };
  const empty = () => {
    for (const id of inputs) assert.equal(element(id).value, '');
    assert.match(element('out').innerHTML, /class="hint"/);
    assert.doesNotMatch(element('out').innerHTML, /\d/);
  };
  empty();
  fill();
  assert.match(element('out').innerHTML, name === 'dca' ? /27\.27%/ : /100\.00%/);
  if (name === 'be') {
    element('loss').click();
    assert.match(element('out').innerHTML, /300\.00%/);
  }
  if (name === 'dca') {
    assert.match(element('out').innerHTML, /\$550/);
    assert.match(element('out').innerHTML, /-\$250/);
    assert.match(element('out').innerHTML, /\+45\.45%/);
    element('amt').value = '0';
    element('amt').input();
    assert.match(element('out').innerHTML, /-\$250/);
    assert.match(element('out').innerHTML, /\+100\.00%/);
  }
  doc.langchange();
  assert.equal(element('avg').value, '200k');
  element('clear-all').click();
  empty();
  assert.equal(focused, name === 'be' ? 'loss' : 'avg');
  if (name === 'be') {
    assert.equal(element('loss')['aria-pressed'], 'true');
    element('mc').click();
    empty();
    fill();
    element('clear-all').click();
    empty();
    assert.equal(focused, 'avg');
  }
  fill();
  win.pagehide();
  empty();
  fill();
  win.pageshow({ persisted: true });
  empty();
}
console.log('ok - DCA and break even calculations, clearing all modes and page history');
