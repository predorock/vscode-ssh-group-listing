import * as assert from 'assert';
import { ParsedHost } from '../sshConfig/parser';
import { buildTree, collectHosts, FolderNode, TreeNode } from '../tree/buildTree';

function host(alias: string, path: string[] = [], label = alias): ParsedHost {
  return { alias, path, label, file: '/cfg', line: 0 };
}

function names(nodes: TreeNode[]): string[] {
  return nodes.map((n) => (n.kind === 'folder' ? `${n.name}/` : n.host.label));
}

suite('buildTree', () => {
  test('merges identical folder names and keeps root hosts at the root', () => {
    const root = buildTree([
      host('a', ['ACME', 'PROD'], 'a'),
      host('b', ['ACME', 'PROD'], 'b'),
      host('c', ['ACME', 'STAGE'], 'c'),
      host('bastion01'),
    ]);
    assert.deepStrictEqual(names(root.children), ['ACME/', 'bastion01']);
    const gd = root.children[0] as FolderNode;
    assert.strictEqual(gd.hostCount, 3);
    assert.deepStrictEqual(names(gd.children), ['PROD/', 'STAGE/']);
    assert.strictEqual((gd.children[0] as FolderNode).hostCount, 2);
    assert.strictEqual(root.hostCount, 4);
  });

  test('folder names are case-sensitive', () => {
    const root = buildTree([host('a', ['PROD']), host('b', ['Prod'])]);
    assert.strictEqual(root.children.length, 2);
  });

  test('folders first, then natural sort', () => {
    const root = buildTree([
      host('w10', ['X'], 'wallet10'),
      host('w2', ['X'], 'wallet2'),
      host('zeta'),
      host('alpha', ['Y']),
      host('beta'),
    ]);
    assert.deepStrictEqual(names(root.children), ['X/', 'Y/', 'beta', 'zeta']);
    assert.deepStrictEqual(names((root.children[0] as FolderNode).children), ['wallet2', 'wallet10']);
  });

  test('parents and ids are set so the tree can reveal nodes', () => {
    const root = buildTree([host('a', ['A', 'B'])]);
    const [a] = collectHosts(root);
    assert.strictEqual(a.id, 'host:a');
    assert.strictEqual(a.parent.name, 'B');
    assert.strictEqual(a.parent.parent?.name, 'A');
    assert.strictEqual(a.parent.parent?.parent, root);
    assert.notStrictEqual(a.parent.id, a.parent.parent?.id);
  });
});
