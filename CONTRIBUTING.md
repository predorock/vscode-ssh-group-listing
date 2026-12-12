# Contributing

Thanks for helping out! Bug reports, ideas and pull requests are all welcome.

## Getting started

Requirements: Node.js 22 (see `.nvmrc`), VS Code, and optionally [`just`](https://github.com/casey/just).

```sh
npm install
just run        # build and open a VS Code window with the extension loaded
just watch      # rebuild on change, then Cmd/Ctrl+R in that window
just test       # lint + type-check + tests inside VS Code
```

No `just`? Use the npm scripts directly (`npm run compile`, `npm run watch`, `npm test`) or press `F5` in VS Code.

## Project layout

| Path | What lives there |
|---|---|
| `src/sshConfig/parser.ts` | Pure ssh_config parser (no `vscode` import) — Host blocks, path comments, Include. |
| `src/sshConfig/loader.ts` | Resolves `Include` recursively, expands globs, collects files to watch. |
| `src/tree/buildTree.ts` | Pure function turning hosts into the folder tree (sorting, counts). |
| `src/tree/hostsProvider.ts` | VS Code `TreeDataProvider`. |
| `src/commands.ts` | Connect, terminal, reveal, copy and search commands. |
| `src/extension.ts` | Activation: wires the view, file watchers and commands. |
| `src/test/` | Mocha tests, run inside VS Code by `@vscode/test-cli`. |

Keep parsing and tree logic free of `vscode` imports so it stays easy to unit-test.

## Pull requests

1. Fork and create a branch from `main`.
2. Add or update tests for any behaviour change.
3. Make sure `npm test` passes (it also lints and type-checks).
4. Add a line under **Unreleased** in `CHANGELOG.md` for user-facing changes.
5. Open the PR. CI must be green before it can be merged.

**Never commit real SSH config data** (hostnames, IPs, usernames) in tests, docs or screenshots — use fictitious names and the `192.0.2.0/24` documentation range.

## Releasing (maintainers)

1. Move the **Unreleased** entries in `CHANGELOG.md` to a new version section.
2. Bump `version` in `package.json` (`npm version <patch|minor|major> --no-git-tag-version`), commit via PR.
3. After merging, tag `main`: `git tag v0.2.0 && git push origin v0.2.0`.

The **Release** workflow then runs in the `marketplace` GitHub environment, which only `v*` tags can deploy to:

1. It checks that the tag matches `package.json`, runs the tests and packages the `.vsix`.
2. It publishes to the VS Code Marketplace with **trusted publishing** (`vsce publish --oidc`). No token is stored: the `predorock` publisher trusts GitHub's OIDC identity for this repo, workflow and environment.
3. It creates the GitHub Release with the `.vsix` and the CHANGELOG notes.

The extension is published only to the official [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=predorock.vscode-ssh-group-listing) (not Open VSX).

Every step is safe to re-run: versions already published are skipped and the release asset is replaced.
