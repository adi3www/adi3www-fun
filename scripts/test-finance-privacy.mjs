// Exercise the actual calculator handlers without granting storage or network access.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

let cases = 0;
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
  const win = { addEventListener(event, fn) { this[event] = fn; } };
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

  // Exercise each field through the input handler in the active mode.
  function check(values, expected) {
    for (const [id, value] of Object.entries(values)) {
      element(id).value = value;
      element(id).input();
    }
    const result = element('out').innerHTML;
    const label = name + ' ' + JSON.stringify(values);
    assert.doesNotMatch(result, /Infinity|NaN|∞/, label);
    assert.match(result, expected, label);
    cases++;
  }
  const error = /^<p class="err">[^<]+<\/p>$/;
  const valid = name === 'dca'
    ? { avg: '200k', now: '100k', inv: '500', amt: '300' }
    : { avg: '200k', now: '100k' };
  const expected = name === 'dca' ? /27\.27%/ : /\+100\.00%/;
  for (const id of Object.keys(valid)) {
    for (const value of ['1e309', '1e308k', '1e-999', '1,5k', '1,2,345', '1 2', '1$2', '2kk', '1.2.3', '-1', 'NaN', 'Infinity']) {
      check({ ...valid, [id]: value }, error);
    }
    if (id !== 'amt') check({ ...valid, [id]: '0' }, error);
    check({ ...valid, [id]: '  ' }, /class="hint"/);
    check(valid, expected);
  }
  for (const [avg, now] of [['$200,000.00', '100K'], ['1.5M', '.75m'], [' 1B ', '500m'], ['2e5', '1e5']]) {
    check({ ...valid, avg, now }, expected);
  }
  check({ ...valid, avg: '1.5e39', now: '1.5e39' }, /\$1\.5e\+30b/);
  // Finite inputs can overflow when combined.
  check({ ...valid, avg: '1', now: '1e308' }, error);
  if (name === 'dca') {
    check({ ...valid, avg: '1e308', now: '1', amt: '0' }, error);
    check({ ...valid, inv: '1e308', amt: '1e308' }, error);
    check({ ...valid, avg: '1e-308', inv: '10' }, error);
    check({ ...valid, amt: '0' }, /\+100\.00%/);
  } else {
    check({ avg: '1e308', now: '1' }, error);
    check({ avg: '1.5k', now: '3k' }, /\+100\.00%/);
    check({ avg: '1.5k', now: '375' }, /\+300\.00%/);
    check({ avg: '1.5b', now: '500' }, /\+299,999,900\.00%.*&lt;-99\.99%/);
    element('loss').click();
    for (const loss of ['75abc', '75%abc', '75%%', '7%5', '7 5', '7,5%', '1e309', '75k', '$75', '0', '-100%', '101', '75.5.5']) {
      check({ loss }, error);
    }
    for (const loss of ['75', '75%', ' -75% ', '+75 %']) {
      check({ loss }, /\+300\.00%/);
    }
    check({ loss: '99.999%' }, /&lt;-99\.99%/);
    check({ loss: '37.5%' }, /\+60\.00%/);
  }
}
console.log('ok - DCA and break even calculations, clearing all modes and page history,', cases, 'numeric cases');
