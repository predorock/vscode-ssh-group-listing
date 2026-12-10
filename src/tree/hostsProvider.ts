import * as path from 'path';
import * as vscode from 'vscode';
import { ParsedHost } from '../sshConfig/parser';
import { buildTree, collectHosts, FolderNode, HostNode, TreeNode } from './buildTree';

export class HostsProvider implements vscode.TreeDataProvider<TreeNode> {
  private root: FolderNode = buildTree([]);
  private hosts: HostNode[] = [];
  private readonly changeEmitter = new vscode.EventEmitter<TreeNode | undefined | void>();
  readonly onDidChangeTreeData = this.changeEmitter.event;

  setHosts(hosts: readonly ParsedHost[]): void {
    this.root = buildTree(hosts);
    this.hosts = collectHosts(this.root);
    this.changeEmitter.fire();
  }

  get hostNodes(): readonly HostNode[] {
    return this.hosts;
  }

  getChildren(element?: TreeNode): TreeNode[] {
    const folder = element ?? this.root;
    return folder.kind === 'folder' ? folder.children : [];
  }

  getParent(element: TreeNode): TreeNode | undefined {
    const parent = element.parent;
    return parent && parent !== this.root ? parent : undefined;
  }

  getTreeItem(element: TreeNode): vscode.TreeItem {
    if (element.kind === 'folder') {
      const item = new vscode.TreeItem(element.name, vscode.TreeItemCollapsibleState.Collapsed);
      item.id = element.id;
      item.description = String(element.hostCount);
      item.iconPath = vscode.ThemeIcon.Folder;
      item.contextValue = 'folder';
      return item;
    }

    const { host } = element;
    const item = new vscode.TreeItem(host.label, vscode.TreeItemCollapsibleState.None);
    item.id = element.id;
    // Root hosts are labelled with their alias already, so show the address instead.
    item.description = host.label !== host.alias ? host.alias : host.hostName;
    item.tooltip = hostTooltip(host);
    item.iconPath = new vscode.ThemeIcon('vm');
    item.contextValue = 'host';
    return item;
  }

  dispose(): void {
    this.changeEmitter.dispose();
  }
}

function hostTooltip(host: ParsedHost): vscode.MarkdownString {
  const md = new vscode.MarkdownString();
  md.appendMarkdown('**');
  md.appendText(host.label);
  md.appendMarkdown('**\n\n');
  const rows: [string, string | undefined][] = [
    ['Alias', host.alias],
    ['HostName', host.hostName],
    ['User', host.user],
    ['Port', host.port],
    ['ProxyJump', host.proxyJump],
    ['Defined in', `${path.basename(host.file)}:${host.line + 1}`],
  ];
  for (const [key, value] of rows) {
    if (value) {
      md.appendMarkdown(`${key}: `);
      md.appendText(value);
      md.appendMarkdown('  \n');
    }
  }
  return md;
}
