# Security Policy

## Reporting a vulnerability

Please **do not** open a public issue for security problems. Instead, use GitHub's
[private vulnerability reporting](https://github.com/predorock/vscode-ssh-group-listing/security/advisories/new).

You can expect an initial response within a week. Fixes are released as a new patch version.

## Scope

The extension reads local SSH config files and launches `ssh` / Remote - SSH with host aliases taken from them. It never writes to config files or sends data over the network itself.
