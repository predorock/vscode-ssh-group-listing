set shell := ["bash", "-euo", "pipefail", "-c"]

name := "vscode-ssh-group-listing"
version := `node -p "require('./package.json').version"`
vsix := name + "-" + version + ".vsix"
ext_id := `node -p "const p=require('./package.json'); p.publisher + '.' + p.name"`

# List recipes
default:
    @just --list

# Install npm dependencies if missing
deps:
    @[ -d node_modules ] || npm install

# Type-check, lint and bundle to dist/
build: deps
    npm run compile

# Build, then open a VS Code window with the extension loaded (no install)
run *args: build
    code --new-window --extensionDevelopmentPath="{{justfile_directory()}}" {{args}}

# Rebuild on every change (reload the dev window with Cmd+R to pick it up)
watch: deps
    npm run watch

# Run the test suite inside VS Code
test: deps
    npm test

# Build a .vsix package
package: deps
    npx vsce package --out {{vsix}}

# Package and install into your local VS Code
install: package
    code --install-extension {{vsix}} --force
    @echo "Installed {{ext_id}} {{version}}. Reload open VS Code windows (Developer: Reload Window)."

# Remove the installed extension from your local VS Code
uninstall:
    code --uninstall-extension {{ext_id}}

# Delete build output
clean:
    rm -rf dist out *.vsix
