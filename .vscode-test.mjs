import { defineConfig } from '@vscode/test-cli';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// macOS limits IPC socket paths to 103 chars; the default user-data dir under
// .vscode-test/ is too long on CI runners, so use a short temp dir instead.
const userDataDir = mkdtempSync(join(tmpdir(), 'vsct-'));

export default defineConfig({
  files: 'out/test/**/*.test.js',
  launchArgs: [`--user-data-dir=${userDataDir}`],
});
