import * as assert from 'assert';
import * as vscode from 'vscode';
import { COMMANDS } from '../commands';

suite('Extension Test Suite', () => {
  test('activates and registers all commands', async () => {
    const ext = vscode.extensions.getExtension('predorock.vscode-ssh-group-listing');
    assert.ok(ext, 'extension not found');
    await ext.activate();

    const registered = new Set(await vscode.commands.getCommands(true));
    for (const id of Object.values(COMMANDS)) {
      assert.ok(registered.has(id), `${id} not registered`);
    }
  });

  test('every contributed command is registered', async () => {
    const ext = vscode.extensions.getExtension('predorock.vscode-ssh-group-listing')!;
    const contributed: { command: string }[] = ext.packageJSON.contributes.commands;
    assert.deepStrictEqual(
      contributed.map((c) => c.command).sort(),
      Object.values(COMMANDS).sort(),
    );
  });
});
