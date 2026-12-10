import * as assert from 'assert';
import { ParsedHost, parsePathComment, parseSshConfig } from '../sshConfig/parser';

function hostsOf(text: string): ParsedHost[] {
  return parseSshConfig(text, '/cfg').flatMap((e) => (e.kind === 'host' ? [e.host] : []));
}

suite('parser', () => {
  test('path comment directly above Host becomes folders + label', () => {
    const [h] = hostsOf(
      [
        '# ACME / SHOP / EU / PROD / web-frontend02',
        'Host acme-prod-web-frontend02',
        '    HostName 192.0.2.23',
        '    ProxyJump bastion01',
      ].join('\n'),
    );
    assert.deepStrictEqual(h.path, ['ACME', 'SHOP', 'EU', 'PROD']);
    assert.strictEqual(h.label, 'web-frontend02');
    assert.strictEqual(h.alias, 'acme-prod-web-frontend02');
    assert.strictEqual(h.hostName, '192.0.2.23');
    assert.strictEqual(h.proxyJump, 'bastion01');
    assert.strictEqual(h.line, 1);
    assert.strictEqual(h.file, '/cfg');
  });

  test('blank line between comment and Host puts the host at the root', () => {
    const [h] = hostsOf('# A / B / c\n\nHost c');
    assert.deepStrictEqual(h.path, []);
    assert.strictEqual(h.label, 'c');
  });

  test('a comment that is not a path puts the host at the root', () => {
    const [h] = hostsOf('# just a note\nHost plain');
    assert.deepStrictEqual(h.path, []);
  });

  test('===== banners are not path comments', () => {
    assert.strictEqual(parsePathComment('# ===== ACME / STAGE ====='), undefined);
    const [h] = hostsOf('# ===== ACME / STAGE =====\nHost x');
    assert.deepStrictEqual(h.path, []);
  });

  test('only the line immediately above counts', () => {
    const [h] = hostsOf('# A / B / x\n# unrelated\nHost x');
    assert.deepStrictEqual(h.path, []);
  });

  test('two-segment comment gives one folder', () => {
    const [h] = hostsOf('# EDGE / GW 100\nHost edge-gw-100');
    assert.deepStrictEqual(h.path, ['EDGE']);
    assert.strictEqual(h.label, 'GW 100');
  });

  test('label with extra text is kept verbatim', () => {
    const [h] = hostsOf('# Payments / PROD - (Live) / db-console - 192.0.2.73 (ops)\nHost a');
    assert.deepStrictEqual(h.path, ['Payments', 'PROD - (Live)']);
    assert.strictEqual(h.label, 'db-console - 192.0.2.73 (ops)');
  });

  test('wildcard and negated Host blocks are skipped, and their options are not leaked', () => {
    const hosts = hostsOf(
      ['Host acme-*', '  User shared', 'Host eu-* us-*', 'Host a !b', 'Host real', '  HostName 1.2.3.4'].join('\n'),
    );
    assert.deepStrictEqual(hosts.map((h) => h.alias), ['real']);
    assert.strictEqual(hosts[0].user, undefined);
  });

  test('first alias of a multi-alias Host line is used', () => {
    const [h] = hostsOf('Host one two three');
    assert.strictEqual(h.alias, 'one');
  });

  test('keywords are case-insensitive, accept "=", and first value wins', () => {
    const [h] = hostsOf('HOST=x\n  hostname=1.1.1.1\n  HostName 2.2.2.2\n  USER "me"\n  Port 2222');
    assert.strictEqual(h.alias, 'x');
    assert.strictEqual(h.hostName, '1.1.1.1');
    assert.strictEqual(h.user, 'me');
    assert.strictEqual(h.port, '2222');
  });

  test('Match ends the current Host block', () => {
    const [h] = hostsOf('Host x\nMatch host y\n  HostName 9.9.9.9');
    assert.strictEqual(h.hostName, undefined);
  });

  test('Include entries are captured in order', () => {
    const entries = parseSshConfig('Include ~/a/config\nHost x\nInclude b/*.conf c', '/cfg');
    assert.deepStrictEqual(
      entries.map((e) => (e.kind === 'include' ? e.patterns : e.host.alias)),
      [['~/a/config'], 'x', ['b/*.conf', 'c']],
    );
  });
});
