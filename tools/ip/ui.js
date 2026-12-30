import * as ip from './core.js';

const $ = (id) => document.getElementById(id);
const tr = (s, v) => window.I18N.t(s, v);

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

const fmt = (family, v) => ip.formatAddr(family, v);
const cidrText = (family, v, prefix) => fmt(family, v) + '/' + prefix;

function sizeText(n) {
  if (n === 1n) return '1';
  const p = ip.pow2Text(n);
  return p ? ip.fmtCount(n) + ' (' + p + ')' : ip.fmtCount(n);
}

// ------------------------------------------------------------------ binary rows

// bright = network bits, dim = host bits, highlighted = bits borrowed by a split (between prefix and newPrefix)
function bitsHtml(family, value, prefix, newPrefix) {
  const bits = ip.FAMILY_BITS[family];
  const group = family === 4 ? 8 : 16;
  const sep = family === 4 ? '.' : ':';
  const s = ip.toBinary(value, bits);
  const out = [];
  let prevClass = '';
  for (let g = 0; g < bits / group; g++) {
    if (g > 0) {
      out.push(family === 6 && g === 4 ? '<br>' : '<i>' + sep + '</i>');
    }
    let run = '';
    let runClass = '';
    const flush = () => {
      if (run) out.push('<span class="' + runClass + '">' + run + '</span>');
      run = '';
    };
    for (let j = 0; j < group; j++) {
      const i = g * group + j;
      let cls = i < prefix ? 'n' : newPrefix !== undefined && newPrefix !== null && i < newPrefix ? 'x' : 'h';
      if (cls !== 'n' && prevClass === 'n') cls += ' cut';
      if (cls !== runClass) {
        flush();
        runClass = cls;
      }
      run += s[i];
      prevClass = cls.split(' ')[0];
    }
    flush();
  }
  return out.join('');
}

function kv(label, valueHtml, binHtml) {
  return (
    '<div class="kv"><div class="k">' + esc(tr(label)) + '</div><div class="v">' + valueHtml + '</div>' +
    (binHtml ? '<div class="bin">' + binHtml + '</div>' : '') +
    '</div>'
  );
}

const th = (label, cls) => '<th' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(tr(label)) + '</th>';
const note = (s) => ' <span class="note">' + esc(s) + '</span>';
const warnings = (list) => list.map((w) => '<p class="warn">' + esc(tr(w)) + '</p>').join('');
const actions = () => '<p class="actions"><button type="button" class="tab" data-copylink>' + esc(tr('[ copy link ]')) + '</button></p>';

function copyButton(targetId) {
  return '<button type="button" class="tab" data-copy="' + targetId + '">' + esc(tr('[ copy ]')) + '</button>';
}

// ------------------------------------------------------------------ calc tab

function typeValue(c) {
  return esc(tr(c.name)) + (c.rfc ? note(c.rfc) : '');
}

function cloudRows(prefix) {
  const rows = ip.cloudInfo(prefix).map((c) => {
    if (c.id === 'std') {
      return '<div class="row"><span>' + esc(tr(c.label)) + '</span><span>' + ip.fmtCount(c.usable) + ' ' + esc(tr('usable')) + '</span></div>';
    }
    const right = c.ok ? ip.fmtCount(c.usable) + ' ' + esc(tr('usable')) + note(tr('{n} reserved', { n: c.reserved })) : '<span class="note">' + esc(tr(c.why)) + '</span>';
    return '<div class="row"><span>' + esc(tr(c.label)) + '</span><span>' + right + '</span></div>';
  });
  return '<h2 class="sub">' + esc(tr('cloud subnets of this size')) + '</h2>' + rows.join('');
}

function reverseHtml(net) {
  const rz = ip.reverseZones(net);
  const more = rz.total > rz.zones.length ? '<br><span class="note">' + esc(tr('... and {n} more', { n: ip.fmtCount(BigInt(rz.total) - BigInt(rz.zones.length)) })) + '</span>' : '';
  const ptr = esc(ip.reverseName(net.family, net.addr)) + note(tr('ptr for this address'));
  if (net.prefix === net.bits) return ptr;
  const zones = rz.zones.map(esc).join('<br>') + more + (rz.note ? '<br><span class="note">' + esc(tr(rz.note)) + '</span>' : '');
  return ptr + '<br>' + zones;
}

function runCalc([text]) {
  const parsed = ip.parseNetwork(text);
  const hasMask = parsed.prefix !== null;
  const net = ip.calcNetwork(parsed);
  const { family, prefix } = net;
  const f = (v) => fmt(family, v);
  const b = (v) => bitsHtml(family, v, prefix);

  let html = warnings(parsed.warnings);
  if (!hasMask) {
    html += '<p class="warn">' + esc(tr('no netmask given, showing a single host (/{p}). add /24 or a netmask to see a network. classful default masks are obsolete since cidr.', { p: prefix })) + '</p>';
  }

  const cls = ip.classifyBlock(net);
  const rows = [];

  if (family === 4) {
    rows.push(kv('address', esc(f(net.addr)), b(net.addr)));
    rows.push(kv('netmask', esc(f(net.mask)) + ' = ' + prefix, b(net.mask)));
    rows.push(kv('wildcard', esc(f(net.wildcard)), b(net.wildcard)));
    rows.push('<div class="sep"></div>');
    rows.push(kv('network', esc(f(net.network) + '/' + prefix), b(net.network)));
    if (prefix <= 30) {
      rows.push(kv('broadcast', esc(f(net.last)), b(net.last)));
      rows.push(kv('hostmin', esc(f(net.hostMin)), b(net.hostMin)));
      rows.push(kv('hostmax', esc(f(net.hostMax)), b(net.hostMax)));
      rows.push(kv('hosts/net', ip.fmtCount(net.usable)));
    } else if (prefix === 31) {
      rows.push(kv('first', esc(f(net.hostMin)), b(net.hostMin)));
      rows.push(kv('last', esc(f(net.hostMax)), b(net.hostMax)));
      rows.push(kv('hosts/net', '2' + note(tr('point-to-point link, no broadcast (RFC 3021)'))));
    } else {
      rows.push(kv('hosts/net', '1' + note(tr('single host'))));
    }
    rows.push('<div class="sep"></div>');
    rows.push(kv('type', typeValue(cls)));
    rows.push(kv('legacy class', esc(tr('class')) + ' ' + esc(ip.legacyClass(net.network)) + note(tr('obsolete since cidr, shown for reference'))));
    rows.push(kv('reverse dns', reverseHtml(net)));
    html += rows.join('');
    if (hasMask) html += cloudRows(prefix);
  } else {
    const mapped = cls.kind === 'mapped' ? kv('embedded ipv4', esc(ip.formatIPv4(net.addr & 0xffffffffn))) : '';
    rows.push(kv('address', esc(f(net.addr)), b(net.addr)));
    rows.push(kv('expanded', esc(ip.formatIPv6Full(net.addr))));
    rows.push(kv('prefix', '/' + prefix));
    rows.push('<div class="sep"></div>');
    rows.push(kv('network', esc(f(net.network) + '/' + prefix), b(net.network)));
    rows.push(kv('first', esc(f(net.hostMin)), b(net.hostMin)));
    rows.push(kv('last', esc(f(net.hostMax)), b(net.hostMax)));
    rows.push(kv('addresses', esc(sizeText(net.size))));
    if (prefix <= 64) {
      rows.push(kv('/64 subnets', esc(sizeText(1n << BigInt(64 - prefix))) + note(tr('a /64 is the standard size for one lan'))));
    }
    rows.push('<div class="sep"></div>');
    rows.push(kv('type', typeValue(cls)));
    if (mapped) rows.push(mapped);
    rows.push(kv('reverse dns', reverseHtml(net)));
    html += rows.join('');
    html += '<p class="hint">' + esc(tr('ipv6 has no broadcast address and every address in the block is usable. aws reserves the first four and the last address of an ipv6 subnet, and azure ipv6 subnets must be exactly /64.')) + '</p>';
  }
  return html + actions();
}

// ------------------------------------------------------------------ subnet tab

function runSubnet([netText, prefixText, countText]) {
  const parsed = ip.parseNetwork(netText);
  if (parsed.prefix === null) throw new ip.ParseError('give the network with a prefix, like 10.0.0.0/16');
  const net = ip.calcNetwork(parsed);
  const { family } = net;

  let newPrefix;
  let rounded = '';
  if (prefixText.trim()) {
    newPrefix = ip.parsePrefix(prefixText, family);
  } else if (countText.trim()) {
    const n = Number(countText.trim());
    newPrefix = ip.prefixForCount(net, n);
    const actual = 2 ** (newPrefix - net.prefix);
    if (actual !== n) rounded = tr('rounded up to {n} subnets, because subnets come in powers of two', { n: actual });
  } else {
    throw new ip.ParseError('give a new prefix or a number of subnets');
  }

  let html = warnings(parsed.warnings);
  if (rounded) html += '<p class="warn">' + esc(rounded) + '</p>';

  if (newPrefix < net.prefix) {
    const sup = ip.supernetOf(net, newPrefix);
    const f = (v) => fmt(family, v);
    html += '<p class="summary"><strong>' + esc(f(sup.network) + '/' + newPrefix) + '</strong><span>' + esc(tr('smallest block that contains {a} at /{p}', { a: f(net.network) + '/' + net.prefix, p: newPrefix })) + '</span></p>';
    html += kv('original', esc(f(net.network) + '/' + net.prefix), bitsHtml(family, net.network, net.prefix, null));
    html += kv('supernet', esc(f(sup.network) + '/' + newPrefix), bitsHtml(family, sup.network, newPrefix, null));
    html += kv('range', esc(f(sup.network) + ' - ' + f(sup.last)));
    html += kv('addresses', esc(sizeText(sup.size)));
    html += kv('type', typeValue(ip.classifyBlock(sup)));
    return html + actions();
  }

  const res = ip.splitNetwork(net, newPrefix, 256);
  const first = res.subnets[0];
  const f = (v) => fmt(family, v);

  html += '<p class="summary"><strong>' + esc(tr('{n} subnets of /{p}', { n: ip.fmtCount(res.count), p: newPrefix })) + '</strong><span>' +
    esc(family === 4 ? tr('each has {n} usable addresses', { n: ip.fmtCount(first.usable) }) : tr('each has {n} addresses', { n: sizeText(first.size) })) + '</span></p>';
  html += kv('network bits', esc(f(net.network) + '/' + net.prefix), bitsHtml(family, net.network, net.prefix, newPrefix));
  html += kv('new netmask', family === 4 ? esc(f(first.mask) + ' = ' + newPrefix) : '/' + newPrefix, family === 4 ? bitsHtml(4, first.mask, net.prefix, newPrefix) : '');

  const head = family === 4
    ? '<tr>' + th('#') + th('subnet') + th('usable range') + th('broadcast') + th('hosts', 'r') + '</tr>'
    : '<tr>' + th('#') + th('subnet') + th('range') + th('addresses', 'r') + '</tr>';
  const body = res.subnets.map((s, i) => {
    const subnet = esc(f(s.network) + '/' + newPrefix);
    if (family === 4) {
      const range = s.prefix >= 31 ? f(s.hostMin) + (s.hostMin === s.hostMax ? '' : ' - ' + f(s.hostMax)) : f(s.hostMin) + ' - ' + f(s.hostMax);
      return '<tr><td>' + (i + 1) + '</td><td>' + subnet + '</td><td>' + esc(range) + '</td><td>' + (s.prefix >= 31 ? '-' : esc(f(s.last))) + '</td><td class="r">' + ip.fmtCount(s.usable) + '</td></tr>';
    }
    return '<tr><td>' + (i + 1) + '</td><td>' + subnet + '</td><td>' + esc(f(s.network) + ' - ' + f(s.last)) + '</td><td class="r">' + esc(sizeText(s.size)) + '</td></tr>';
  });
  html += '<div class="scroll"><table class="tbl"><thead>' + head + '</thead><tbody>' + body.join('') + '</tbody></table></div>';
  if (res.truncated) {
    html += '<p class="hint">' + esc(tr('showing the first 256 of {n} subnets.', { n: ip.fmtCount(res.count) })) + '</p>';
  }
  return html + actions();
}

// ------------------------------------------------------------------ vlsm tab

function parseRequests(text) {
  const reqs = [];
  const errors = [];
  text.split(/\n+/).map((l) => l.trim()).filter(Boolean).forEach((line, i) => {
    const m = line.match(/^(?:(.*?)[\s:=,]+)?(\d+)$/);
    if (!m) {
      errors.push('line ' + (i + 1) + ': use "name hosts", for example "lan 500"');
      return;
    }
    const hosts = Number(m[2]);
    if (hosts < 1 || hosts > 2 ** 31) {
      errors.push('line ' + (i + 1) + ': hosts must be between 1 and 2147483648');
      return;
    }
    reqs.push({ name: (m[1] || '').trim() || 'net ' + (reqs.length + 1), hosts });
  });
  return { reqs, errors };
}

function runVlsm([netText, reqText, model]) {
  const parsed = ip.parseNetwork(netText);
  if (parsed.prefix === null) throw new ip.ParseError('give the parent network with a prefix, like 10.0.0.0/16');
  const net = ip.calcNetwork(parsed);
  const { reqs, errors } = parseRequests(reqText);
  if (reqs.length === 0) throw new ip.ParseError(errors[0] || 'add at least one subnet, for example "lan 500"');
  if (reqs.length > 500) throw new ip.ParseError('at most 500 subnets at a time');

  const plan = ip.vlsmPlan(net, reqs, model);
  let html = warnings(parsed.warnings.concat(errors));
  if (plan.error) html += '<p class="err">' + esc(tr(plan.error)) + '</p>';

  const pct = Number((plan.used * 1000n) / plan.total) / 10;
  html += '<p class="summary"><strong>' + esc(tr('{pct}% of {net} used', { pct: pct.toFixed(1), net: ip.formatIPv4(net.network) + '/' + net.prefix })) + '</strong><span>' +
    esc(tr('{used} of {total} addresses, {n} reserved per subnet', { used: ip.fmtCount(plan.used), total: ip.fmtCount(plan.total), n: plan.reserve })) + '</span></p>';

  const body = plan.allocations.map((a) => {
    const s = a.net;
    const range = a.prefix >= 31 ? ip.formatIPv4(s.hostMin) : ip.formatIPv4(s.hostMin) + ' - ' + ip.formatIPv4(s.hostMax);
    return '<tr><td>' + esc(a.name) + '</td><td class="r">' + ip.fmtCount(BigInt(a.hosts)) + '</td><td>' + esc(ip.formatIPv4(s.network) + '/' + a.prefix) +
      '</td><td>' + esc(range) + '</td><td class="r">' + ip.fmtCount(a.usable) + '</td><td class="r">' + ip.fmtCount(a.spare) + '</td></tr>';
  });
  html += '<div class="scroll"><table class="tbl"><thead><tr>' + th('name') + th('needed', 'r') + th('subnet') + th('usable range') + th('usable', 'r') + th('spare', 'r') + '</tr></thead><tbody>' +
    body.join('') + '</tbody></table></div>';

  if (plan.free.length) {
    const lines = plan.free.map((c) => ip.formatIPv4(c.addr) + '/' + c.prefix).join('\n');
    html += '<h2 class="sub">' + esc(tr('still free')) + '</h2><pre class="list" id="vlsm-free">' + esc(lines) + '</pre>';
  } else if (!plan.error) {
    html += '<p class="hint">' + esc(tr('the parent network is completely used.')) + '</p>';
  }
  // Don't copy unparsed lines into a link for a partially valid plan.
  return errors.length ? html : html + actions();
}

// ------------------------------------------------------------------ range tab

function runRange([text]) {
  const { items, errors } = ip.parseRangeList(text);
  if (items.length === 0) throw new ip.ParseError(errors[0] || 'enter at least one range, cidr or address');
  if (items.length > 5000) throw new ip.ParseError('at most 5000 lines at a time');

  const result = ip.aggregate(items);
  let html = warnings(errors);
  const lines = result.map((c) => cidrText(c.family, c.addr, c.prefix)).join('\n');

  let total4 = 0n;
  let total6 = 0n;
  for (const c of result) {
    const size = 1n << BigInt(ip.FAMILY_BITS[c.family] - c.prefix);
    if (c.family === 4) total4 += size;
    else total6 += size;
  }
  const totals = [];
  if (total4) totals.push(tr('{n} ipv4 addresses', { n: ip.fmtCount(total4) }));
  if (total6) totals.push(tr('{n} ipv6 addresses', { n: sizeText(total6) }));

  html += '<p class="summary"><strong>' + esc(tr(result.length === 1 ? '{n} entries become {m} cidr block' : '{n} entries become {m} cidr blocks', { n: items.length, m: result.length })) + '</strong><span>' + esc(totals.join(', ')) + '</span></p>';
  html += '<pre class="list" id="range-out">' + esc(lines) + '</pre>';
  const share = errors.length ? '' : ' <button type="button" class="tab" data-copylink>' + esc(tr('[ copy link ]')) + '</button>';
  html += '<p class="actions">' + copyButton('range-out') + share + '</p>';
  return html;
}

// ------------------------------------------------------------------ check tab

function runCheck([aText, bText]) {
  if (!aText.trim() || !bText.trim()) throw new ip.ParseError('fill in both fields');
  const a = ip.parseRangeToken(aText);
  const b = ip.parseRangeToken(bText);
  const rel = ip.relation(a, b);
  const line = (label, x) => kv(label, esc(fmt(x.family, x.start) + ' - ' + fmt(x.family, x.end)) + note(tr('{n} addresses', { n: sizeText(x.end - x.start + 1n) })));
  let html = '<p class="summary"><strong>' + esc(tr(rel.text)) + '</strong></p>';
  html += line('first', a) + line('second', b);
  return html + actions();
}

// ------------------------------------------------------------------ tabs, state, events

const TABS = {
  calc: { fields: ['calc-in'], run: runCalc, empty: 'type an address to see its network, range, type and binary form.' },
  subnet: { fields: ['sub-net', 'sub-prefix', 'sub-count'], run: runSubnet, empty: 'enter a network and a new prefix (or a number of subnets).' },
  vlsm: { fields: ['vlsm-net', 'vlsm-req', 'vlsm-model'], run: runVlsm, empty: 'enter a parent network and the subnets you need.' },
  range: { fields: ['range-in'], run: runRange, empty: 'paste ranges, cidrs or addresses to merge them.' },
  check: { fields: ['chk-a', 'chk-b'], run: runCheck, empty: 'enter two blocks or addresses to compare them.' }
};

const EXAMPLES = {
  calc: ['192.168.0.1/24', '10.20.30.40 255.255.252.0', '172.16.5.4 0.0.15.255', '100.64.1.1/10', '10.0.0.4/31', '2001:db8::/32', 'fe80::1/64'].map((v) => ({ label: v, v: [v] })),
  subnet: [
    { label: '10.0.0.0/16 into /20', v: ['10.0.0.0/16', '20', ''] },
    { label: '192.168.0.0/24 into 4', v: ['192.168.0.0/24', '', '4'] },
    { label: '2001:db8::/32 into /36', v: ['2001:db8::/32', '36', ''] },
    { label: '192.168.5.0/24 to /16', v: ['192.168.5.0/24', '16', ''] }
  ],
  vlsm: [
    { label: 'office network', v: ['10.10.0.0/22', 'lan 500\nservers 120\nwifi 60\ndmz 30\nwan 2', 'std'] },
    { label: 'aws vpc', v: ['10.0.0.0/16', 'public-a 200\nprivate-a 1000\ndb-a 60', 'aws'] }
  ],
  range: [
    { label: 'range to cidr', v: ['10.0.0.1 - 10.0.0.6'] },
    { label: 'merge blocks', v: ['10.0.0.0/24\n10.0.1.0/24\n10.0.1.128/25\n10.0.3.0/24'] }
  ],
  check: [
    { label: '10.0.0.0/8 vs 10.1.2.0/24', v: ['10.0.0.0/8', '10.1.2.0/24'] },
    { label: 'is 172.20.1.1 in 172.16.0.0/12', v: ['172.20.1.1', '172.16.0.0/12'] },
    { label: 'two lan blocks', v: ['192.168.1.0/24', '192.168.2.0/24'] }
  ]
};

let current = 'calc';
let timer = 0;

function values(tab) {
  return TABS[tab].fields.map((id) => $(id).value);
}

function setValues(tab, vals) {
  TABS[tab].fields.forEach((id, i) => {
    if (vals && vals[i] !== undefined) $(id).value = String(vals[i]);
  });
}

// Build a portable link only on explicit copy. Never put inputs in the address bar.
function shareLink() {
  const vals = values(current);
  if (current === 'subnet' && vals[1].trim()) vals[2] = ''; // unused when a prefix was supplied
  return location.origin + location.pathname + '#' + current + ':' + encodeURIComponent(JSON.stringify(vals));
}

function resetFields() {
  clearTimeout(timer);
  for (const tab of Object.values(TABS)) {
    for (const id of tab.fields) $(id).value = id === 'vlsm-model' ? 'std' : '';
  }
}

function render() {
  clearTimeout(timer);
  const tab = TABS[current];
  const vals = values(current);
  const out = $('out');
  const filled = vals.some((v, i) => String(v).trim() && !(current === 'vlsm' && i === 2));
  if (!filled) {
    out.innerHTML = '<p class="hint">' + esc(tr(tab.empty)) + '</p>';
    return;
  }
  try {
    out.innerHTML = tab.run(vals);
  } catch (e) {
    if (!(e instanceof ip.ParseError)) throw e;
    out.innerHTML = '<p class="err">' + esc(tr(e.message)) + '</p>';
  }
}

function schedule() {
  clearTimeout(timer);
  // Don't let a previous result share partially edited or invalid input.
  for (const button of $('out').querySelectorAll('button')) button.disabled = true;
  timer = setTimeout(render, 120);
}

function showTab(name, doRender = true) {
  current = TABS[name] ? name : 'calc';
  Array.prototype.forEach.call(document.querySelectorAll('#tabs .tab'), (b) => {
    const on = b.getAttribute('data-tab') === current;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  Object.keys(TABS).forEach((t) => {
    $('pane-' + t).hidden = t !== current;
  });
  if (doRender) render();
}

function loadHash() {
  const raw = location.hash.slice(1);
  if (!raw) return false;
  // Existing links are one-time imports for this visit. A reload starts clean.
  history.replaceState(null, '', location.pathname);
  const i = raw.indexOf(':');
  const name = i === -1 ? raw : raw.slice(0, i);
  if (!Object.prototype.hasOwnProperty.call(TABS, name)) return false;
  if (i !== -1) {
    let vals;
    try {
      vals = JSON.parse(decodeURIComponent(raw.slice(i + 1)));
    } catch {
      return false;
    }
    if (!Array.isArray(vals) || vals.length !== TABS[name].fields.length ||
        !vals.every((v) => typeof v === 'string')) return false;
    if (name === 'vlsm' && !['std', 'aws', 'azure', 'gcp'].includes(vals[2])) return false;
    setValues(name, vals);
  }
  showTab(name);
  return true;
}

function buildChips() {
  Array.prototype.forEach.call(document.querySelectorAll('[data-chips]'), (box) => {
    const tab = box.getAttribute('data-chips');
    box.textContent = '';
    (EXAMPLES[tab] || []).forEach((ex) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = tr(ex.label);
      b.addEventListener('click', () => {
        setValues(tab, ex.v);
        render();
      });
      box.appendChild(b);
    });
  });
}

function flash(btn, text) {
  const old = btn.textContent;
  btn.textContent = text;
  setTimeout(() => {
    btn.textContent = old;
  }, 1200);
}

async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    flash(btn, tr('[ copied ]'));
  } catch (e) {
    flash(btn, tr('[ copy failed ]'));
  }
}

document.addEventListener('click', (e) => {
  const t = e.target.closest ? e.target.closest('button') : null;
  if (!t) return;
  if (t.hasAttribute('data-copylink')) {
    copyText(shareLink(), t);
  } else if (t.hasAttribute('data-copy')) {
    const el = $(t.getAttribute('data-copy'));
    if (el) copyText(el.textContent, t);
  }
});

Array.prototype.forEach.call(document.querySelectorAll('#tabs .tab'), (b) => {
  b.addEventListener('click', () => showTab(b.getAttribute('data-tab')));
});

Object.keys(TABS).forEach((t) => {
  TABS[t].fields.forEach((id) => {
    $(id).addEventListener(id === 'vlsm-model' ? 'change' : 'input', schedule);
  });
});

$('clear-all').addEventListener('click', () => {
  resetFields();
  render();
  $(TABS[current].fields[0]).focus();
});

// Clear the form and the rendered results before a page enters the back/forward cache.
window.addEventListener('pagehide', () => {
  resetFields();
  $('out').textContent = '';
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    resetFields();
    render();
  }
});

window.addEventListener('hashchange', () => {
  if (!loadHash()) showTab('calc');
});

document.addEventListener('langchange', () => {
  buildChips();
  render();
});

buildChips();
resetFields();
if (!loadHash()) showTab('calc');
