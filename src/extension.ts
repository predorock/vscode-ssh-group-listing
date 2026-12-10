import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { registerCommands } from './commands';
import { expandHome, loadSshConfig, WatchTarget } from './sshConfig/loader';
import { TreeNode } from './tree/buildTree';
import { HostsProvider } from './tree/hostsProvider';

export const VIEW_ID = 'sshGroupListing.hosts';

function rootConfigPath(): string {
  const configured = vscode.workspace.getConfiguration('remote.SSH').get<string>('configFile')?.trim();
  return configured ? path.resolve(expandHome(configured)) : path.join(os.homedir(), '.ssh', 'config');
}

export function activate(context: vscode.ExtensionContext) {
  const log = vscode.window.createOutputChannel('SSH Hosts', { log: true });
  const provider = new HostsProvider();
  const view = vscode.window.createTreeView<TreeNode>(VIEW_ID, {
    treeDataProvider: provider,
    showCollapseAll: true,
  });

  let watchers: vscode.Disposable[] = [];
  let reloadTimer: NodeJS.Timeout | undefined;
  let generation = 0;

  const disposeWatchers = () => {
    watchers.forEach((w) => w.dispose());
    watchers = [];
  };

  const scheduleReload = () => {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(() => void reload(), 300);
  };

  const watch = (targets: WatchTarget[]) => {
    disposeWatchers();
    for (const { dir, pattern } of targets) {
      const watcher = vscode.workspace.createFileSystemWatcher(
        new vscode.RelativePattern(vscode.Uri.file(dir), pattern),
      );
      watcher.onDidChange(scheduleReload);
      watcher.onDidCreate(scheduleReload);
      watcher.onDidDelete(scheduleReload);
      watchers.push(watcher);
    }
  };

  async function reload(): Promise<void> {
    const current = ++generation;
    const root = rootConfigPath();
    try {
      const result = await loadSshConfig(root);
      if (current !== generation) {
        return; // a newer reload superseded this one
      }
      result.warnings.forEach((w) => log.warn(w));
      log.info(`Loaded ${result.hosts.length} hosts from ${result.files.length} files (root: ${root})`);
      provider.setHosts(result.hosts);
      view.description = `${result.hosts.length} hosts`;
      view.message = result.hosts.length === 0 ? `No SSH hosts found in ${root}.` : undefined;
      watch(result.watchTargets);
    } catch (err) {
      log.error(`Failed to load SSH config: ${(err as Error).message}`);
    }
  }

  context.subscriptions.push(
    log,
    provider,
    view,
    { dispose: () => { clearTimeout(reloadTimer); disposeWatchers(); } },
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('remote.SSH.configFile')) {
        scheduleReload();
      }
    }),
  );

  registerCommands(context, { provider, view, reload });
  void reload();
}

export function deactivate() {}
