// Pure ip math for the ip calc. No DOM, everything is BigInt so ipv4 and ipv6 share one code path.
// Written from the public standards (RFC 4632 cidr, RFC 3021, RFC 5952, RFC 2317, IANA special-purpose registries).

export const FAMILY_BITS = { 4: 32, 6: 128 };

const ONE = 1n;
const ones = (bits) => (ONE << BigInt(bits)) - ONE;

export class ParseError extends Error {}

function fail(msg) {
  throw new ParseError(msg);
}

// ------------------------------------------------------------------ parsing

export function parseIPv4(text) {
  const s = String(text).trim();
  const warnings = [];

  if (/^0x[0-9a-f]{1,8}$/i.test(s)) {
    return { value: BigInt(s), warnings: ['read as a hex number'] };
  }
  if (/^\d{1,10}$/.test(s)) {
    const v = BigInt(s);
    if (v > 0xffffffffn) fail('that number is larger than 4294967295');
    return { value: v, warnings: ['read as one decimal number'] };
  }

  const parts = s.split('.');
  if (parts.length !== 4) fail('an ipv4 address has 4 numbers separated by dots');
  let v = 0n;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) fail('"' + p.slice(0, 12) + '" is not a number between 0 and 255');
    const n = Number(p);
    if (n > 255) fail(p + ' is larger than 255');
    if (p.length > 1 && p.startsWith('0')) {
      const octal = /^[0-7]+$/.test(p) ? 'would be ' + parseInt(p, 8) + ' in octal' : 'is not valid octal';
      warnings.push('leading zero in "' + p + '": some tools read this as octal (it ' + octal + ')');
    }
    v = (v << 8n) | BigInt(n);
  }
  return { value: v, warnings };
}

export function parseIPv6(text) {
  let s = String(text).trim();
  const warnings = [];
  if (s.startsWith('[') && s.endsWith(']')) s = s.slice(1, -1);
  const zone = s.indexOf('%');
  if (zone >= 0) {
    s = s.slice(0, zone);
    warnings.push('zone id ignored');
  }
  if (!s.includes(':')) fail('an ipv6 address has groups separated by colons');

  if (s.includes('.')) {
    const i = s.lastIndexOf(':');
    const v4 = parseIPv4(s.slice(i + 1)).value;
    s = s.slice(0, i + 1) + ((v4 >> 16n) & 0xffffn).toString(16) + ':' + (v4 & 0xffffn).toString(16);
  }

  const halves = s.split('::');
  if (halves.length > 2) fail('"::" can only appear once');
  const split = (part) => (part === '' ? [] : part.split(':'));
  const head = split(halves[0]);
  const tail = halves.length === 2 ? split(halves[1]) : [];

  let groups;
  if (halves.length === 1) {
    if (head.length !== 8) fail('an ipv6 address needs 8 groups (or use "::")');
    groups = head;
  } else {
    const missing = 8 - head.length - tail.length;
    if (missing < 1) fail('too many groups for "::"');
    groups = [...head, ...Array(missing).fill('0'), ...tail];
  }

  let v = 0n;
  for (const g of groups) {
    if (!/^[0-9a-fA-F]{1,4}$/.test(g)) fail('"' + g.slice(0, 8) + '" is not a valid ipv6 group');
    v = (v << 16n) | BigInt(parseInt(g, 16));
  }
  return { value: v, warnings };
}

export function parseAddress(text) {
  const s = String(text).trim();
  if (!s) fail('enter an address');
  if (s.includes(':')) return { family: 6, ...parseIPv6(s) };
  return { family: 4, ...parseIPv4(s) };
}

export function maskFromPrefix(prefix, bits) {
  if (prefix <= 0) return 0n;
  const shift = BigInt(bits - prefix);
  return (ones(bits) >> shift) << shift;
}

export function prefixFromMask(value, bits) {
  for (let p = 0; p <= bits; p++) {
    if (maskFromPrefix(p, bits) === value) return p;
  }
  return null;
}

function parseMask4(text) {
  const s = String(text).trim().replace(/^\//, '');
  if (/^\d{1,2}$/.test(s)) {
    const n = Number(s);
    if (n > 32) fail('an ipv4 prefix length is between 0 and 32');
    return { prefix: n, note: '' };
  }
  const { value } = parseIPv4(s);
  const p = prefixFromMask(value, 32);
  if (p !== null) return { prefix: p, note: '' };
  const q = prefixFromMask(~value & ones(32), 32);
  if (q !== null) return { prefix: q, note: 'mask read as a wildcard (inverse mask)' };
  fail('that is not a valid netmask or wildcard');
}

// "/24", "24" or a dotted netmask / wildcard (ipv4); "/48" or "48" (ipv6)
export function parsePrefix(text, family) {
  const s = String(text).trim().replace(/^\//, '');
  if (family === 6) {
    if (!/^\d{1,3}$/.test(s) || Number(s) > 128) fail('an ipv6 prefix length is between 0 and 128');
    return Number(s);
  }
  return parseMask4(s).prefix;
}

// Accepts: 1.2.3.4  1.2.3.4/24  1.2.3.4 255.255.255.0  1.2.3.4/255.255.255.0  1.2.3.4 0.0.0.255  2001:db8::1/64  [2001:db8::1]/64
export function parseNetwork(text) {
  const s = String(text).trim();
  if (!s) fail('enter an address');

  let addrPart = s;
  let maskPart = null;
  const slash = s.lastIndexOf('/');
  if (slash >= 0) {
    addrPart = s.slice(0, slash).trim();
    maskPart = s.slice(slash + 1).trim();
    if (!maskPart) fail('missing netmask after "/"');
  } else if (!s.includes(':') && /\s/.test(s)) {
    const tokens = s.split(/\s+/);
    if (tokens.length !== 2) fail('use "address/prefix" or "address netmask"');
    [addrPart, maskPart] = tokens;
  }

  const a = parseAddress(addrPart);
  const warnings = a.warnings.slice();
  let prefix = null;

  if (maskPart !== null) {
    if (a.family === 6) {
      if (!/^\d{1,3}$/.test(maskPart) || Number(maskPart) > 128) fail('an ipv6 prefix length is between 0 and 128');
      prefix = Number(maskPart);
    } else {
      const m = parseMask4(maskPart);
      prefix = m.prefix;
      if (m.note) warnings.push(m.note);
    }
  }
  return { family: a.family, addr: a.value, prefix, warnings };
}

// ------------------------------------------------------------------ formatting

export function formatIPv4(v) {
  return [24n, 16n, 8n, 0n].map((s) => Number((v >> s) & 255n)).join('.');
}

export function ipv6Groups(v) {
  const g = [];
  for (let i = 7; i >= 0; i--) g.push(Number((v >> BigInt(i * 16)) & 0xffffn));
  return g;
}

// RFC 5952: lowercase, no leading zeros, longest run of 2+ zero groups becomes "::" (first one wins a tie)
export function formatIPv6(v) {
  const g = ipv6Groups(v);
  let bestStart = -1;
  let bestLen = 0;
  for (let i = 0; i < 8; ) {
    if (g[i] !== 0) {
      i++;
      continue;
    }
    let j = i;
    while (j < 8 && g[j] === 0) j++;
    if (j - i > bestLen) {
      bestLen = j - i;
      bestStart = i;
    }
    i = j;
  }
  const hex = (x) => x.toString(16);
  if (bestLen < 2) return g.map(hex).join(':');
  const left = g.slice(0, bestStart).map(hex).join(':');
  const right = g.slice(bestStart + bestLen).map(hex).join(':');
  return left + '::' + right;
}

export function formatIPv6Full(v) {
  return ipv6Groups(v).map((x) => x.toString(16).padStart(4, '0')).join(':');
}

export function formatAddr(family, v) {
  return family === 4 ? formatIPv4(v) : formatIPv6(v);
}

export function toBinary(v, bits) {
  return v.toString(2).padStart(bits, '0');
}

export function fmtCount(n) {
  return n.toLocaleString('en-US');
}

// "2^64" style text for a power of two, otherwise ''
export function pow2Text(n) {
  if (n > 0n && (n & (n - 1n)) === 0n) return '2^' + (n.toString(2).length - 1);
  return '';
}

// ------------------------------------------------------------------ network math

export function calcNetwork({ family, addr, prefix }) {
  const bits = FAMILY_BITS[family];
  if (prefix === null || prefix === undefined) prefix = bits;
  const mask = maskFromPrefix(prefix, bits);
  const wildcard = ~mask & ones(bits);
  const network = addr & mask;
  const last = network | wildcard;
  const size = ONE << BigInt(bits - prefix);

  let hostMin;
  let hostMax;
  let usable;
  let mode = 'standard';
  if (family === 4) {
    if (prefix === 32) {
      hostMin = hostMax = network;
      usable = 1n;
      mode = 'host';
    } else if (prefix === 31) {
      hostMin = network;
      hostMax = last;
      usable = 2n;
      mode = 'point-to-point';
    } else {
      hostMin = network + 1n;
      hostMax = last - 1n;
      usable = size - 2n;
    }
  } else {
    hostMin = network;
    hostMax = last;
    usable = size;
    if (prefix === 128) mode = 'host';
  }
  return { family, bits, prefix, addr, mask, wildcard, network, last, size, hostMin, hostMax, usable, mode };
}

// ------------------------------------------------------------------ special ranges

const SPECIAL_V4 = [
  ['0.0.0.0/8', 'this network', 'RFC 1122', 'reserved'],
  ['10.0.0.0/8', 'private network', 'RFC 1918', 'private'],
  ['100.64.0.0/10', 'shared address space (carrier-grade nat)', 'RFC 6598', 'cgnat'],
  ['127.0.0.0/8', 'loopback', 'RFC 1122', 'loopback'],
  ['169.254.0.0/16', 'link-local (apipa)', 'RFC 3927', 'link-local'],
  ['172.16.0.0/12', 'private network', 'RFC 1918', 'private'],
  ['192.0.0.0/24', 'ietf protocol assignments', 'RFC 6890', 'reserved'],
  ['192.0.2.0/24', 'documentation (test-net-1)', 'RFC 5737', 'documentation'],
  ['192.88.99.0/24', '6to4 relay anycast (deprecated)', 'RFC 7526', 'reserved'],
  ['192.168.0.0/16', 'private network', 'RFC 1918', 'private'],
  ['198.18.0.0/15', 'network benchmarking', 'RFC 2544', 'benchmark'],
  ['198.51.100.0/24', 'documentation (test-net-2)', 'RFC 5737', 'documentation'],
  ['203.0.113.0/24', 'documentation (test-net-3)', 'RFC 5737', 'documentation'],
  ['224.0.0.0/4', 'multicast', 'RFC 5771', 'multicast'],
  ['240.0.0.0/4', 'reserved for future use', 'RFC 1112', 'reserved'],
  ['255.255.255.255/32', 'limited broadcast', 'RFC 919', 'broadcast']
];

const SPECIAL_V6 = [
  ['::/128', 'unspecified address', 'RFC 4291', 'reserved'],
  ['::1/128', 'loopback', 'RFC 4291', 'loopback'],
  ['::ffff:0:0/96', 'ipv4-mapped address', 'RFC 4291', 'mapped'],
  ['64:ff9b::/96', 'nat64 translation prefix', 'RFC 6052', 'translation'],
  ['64:ff9b:1::/48', 'local-use nat64 prefix', 'RFC 8215', 'translation'],
  ['100::/64', 'discard-only', 'RFC 6666', 'reserved'],
  ['2001::/32', 'teredo tunneling', 'RFC 4380', 'translation'],
  ['2001:db8::/32', 'documentation', 'RFC 3849', 'documentation'],
  ['2002::/16', '6to4 tunneling', 'RFC 3056', 'translation'],
  ['3fff::/20', 'documentation', 'RFC 9637', 'documentation'],
  ['fc00::/7', 'unique local address (ula)', 'RFC 4193', 'private'],
  ['fe80::/10', 'link-local unicast', 'RFC 4291', 'link-local'],
  ['ff00::/8', 'multicast', 'RFC 4291', 'multicast'],
  ['2000::/3', 'global unicast', 'RFC 4291', 'public']
];

function buildTable(rows) {
  return rows
    .map(([cidr, name, rfc, kind]) => {
      const n = parseNetwork(cidr);
      const bits = FAMILY_BITS[n.family];
      return { family: n.family, start: n.addr & maskFromPrefix(n.prefix, bits), prefix: n.prefix, name, rfc, kind, cidr };
    })
    .sort((a, b) => b.prefix - a.prefix);
}

const TABLE = { 4: buildTable(SPECIAL_V4), 6: buildTable(SPECIAL_V6) };

export function classifyAddress(family, value) {
  const bits = FAMILY_BITS[family];
  for (const e of TABLE[family]) {
    if ((value & maskFromPrefix(e.prefix, bits)) === e.start) return e;
  }
  if (family === 4) return { name: 'public (globally routable)', rfc: '', kind: 'public', cidr: '' };
  return { name: 'reserved by iana (outside 2000::/3)', rfc: '', kind: 'reserved', cidr: '' };
}

export function classifyBlock(net) {
  const a = classifyAddress(net.family, net.network);
  const b = classifyAddress(net.family, net.last);
  if (a.name === b.name && a.cidr === b.cidr) return { ...a, spans: false };
  return { name: 'spans several ranges: ' + a.name + ' ... ' + b.name, rfc: '', kind: 'mixed', cidr: '', spans: true };
}

export function legacyClass(v4) {
  if ((v4 >> 31n) === 0n) return 'A';
  if ((v4 >> 30n) === 2n) return 'B';
  if ((v4 >> 29n) === 6n) return 'C';
  if ((v4 >> 28n) === 14n) return 'D (multicast)';
  return 'E (reserved)';
}

// ------------------------------------------------------------------ reverse dns

export function reverseName(family, v) {
  if (family === 4) {
    return formatIPv4(v).split('.').reverse().join('.') + '.in-addr.arpa';
  }
  const nibbles = v.toString(16).padStart(32, '0').split('').reverse();
  return nibbles.join('.') + '.ip6.arpa';
}

// Zones you would create/delegate for a block. Below /24 (ipv4) it uses RFC 2317 classless delegation.
export function reverseZones(net, limit = 16) {
  const { family, prefix, network } = net;
  if (family === 4) {
    if (prefix > 24) {
      const o = formatIPv4(network).split('.');
      const zone = o[3] + '/' + prefix + '.' + [o[2], o[1], o[0]].join('.') + '.in-addr.arpa';
      return { zones: [zone], total: 1, note: 'classless delegation (RFC 2317)' };
    }
    const boundary = prefix <= 8 ? 8 : prefix <= 16 ? 16 : 24;
    const count = 1 << (boundary - prefix);
    const zones = [];
    for (let i = 0; i < Math.min(count, limit); i++) {
      const v = network + (BigInt(i) << BigInt(32 - boundary));
      const o = formatIPv4(v).split('.').slice(0, boundary / 8).reverse();
      zones.push(o.join('.') + '.in-addr.arpa');
    }
    return { zones, total: count, note: count > 1 ? 'one zone per /' + boundary : '' };
  }
  const boundary = Math.ceil(prefix / 4) * 4;
  const count = boundary - prefix > 20 ? Infinity : 2 ** (boundary - prefix);
  const zones = [];
  for (let i = 0; i < Math.min(count, limit); i++) {
    const v = network + (BigInt(i) << BigInt(128 - boundary));
    const nibbles = v.toString(16).padStart(32, '0').slice(0, boundary / 4).split('').reverse();
    zones.push((nibbles.length ? nibbles.join('.') + '.' : '') + 'ip6.arpa');
  }
  return { zones, total: count, note: count > 1 ? 'one zone per /' + boundary + ' (nibble boundary)' : '' };
}

// ------------------------------------------------------------------ cloud providers (ipv4 subnets)

// Reserved addresses at each end of a subnet (primary IPv4 ranges for GCP).
const CLOUDS = [
  { id: 'std', label: 'standard', leading: 1, trailing: 1, min: 0, max: 30 },
  { id: 'aws', label: 'aws vpc', leading: 4, trailing: 1, min: 16, max: 28 },
  { id: 'azure', label: 'azure vnet', leading: 4, trailing: 1, min: 2, max: 29 },
  { id: 'gcp', label: 'google cloud', leading: 2, trailing: 2, min: 4, max: 29 }
].map((c) => ({ ...c, reserved: c.leading + c.trailing }));

export const CLOUD_IDS = CLOUDS.map((c) => c.id);

function cloudPrefixError(c, prefix) {
  if (c.id === 'std') return '';
  if (prefix > c.max) return 'too small (smallest is /' + c.max + ')';
  if (prefix < c.min) return 'too large (largest is /' + c.min + ')';
  return '';
}

export function cloudInfo(prefix) {
  const size = ONE << BigInt(32 - prefix);
  return CLOUDS.map((c) => {
    const why = cloudPrefixError(c, prefix);
    const reserved = c.id === 'std' && prefix >= 31 ? 0 : c.reserved;
    const usable = why ? null : size - BigInt(reserved);
    return { id: c.id, label: c.label, reserved, usable, ok: !why, why };
  });
}

// ------------------------------------------------------------------ split, supernet, vlsm

export function splitNetwork(net, newPrefix, limit = 256) {
  const bits = net.bits;
  if (newPrefix <= net.prefix) fail('the new prefix must be longer than /' + net.prefix + ' to split');
  if (newPrefix > bits) fail('the new prefix can be at most /' + bits);
  const count = ONE << BigInt(newPrefix - net.prefix);
  const step = ONE << BigInt(bits - newPrefix);
  const shown = count > BigInt(limit) ? limit : Number(count);
  const subnets = [];
  for (let i = 0; i < shown; i++) {
    const start = net.network + BigInt(i) * step;
    subnets.push(calcNetwork({ family: net.family, addr: start, prefix: newPrefix }));
  }
  return { count, subnets, truncated: count > BigInt(limit), step };
}

export function supernetOf(net, newPrefix) {
  if (newPrefix >= net.prefix) fail('the new prefix must be shorter than /' + net.prefix + ' to merge');
  return calcNetwork({ family: net.family, addr: net.network, prefix: newPrefix });
}

export function prefixForCount(net, n) {
  if (!Number.isInteger(n) || n < 2) fail('number of subnets must be 2 or more');
  const extra = Math.ceil(Math.log2(n));
  const np = net.prefix + extra;
  if (np > net.bits) fail('that block cannot be split into ' + n + ' subnets');
  return np;
}

function log2Pow(size) {
  return size.toString(2).length - 1;
}

export function vlsmPlan(parent, requests, model = 'std') {
  if (parent.family !== 4) fail('the vlsm planner supports ipv4 only (in ipv6 you simply hand out /64s)');
  const cloud = CLOUDS.find((c) => c.id === model) || CLOUDS[0];
  const reserve = cloud.reserved;
  const parentError = cloudPrefixError(cloud, parent.prefix);
  if (parentError) {
    const error = 'parent /' + parent.prefix + ' is ' + parentError + ' for ' + cloud.label;
    return { allocations: [], free: [], error, reserve, used: 0n, total: parent.size };
  }
  const parentEnd = parent.last;

  const wanted = requests
    .map((r, i) => ({ ...r, order: i }))
    .sort((a, b) => b.hosts - a.hosts || a.order - b.order);

  const allocations = [];
  let cursor = parent.network;
  let error = '';
  for (const r of wanted) {
    const need = BigInt(r.hosts) + BigInt(reserve);
    const blockBits = need <= 1n ? 0 : (need - 1n).toString(2).length;
    const prefix = Math.min(32 - blockBits, cloud.max);
    const why = cloudPrefixError(cloud, prefix);
    if (why) {
      error = '"' + r.name + '" needs a /' + prefix + ' which is ' + why + ' for ' + cloud.label;
      break;
    }
    if (prefix < parent.prefix) {
      error = '"' + r.name + '" needs a /' + prefix + ' which is bigger than the parent /' + parent.prefix;
      break;
    }
    const size = ONE << BigInt(32 - prefix);
    const start = ((cursor + size - 1n) / size) * size; // align up to the block size
    if (start + size - 1n > parentEnd) {
      error = 'no room left for "' + r.name + '" (needs a /' + prefix + ')';
      break;
    }
    const net = calcNetwork({ family: 4, addr: start, prefix });
    net.hostMin = net.network + BigInt(cloud.leading);
    net.hostMax = net.last - BigInt(cloud.trailing);
    net.usable = net.hostMax - net.hostMin + 1n;
    allocations.push({
      name: r.name,
      hosts: r.hosts,
      prefix,
      net,
      usable: net.usable,
      spare: net.usable - BigInt(r.hosts)
    });
    cursor = start + size;
  }
  const free = !error && cursor <= parentEnd ? rangeToCidr(cursor, parentEnd, 4) : [];
  const used = allocations.reduce((s, a) => s + a.net.size, 0n);
  return { allocations, free, error, reserve, used, total: parent.size };
}

// ------------------------------------------------------------------ ranges and aggregation

export function rangeToCidr(start, end, family) {
  const bits = FAMILY_BITS[family];
  if (start > end) fail('the range starts after it ends');
  const out = [];
  let cur = start;
  while (cur <= end) {
    let size = cur === 0n ? ONE << BigInt(bits) : cur & -cur;
    const remaining = end - cur + 1n;
    while (size > remaining) size >>= 1n;
    out.push({ family, addr: cur, prefix: bits - log2Pow(size) });
    cur += size;
    if (cur >= ONE << BigInt(bits)) break;
  }
  return out;
}

export function intervalOf(n) {
  const bits = FAMILY_BITS[n.family];
  const prefix = n.prefix === null || n.prefix === undefined ? bits : n.prefix;
  const mask = maskFromPrefix(prefix, bits);
  const start = n.addr & mask;
  return { family: n.family, start, end: start | (~mask & ones(bits)) };
}

// One token: cidr, single address, or "a - b" range
export function parseRangeToken(text) {
  const s = String(text).trim();
  const dash = s.match(/^(\S+)\s*-\s*(\S+)$/);
  if (dash && !s.includes('/')) {
    const a = parseAddress(dash[1]);
    const b = parseAddress(dash[2]);
    if (a.family !== b.family) fail('range ends use different ip versions');
    if (a.value > b.value) fail('range "' + s.slice(0, 60) + '" starts after it ends');
    return { family: a.family, start: a.value, end: b.value };
  }
  return intervalOf(parseNetwork(s));
}

export function parseRangeList(text) {
  const items = [];
  const errors = [];
  String(text)
    .split(/[\n,;]+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .forEach((line, i) => {
      try {
        items.push(parseRangeToken(line));
      } catch (e) {
        if (!(e instanceof ParseError)) throw e;
        errors.push('line ' + (i + 1) + ': ' + e.message);
      }
    });
  return { items, errors };
}

export function aggregate(intervals) {
  const result = [];
  for (const family of [4, 6]) {
    const list = intervals.filter((x) => x.family === family).sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
    const merged = [];
    for (const it of list) {
      const last = merged[merged.length - 1];
      if (last && it.start <= last.end + 1n) {
        if (it.end > last.end) last.end = it.end;
      } else {
        merged.push({ start: it.start, end: it.end });
      }
    }
    for (const m of merged) result.push(...rangeToCidr(m.start, m.end, family));
  }
  return result;
}

export function relation(a, b) {
  if (a.family !== b.family) return { kind: 'different', text: 'different ip versions, they cannot overlap' };
  if (a.start === b.start && a.end === b.end) return { kind: 'same', text: 'identical blocks' };
  if (a.start <= b.start && a.end >= b.end) return { kind: 'a-contains-b', text: 'the first block contains the second' };
  if (b.start <= a.start && b.end >= a.end) return { kind: 'b-contains-a', text: 'the second block contains the first' };
  if (a.end < b.start || b.end < a.start) return { kind: 'disjoint', text: 'no overlap' };
  return { kind: 'partial', text: 'the blocks overlap partially' };
}
