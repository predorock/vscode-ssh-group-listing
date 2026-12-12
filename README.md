# SSH Group Listing

[![VS Code Marketplace](https://img.shields.io/badge/VS%20Code%20Marketplace-SSH%20Group%20Listing-007ACC?logo=visualstudiocode)](https://marketplace.visualstudio.com/items?itemName=predorock.vscode-ssh-group-listing)
[![CI](https://github.com/predorock/vscode-ssh-group-listing/actions/workflows/ci.yml/badge.svg)](https://github.com/predorock/vscode-ssh-group-listing/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Browse hundreds (or thousands) of SSH hosts in a VS Code sidebar tree, organised into folders that **you** define with a one-line comment in your `~/.ssh/config`.

## Installation

Install **[SSH Group Listing from the VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=predorock.vscode-ssh-group-listing)**, or:

- in VS Code, open the Extensions view (`Ctrl+Shift+X` / `Cmd+Shift+X`) and search for **SSH Group Listing**;
- from a terminal: `code --install-extension predorock.vscode-ssh-group-listing`.

Then click the **SSH Hosts** icon in the Activity Bar.

## How it works

Put a path comment directly above a `Host` entry. Segments are separated by ` / `; the last segment is the name shown in the tree, everything before it becomes nested folders:

```sshconfig
# ACME / SHOP / EU / PROD / web-frontend02
Host acme-prod-web-frontend02
    HostName 192.0.2.23
    ProxyJump bastion01
```

```
SSH HOSTS
└─ 📁 ACME
   └─ 📁 SHOP
      └─ 📁 EU
         └─ 📁 PROD
            └─ 🖥 web-frontend02   acme-prod-web-frontend02
```

Hosts without a path comment are listed at the root, so the extension works on any existing config.

### Parsing rules

| Rule | Detail |
|---|---|
| Position | The comment must be on the line **immediately** above `Host` — a blank line or another comment in between breaks the link. |
| Separator | Segments are split on ` / ` (slash surrounded by spaces), so labels like `10.0.0.0/24` stay intact. |
| Ignored comments | Banners such as `# ===== ACME / STAGE =====` and comments without ` / ` are ignored. |
| Wildcards | `Host` blocks with `*`, `?` or `!` patterns (e.g. `Host acme-*`) hold shared defaults and are hidden. |
| Multiple aliases | For `Host a b c`, the first alias (`a`) is used. |
| Duplicates | If an alias is defined twice, the first definition wins (same as `ssh`). |
| Folders | Folders with identical names (case-sensitive) are merged. Folders come first, then natural sort (`web2` before `web10`). |

### Which files are read

The extension starts from `remote.SSH.configFile` (if you set it for Remote - SSH) or `~/.ssh/config`, and follows every `Include` directive recursively — `~` expansion, glob patterns like `config.d/*.conf`, and relative paths (resolved against `~/.ssh`) are supported. All these files are watched, so the tree refreshes automatically when you edit them.

## Features

- **Connect** — hover a host and click **→** (current window) or **⧉** (new window). Requires [Remote - SSH](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-ssh).
- **Right-click menu** — Connect in Current / New Window, Open SSH in Terminal, Reveal in Config File, Copy Alias, Copy HostName.
- **Search** — the 🔍 button in the view title searches every host by label, folder path, alias and HostName, then reveals it in the tree.
- **Tooltips** — alias, HostName, User, Port, ProxyJump and the file/line where the host is defined.
- **Host counts** next to every folder.
- Works in remote windows too: the extension runs on your local machine (UI side) and always lists your local config.

## Requirements

- VS Code 1.100 or newer.
- [Remote - SSH](https://marketplace.visualstudio.com/items?itemName=ms-vscode-remote.remote-ssh) to connect (browsing works without it; you'll be offered to install it on first connect).

## Privacy

The extension only reads your SSH config files locally. It sends nothing anywhere and never writes to your config.

## Contributing

Bug reports and pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
