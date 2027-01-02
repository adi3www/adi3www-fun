// Run with: node scripts/test-ip-core.mjs
import assert from 'node:assert/strict';
import * as ip from '../tools/ip/core.js';

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok -', name); };
const net = (s) => ip.calcNetwork(ip.parseNetwork(s));
const f4 = (v) => ip.formatIPv4(v);
const cidr = (c) => ip.formatAddr(c.family, c.addr) + '/' + c.prefix;

t('ipv4 /24 basics', () => {
  const x = net('192.168.0.1/24');
  assert.equal(f4(x.network), '192.168.0.0');
  assert.equal(f4(x.last), '192.168.0.255');
  assert.equal(f4(x.hostMin), '192.168.0.1');
  assert.equal(f4(x.hostMax), '192.168.0.254');
  assert.equal(x.usable, 254n);
  assert.equal(f4(x.mask), '255.255.255.0');
  assert.equal(f4(x.wildcard), '0.0.0.255');
});

t('netmask and wildcard inputs', () => {
  assert.equal(ip.parseNetwork('172.16.5.4 255.255.240.0').prefix, 20);
  assert.equal(ip.parseNetwork('172.16.5.4/255.255.240.0').prefix, 20);
  const w = ip.parseNetwork('10.1.2.3 0.0.0.255');
  assert.equal(w.prefix, 24);
  assert.ok(w.warnings.some((x) => /wildcard/.test(x)));
  const x = net('172.16.5.4 255.255.240.0');
  assert.equal(f4(x.network), '172.16.0.0');
  assert.equal(f4(x.last), '172.16.15.255');
});

t('/31 (RFC 3021), /32 and /0', () => {
  const a = net('10.0.0.4/31');
  assert.equal(a.usable, 2n); assert.equal(f4(a.hostMin), '10.0.0.4'); assert.equal(f4(a.hostMax), '10.0.0.5');
  const b = net('10.0.0.9/32');
  assert.equal(b.usable, 1n); assert.equal(b.mode, 'host');
  const c = net('1.2.3.4/0');
  assert.equal(f4(c.network), '0.0.0.0'); assert.equal(c.size, 1n << 32n);
});

t('alternative notations and warnings', () => {
  assert.equal(f4(ip.parseAddress('0xC0A80001').value), '192.168.0.1');
  assert.equal(f4(ip.parseAddress('3232235521').value), '192.168.0.1');
  const lz = ip.parseAddress('010.0.0.1');
  assert.equal(f4(lz.value), '10.0.0.1');
  assert.ok(lz.warnings[0].includes('octal'));
  assert.throws(() => ip.parseAddress('256.1.1.1'), ip.ParseError);
  assert.throws(() => ip.parseAddress('1.2.3'), ip.ParseError);
  assert.throws(() => ip.parseNetwork('1.2.3.4/33'), ip.ParseError);
  assert.throws(() => ip.parseNetwork('1.2.3.4 255.0.255.0'), ip.ParseError);
});

t('ipv6 parse and compress (RFC 5952)', () => {
  const p = (s) => ip.parseAddress(s).value;
  assert.equal(ip.formatIPv6(p('2001:0db8:0000:0000:0000:ff00:0042:8329')), '2001:db8::ff00:42:8329');
  assert.equal(ip.formatIPv6(p('2001:db8:0:0:1:0:0:1')), '2001:db8::1:0:0:1');
  assert.equal(ip.formatIPv6(p('2001:db8:0:1:1:1:1:1')), '2001:db8:0:1:1:1:1:1');
  assert.equal(ip.formatIPv6(p('::')), '::');
  assert.equal(ip.formatIPv6(p('::1')), '::1');
  assert.equal(ip.formatIPv6(p('[2001:DB8::1]')), '2001:db8::1');
  assert.equal(ip.formatIPv6(p('fe80::1%eth0')), 'fe80::1');
  assert.equal(p('::ffff:192.0.2.128'), 0xffffc0000280n);
  assert.equal(ip.formatIPv6Full(p('2001:db8::1')), '2001:0db8:0000:0000:0000:0000:0000:0001');
  assert.throws(() => ip.parseAddress('1::2::3'), ip.ParseError);
  assert.throws(() => ip.parseAddress('12345::1'), ip.ParseError);
  assert.throws(() => ip.parseAddress('1:2:3:4:5:6:7'), ip.ParseError);
});

t('ipv6 network', () => {
  const x = net('2001:db8:abcd:12::1/64');
  assert.equal(ip.formatIPv6(x.network), '2001:db8:abcd:12::');
  assert.equal(ip.formatIPv6(x.last), '2001:db8:abcd:12:ffff:ffff:ffff:ffff');
  assert.equal(x.size, 1n << 64n);
  assert.equal(ip.pow2Text(x.size), '2^64');
});

t('classification of special ranges', () => {
  const k = (s) => { const a = ip.parseAddress(s); return ip.classifyAddress(a.family, a.value).kind; };
  assert.equal(k('10.1.2.3'), 'private');
  assert.equal(k('172.31.255.1'), 'private');
  assert.equal(k('172.32.0.1'), 'public');
  assert.equal(k('192.168.5.5'), 'private');
  assert.equal(k('100.64.0.1'), 'cgnat');
  assert.equal(k('169.254.1.1'), 'link-local');
  assert.equal(k('127.0.0.1'), 'loopback');
  assert.equal(k('203.0.113.9'), 'documentation');
  assert.equal(k('224.0.0.251'), 'multicast');
  assert.equal(k('8.8.8.8'), 'public');
  assert.equal(k('fe80::1'), 'link-local');
  assert.equal(k('fd12:3456::1'), 'private');
  assert.equal(k('2001:db8::1'), 'documentation');
  assert.equal(k('2606:4700::1111'), 'public');
  assert.equal(k('::ffff:1.2.3.4'), 'mapped');
  assert.equal(ip.classifyBlock(net('10.0.0.0/7')).spans, true);
  assert.equal(ip.classifyBlock(net('10.0.0.0/8')).spans, false);
  assert.equal(ip.legacyClass(ip.parseAddress('192.168.0.1').value), 'C');
});

t('reverse dns names and zones', () => {
  assert.equal(ip.reverseName(4, ip.parseAddress('192.168.0.1').value), '1.0.168.192.in-addr.arpa');
  assert.equal(ip.reverseName(6, ip.parseAddress('::1').value), '1.' + '0.'.repeat(31) + 'ip6.arpa');
  assert.deepEqual(ip.reverseZones(net('192.168.0.0/24')).zones, ['0.168.192.in-addr.arpa']);
  assert.deepEqual(ip.reverseZones(net('192.168.0.0/25')).zones, ['0/25.0.168.192.in-addr.arpa']);
  assert.deepEqual(ip.reverseZones(net('10.0.0.0/8')).zones, ['10.in-addr.arpa']);
  const z = ip.reverseZones(net('192.168.0.0/23'));
  assert.deepEqual(z.zones, ['0.168.192.in-addr.arpa', '1.168.192.in-addr.arpa']);
  assert.deepEqual(ip.reverseZones(net('2001:db8::/32')).zones, ['8.b.d.0.1.0.0.2.ip6.arpa']);
  assert.equal(ip.reverseZones(net('2001:db8::/30')).total, 4);
});

t('split, count and supernet', () => {
  const s = ip.splitNetwork(net('10.0.0.0/24'), 26);
  assert.equal(s.count, 4n);
  assert.deepEqual(s.subnets.map((x) => f4(x.network)), ['10.0.0.0', '10.0.0.64', '10.0.0.128', '10.0.0.192']);
  assert.equal(ip.prefixForCount(net('10.0.0.0/24'), 5), 27);
  assert.equal(f4(ip.supernetOf(net('192.168.5.77/24'), 16).network), '192.168.0.0');
  const v6 = ip.splitNetwork(net('2001:db8::/32'), 48, 4);
  assert.equal(v6.count, 65536n); assert.equal(v6.subnets.length, 4); assert.equal(v6.truncated, true);
  assert.throws(() => ip.splitNetwork(net('10.0.0.0/24'), 24), ip.ParseError);
});

t('vlsm plan (standard)', () => {
  const plan = ip.vlsmPlan(net('192.168.0.0/24'), [
    { name: 'd', hosts: 10 }, { name: 'a', hosts: 100 }, { name: 'c', hosts: 25 }, { name: 'b', hosts: 50 }
  ], 'std');
  assert.equal(plan.error, '');
  assert.deepEqual(plan.allocations.map((x) => x.name + ' ' + cidr({ family: 4, addr: x.net.network, prefix: x.prefix })),
    ['a 192.168.0.0/25', 'b 192.168.0.128/26', 'c 192.168.0.192/27', 'd 192.168.0.224/28']);
  assert.deepEqual(plan.free.map(cidr), ['192.168.0.240/28']);
});

t('vlsm plan: cloud reserve and not enough room', () => {
  // 123 hosts + 5 reserved = 128 addresses -> /25
  const p = ip.vlsmPlan(net('10.0.0.0/24'), [{ name: 'x', hosts: 123 }], 'aws');
  assert.equal(p.allocations[0].prefix, 25);
  const tight = ip.vlsmPlan(net('10.0.0.0/24'), [{ name: 'x', hosts: 124 }], 'aws');
  assert.equal(tight.allocations[0].prefix, 24);
  const small = ip.vlsmPlan(net('10.0.0.0/24'), [{ name: 'tiny', hosts: 1 }], 'aws');
  assert.equal(small.allocations[0].prefix, 28); // aws smallest subnet is /28
  const full = ip.vlsmPlan(net('10.0.0.0/25'), [{ name: 'a', hosts: 60 }, { name: 'b', hosts: 60 }, { name: 'c', hosts: 30 }], 'std');
  assert.match(full.error, /no room/);
  assert.throws(() => ip.vlsmPlan(net('2001:db8::/32'), [], 'std'), ip.ParseError);
});

t('vlsm usable ranges match the model, including the next subnet', () => {
  for (const [model, prefix, hosts, first, last] of [
    ['std', 28, 14, 1, 14],
    ['aws', 28, 11, 4, 14],
    ['azure', 29, 3, 4, 6],
    ['gcp', 29, 4, 2, 5]
  ]) {
    const plan = ip.vlsmPlan(net('10.0.0.0/24'), [{ name: 'full', hosts }, { name: 'next', hosts: hosts - 1 }], model);
    assert.equal(plan.error, '');
    assert.equal(plan.allocations.length, 2);
    for (const [i, a] of plan.allocations.entries()) {
      assert.equal(a.prefix, prefix);
      const offset = i * 2 ** (32 - prefix);
      assert.equal(f4(a.net.hostMin), '10.0.0.' + (offset + first), model);
      assert.equal(f4(a.net.hostMax), '10.0.0.' + (offset + last), model);
      assert.equal(a.net.hostMax - a.net.hostMin + 1n, a.usable);
      assert.equal(a.net.usable, a.usable);
      assert.equal(a.spare, a.usable - BigInt(a.hosts));
    }
    assert.equal(plan.allocations[0].spare, 0n);
    const larger = ip.vlsmPlan(net('10.0.0.0/24'), [{ name: 'extra', hosts: hosts + 1 }], model);
    assert.equal(larger.allocations[0].prefix, prefix - 1);
  }
});

t('vlsm and cloudInfo agree on IPv4 prefix limits', () => {
  for (const [model, min, max, reserved] of [['aws', 16, 28, 5], ['azure', 2, 29, 5], ['gcp', 4, 29, 4]]) {
    for (const prefix of [min - 1, min, max, max + 1]) {
      const info = ip.cloudInfo(prefix).find((c) => c.id === model);
      const ok = prefix >= min && prefix <= max;
      assert.equal(info.ok, ok, model + ' /' + prefix);
      const parent = net('64.0.0.0/' + prefix);
      const hosts = ok ? Number(parent.size) - reserved : 1;
      const plan = ip.vlsmPlan(parent, [{ name: 'test', hosts }], model);
      if (ok) {
        assert.equal(plan.error, '');
        assert.equal(plan.allocations[0].prefix, prefix);
        assert.equal(plan.allocations[0].usable, info.usable);
      } else {
        assert.ok(plan.error.includes(info.why), model + ' /' + prefix);
        assert.equal(plan.allocations.length, 0);
        assert.equal(plan.used, 0n);
      }
    }
    const oversized = ip.vlsmPlan(net('64.0.0.0/' + min), [{ name: 'extra', hosts: 2 ** (32 - min) - reserved + 1 }], model);
    assert.match(oversized.error, /too large/);
    assert.equal(oversized.allocations.length, 0);
  }
});

t('range to cidr', () => {
  const r = (a, b) => ip.rangeToCidr(ip.parseAddress(a).value, ip.parseAddress(b).value, 4).map(cidr);
  assert.deepEqual(r('192.168.1.0', '192.168.1.255'), ['192.168.1.0/24']);
  assert.deepEqual(r('10.0.0.1', '10.0.0.6'), ['10.0.0.1/32', '10.0.0.2/31', '10.0.0.4/31', '10.0.0.6/32']);
  assert.deepEqual(r('0.0.0.0', '255.255.255.255'), ['0.0.0.0/0']);
  assert.deepEqual(r('255.255.255.255', '255.255.255.255'), ['255.255.255.255/32']);
  const v6 = ip.rangeToCidr(ip.parseAddress('2001:db8::').value, ip.parseAddress('2001:db8::ffff').value, 6).map(cidr);
  assert.deepEqual(v6, ['2001:db8::/112']);
});

t('aggregate and overlap', () => {
  const { items, errors } = ip.parseRangeList('10.0.0.0/24\n10.0.1.0/24, 10.0.1.128/25\n10.0.3.1 - 10.0.3.2\n2001:db8::/33\n2001:db8:8000::/33\nnope');
  assert.equal(errors.length, 1);
  assert.deepEqual(ip.aggregate(items).map(cidr), ['10.0.0.0/23', '10.0.3.1/32', '10.0.3.2/32', '2001:db8::/32']);
  assert.deepEqual(ip.aggregate(ip.parseRangeList('10.0.0.0/25\n10.0.0.128/25').items).map(cidr), ['10.0.0.0/24']);
});

t('relation between blocks', () => {
  const iv = (s) => ip.parseRangeToken(s);
  assert.equal(ip.relation(iv('10.0.0.0/8'), iv('10.1.0.0/16')).kind, 'a-contains-b');
  assert.equal(ip.relation(iv('10.1.0.0/16'), iv('10.0.0.0/8')).kind, 'b-contains-a');
  assert.equal(ip.relation(iv('10.0.0.0/24'), iv('10.0.1.0/24')).kind, 'disjoint');
  assert.equal(ip.relation(iv('10.0.0.0/24'), iv('10.0.0.0/24')).kind, 'same');
  assert.equal(ip.relation(iv('10.0.0.5'), iv('10.0.0.0/24')).kind, 'b-contains-a');
  assert.equal(ip.relation(iv('10.0.0.0/24'), iv('2001:db8::/32')).kind, 'different');
  assert.equal(ip.relation(iv('10.0.0.1 - 10.0.0.20'), iv('10.0.0.10 - 10.0.0.30')).kind, 'partial');
});

t('cloud reservations', () => {
  const c = Object.fromEntries(ip.cloudInfo(24).map((x) => [x.id, x]));
  assert.equal(c.std.usable, 254n); assert.equal(c.aws.usable, 251n); assert.equal(c.azure.usable, 251n); assert.equal(c.gcp.usable, 252n);
  const small = Object.fromEntries(ip.cloudInfo(29).map((x) => [x.id, x]));
  assert.equal(small.azure.usable, 3n); assert.equal(small.gcp.usable, 4n); assert.equal(small.aws.ok, false);
  const huge = Object.fromEntries(ip.cloudInfo(8).map((x) => [x.id, x]));
  assert.equal(huge.aws.ok, false);
});

console.log(`\n${n} test groups passed`);
