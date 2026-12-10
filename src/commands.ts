import * as vscode from 'vscode';
import { HostNode, TreeNode } from './tree/buildTree';
import { HostsProvider } from './tree/hostsProvider';

const REMOTE_SSH_ID = 'ms-vscode-remote.remote-ssh';

export const COMMANDS = {
  refresh: 'sshGroupListing.refresh',
  search: 'sshGroupListing.search',
  connect: 'sshGroupListing.connect',
  connectCurrentWindow: 'sshGroupListing.connectCurrentWindow',
  openTerminal: 'sshGroupListing.openTerminal',
  revealInConfig: 'sshGroupListing.revealInConfig',
  copyAlias: 'sshGroupListing.copyAlias',
  copyHostName: 'sshGroupListing.copyHostName',
} as const;

interface Deps {
  provider: HostsProvider;
  view: vscode.TreeView<TreeNode>;
  reload: () => Promise<void>;
}

export function registerCommands(context: vscode.ExtensionContext, { provider, view, reload }: Deps): void {
  /** Tree context menus pass the node; keybindings/palette fall back to the selection. */
  const targetHost = (node?: TreeNode): HostNode | undefined => {
    const candidate = node ?? view.selection[0];
    return candidate?.kind === 'host' ? candidate : undefined;
  };

  const withHost = (fn: (node: HostNode) => unknown) => (node?: TreeNode) => {
    const host = targetHost(node);
    return host ? fn(host) : undefined;
  };

  context.subscriptions.push(
    vscode.commands.registerCommand(COMMANDS.refresh, reload),
    vscode.commands.registerCommand(COMMANDS.search, () => searchHosts(provider, view)),
    vscode.commands.registerCommand(COMMANDS.connect, withHost((n) => connect(n.host.alias, false))),
    vscode.commands.registerCommand(COMMANDS.connectCurrentWindow, withHost((n) => connect(n.host.alias, true))),
    vscode.commands.registerCommand(COMMANDS.openTerminal, withHost((n) => openTerminal(n.host.alias))),
    vscode.commands.registerCommand(COMMANDS.revealInConfig, withHost((n) => revealInConfig(n))),
    vscode.commands.registerCommand(COMMANDS.copyAlias, withHost((n) => copy(n.host.alias))),
    vscode.commands.registerCommand(
      COMMANDS.copyHostName,
      withHost((n) => (n.host.hostName ? copy(n.host.hostName) : vscode.window.showWarningMessage(`${n.host.alias} has no HostName.`))),
    ),
  );
}

export async function connect(alias: string, reuseWindow: boolean): Promise<void> {
  if (!vscode.extensions.getExtension(REMOTE_SSH_ID)) {
    const choice = await vscode.window.showErrorMessage(
      'Connecting requires the Remote - SSH extension.',
      'Install',
    );
    if (choice === 'Install') {
      await vscode.commands.executeCommand('workbench.extensions.installExtension', REMOTE_SSH_ID);
    }
    return;
  }
  await vscode.commands.executeCommand('vscode.newWindow', {
    remoteAuthority: `ssh-remote+${alias}`,
    reuseWindow,
  });
}

function shellQuote(value: string): string {
  return /^[\w.@:+-]+$/.test(value) ? value : `'${value.replace(/'/g, `'\\''`)}'`;
}

function openTerminal(alias: string): void {
  const terminal = vscode.window.createTerminal({ name: `ssh ${alias}` });
  terminal.show();
  terminal.sendText(`ssh ${shellQuote(alias)}`);
}

async function revealInConfig(node: HostNode): Promise<void> {
  const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(node.host.file));
  const position = new vscode.Position(node.host.line, 0);
  await vscode.window.showTextDocument(doc, {
    selection: new vscode.Range(position, position),
    preview: true,
  });
  vscode.window.activeTextEditor?.revealRange(
    new vscode.Range(position, position),
    vscode.TextEditorRevealType.InCenter,
  );
}

async function copy(value: string): Promise<void> {
  await vscode.env.clipboard.writeText(value);
  vscode.window.setStatusBarMessage(`Copied ${value}`, 2000);
}

interface HostPickItem extends vscode.QuickPickItem {
  node: HostNode;
}

const CONNECT_BUTTON: vscode.QuickInputButton = {
  iconPath: new vscode.ThemeIcon('empty-window'),
  tooltip: 'Connect in New Window',
};

function searchHosts(provider: HostsProvider, view: vscode.TreeView<TreeNode>): void {
  const pick = vscode.window.createQuickPick<HostPickItem>();
  pick.placeholder = 'Search SSH hosts by name, path, alias or HostName';
  pick.matchOnDescription = true;
  pick.matchOnDetail = true;
  pick.items = provider.hostNodes.map((node) => {
    const { host } = node;
    const location = host.path.join(' / ');
    return {
      label: host.label,
      description: host.label !== host.alias ? host.alias : undefined,
      detail: [location, host.hostName].filter(Boolean).join('  ·  ') || undefined,
      buttons: [CONNECT_BUTTON],
      node,
    };
  });

  pick.onDidTriggerItemButton(({ item }) => {
    pick.hide();
    void connect(item.node.host.alias, false);
  });
  pick.onDidAccept(() => {
    const item = pick.selectedItems[0];
    pick.hide();
    if (item) {
      void view.reveal(item.node, { select: true, focus: true, expand: false });
    }
  });
  pick.onDidHide(() => pick.dispose());
  pick.show();
}
