import * as assert from 'assert';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { globToRegExp, loadSshConfig } from '../sshConfig/loader';

suite('loader', () => {
  let home: string;

  suiteSetup(async () => {
    home = await fs.mkdtemp(path.join(os.tmpdir(), 'ssh-group-listing-'));
    const ssh = path.join(home, '.ssh');
    await fs.mkdir(path.join(ssh, 'team', 'config.d'), { recursive: true });
    await fs.writeFile(path.join(ssh, 'config'), 'Include ~/.ssh/team/config\nHost root-host\n');
    // Relative Includes resolve against ~/.ssh.
    await fs.writeFile(path.join(ssh, 'team', 'config'), 'Include team/config.d/*.conf\n');
    await fs.writeFile(
      path.join(ssh, 'team', 'config.d', 'a.conf'),
      '# A / one\nHost a1\n# A / dup\nHost dup\nInclude ~/.ssh/config\n', // cycle back to the root
    );
    await fs.writeFile(path.join(ssh, 'team', 'config.d', 'b.conf'), '# B / two\nHost b1\nHost dup\n');
    await fs.writeFile(path.join(ssh, 'team', 'config.d', 'ignored.txt'), 'Host nope\n');
    await fs.writeFile(path.join(ssh, 'team', 'config.d', '.hidden.conf'), 'Host hidden\n');
  });

  suiteTeardown(async () => {
    await fs.rm(home, { recursive: true, force: true });
  });

  test('follows nested and glob Includes, survives cycles, first alias wins', async () => {
    const result = await loadSshConfig('~/.ssh/config', { homeDir: home });
    assert.deepStrictEqual(result.hosts.map((h) => h.alias), ['a1', 'dup', 'b1', 'root-host']);
    assert.deepStrictEqual(result.hosts.find((h) => h.alias === 'dup')?.path, ['A']);
    assert.strictEqual(result.files.length, 4);
    assert.deepStrictEqual(result.warnings, []);
    assert.ok(result.watchTargets.some((t) => t.pattern === '*.conf' && t.dir.endsWith(path.join('team', 'config.d'))));
  });

  test('missing root file yields a warning and no hosts', async () => {
    const result = await loadSshConfig(path.join(home, 'nope'), { homeDir: home });
    assert.deepStrictEqual(result.hosts, []);
    assert.strictEqual(result.warnings.length, 1);
  });

  test('globToRegExp', () => {
    assert.ok(globToRegExp('*.conf').test('gd.conf'));
    assert.ok(!globToRegExp('*.conf').test('gd.conf.bak'));
    assert.ok(globToRegExp('c?nfig').test('config'));
    assert.ok(!globToRegExp('a.b').test('axb'));
  });
});
