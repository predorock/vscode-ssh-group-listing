# Changelog

All notable changes to this project are documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.1] - 2026-12-12

### Changed

- README: Marketplace badge and an Installation section.

## [0.1.0] - 2026-12-10

### Added

- **SSH Hosts** view in the Activity Bar, showing hosts from `~/.ssh/config` grouped by `# A / B / label` path comments.
- Recursive `Include` support with `~`, globs and relative paths; `remote.SSH.configFile` is honoured.
- Automatic refresh when any config file changes, plus a manual Refresh button.
- Inline **Connect in Current Window** and **Connect in New Window** buttons (via Remote - SSH).
- Context menu: Open SSH in Terminal, Reveal in Config File, Copy Alias, Copy HostName.
- **Search SSH Hosts…** quick pick across label, path, alias and HostName.

[Unreleased]: https://github.com/predorock/vscode-ssh-group-listing/compare/v0.1.1...HEAD
[0.1.1]: https://github.com/predorock/vscode-ssh-group-listing/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/predorock/vscode-ssh-group-listing/releases/tag/v0.1.0
