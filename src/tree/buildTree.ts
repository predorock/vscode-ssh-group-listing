import { ParsedHost } from '../sshConfig/parser';

export interface FolderNode {
  kind: 'folder';
  name: string;
  id: string;
  parent?: FolderNode;
  children: TreeNode[];
  /** Number of hosts anywhere below this folder. */
  hostCount: number;
}

export interface HostNode {
  kind: 'host';
  id: string;
  host: ParsedHost;
  parent: FolderNode;
}

export type TreeNode = FolderNode | HostNode;

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function nodeName(node: TreeNode): string {
  return node.kind === 'folder' ? node.name : node.host.label;
}

function compareNodes(a: TreeNode, b: TreeNode): number {
  if (a.kind !== b.kind) {
    return a.kind === 'folder' ? -1 : 1;
  }
  return collator.compare(nodeName(a), nodeName(b));
}

/** Builds the folder hierarchy; the returned root folder is not displayed itself. */
export function buildTree(hosts: readonly ParsedHost[]): FolderNode {
  const root: FolderNode = { kind: 'folder', name: '', id: 'folder:', children: [], hostCount: 0 };
  const subfolders = new Map<FolderNode, Map<string, FolderNode>>();

  for (const host of hosts) {
    let folder = root;
    for (const segment of host.path) {
      let byName = subfolders.get(folder);
      if (!byName) {
        byName = new Map();
        subfolders.set(folder, byName);
      }
      let child = byName.get(segment);
      if (!child) {
        child = {
          kind: 'folder',
          name: segment,
          id: `${folder.id}/${encodeURIComponent(segment)}`,
          parent: folder,
          children: [],
          hostCount: 0,
        };
        byName.set(segment, child);
        folder.children.push(child);
      }
      folder = child;
    }
    folder.children.push({ kind: 'host', id: `host:${host.alias}`, host, parent: folder });
  }

  finalize(root);
  return root;
}

function finalize(folder: FolderNode): number {
  let count = 0;
  for (const child of folder.children) {
    count += child.kind === 'folder' ? finalize(child) : 1;
  }
  folder.children.sort(compareNodes);
  folder.hostCount = count;
  return count;
}

/** Depth-first list of every host node. */
export function collectHosts(folder: FolderNode, out: HostNode[] = []): HostNode[] {
  for (const child of folder.children) {
    if (child.kind === 'folder') {
      collectHosts(child, out);
    } else {
      out.push(child);
    }
  }
  return out;
}
