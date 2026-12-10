import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { ParsedHost, parseSshConfig } from './parser';

/** A directory + file-name pattern to watch for changes. */
export interface WatchTarget {
  dir: string;
  pattern: string;
}

export interface LoadResult {
  /** Connectable hosts, first definition of each alias wins (as in ssh). */
  hosts: ParsedHost[];
  /** Every config file that was read, in read order. */
  files: string[];
  watchTargets: WatchTarget[];
  warnings: string[];
}

export interface LoadOptions {
  /** Overrides the home directory (used to resolve `~` and relative Includes). */
  homeDir?: string;
  maxDepth?: number;
}

export function expandHome(p: string, home: string = os.homedir()): string {
  if (p === '~') {
    return home;
  }
  if (p.startsWith('~/')) {
    return path.join(home, p.slice(2));
  }
  return p;
}

/** Converts a glob file-name pattern (`*`, `?`) into an anchored RegExp. */
export function globToRegExp(pattern: string): RegExp {
  let source = '';
  for (const ch of pattern) {
    if (ch === '*') {
      source += '[^/]*';
    } else if (ch === '?') {
      source += '[^/]';
    } else {
      source += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${source}$`);
}

export async function loadSshConfig(rootFile: string, options: LoadOptions = {}): Promise<LoadResult> {
  const home = options.homeDir ?? os.homedir();
  const sshDir = path.join(home, '.ssh');
  const maxDepth = options.maxDepth ?? 16;

  const hosts: ParsedHost[] = [];
  const seenAliases = new Set<string>();
  const visited = new Set<string>();
  const files: string[] = [];
  const watchTargets = new Map<string, WatchTarget>();
  const warnings: string[] = [];

  const addWatch = (dir: string, pattern: string) => {
    watchTargets.set(`${dir}\0${pattern}`, { dir, pattern });
  };

  async function expandInclude(pattern: string): Promise<string[]> {
    let p = expandHome(pattern, home);
    if (!path.isAbsolute(p)) {
      p = path.join(sshDir, p);
    }
    const dir = path.dirname(p);
    const base = path.basename(p);
    addWatch(dir, base);
    if (!/[*?]/.test(base)) {
      return [p];
    }
    const re = globToRegExp(base);
    try {
      const dirents = await fs.readdir(dir, { withFileTypes: true });
      return dirents
        .filter((d) => (d.isFile() || d.isSymbolicLink()) && re.test(d.name))
        // Like glob(3), wildcards don't match a leading dot.
        .filter((d) => !d.name.startsWith('.') || base.startsWith('.'))
        .map((d) => d.name)
        .sort()
        .map((name) => path.join(dir, name));
    } catch (err) {
      warnings.push(`Cannot list ${dir}: ${(err as Error).message}`);
      return [];
    }
  }

  async function visit(file: string, depth: number): Promise<void> {
    const resolved = path.resolve(file);
    if (visited.has(resolved)) {
      return;
    }
    if (depth > maxDepth) {
      warnings.push(`Include depth limit reached at ${resolved}`);
      return;
    }
    visited.add(resolved);

    let text: string;
    try {
      text = await fs.readFile(resolved, 'utf8');
    } catch (err) {
      warnings.push(`Cannot read ${resolved}: ${(err as Error).message}`);
      return;
    }
    files.push(resolved);

    for (const entry of parseSshConfig(text, resolved)) {
      if (entry.kind === 'host') {
        if (!seenAliases.has(entry.host.alias)) {
          seenAliases.add(entry.host.alias);
          hosts.push(entry.host);
        }
        continue;
      }
      for (const pattern of entry.patterns) {
        for (const included of await expandInclude(pattern)) {
          await visit(included, depth + 1);
        }
      }
    }
  }

  const root = path.resolve(expandHome(rootFile, home));
  addWatch(path.dirname(root), path.basename(root));
  await visit(root, 0);

  return { hosts, files, watchTargets: [...watchTargets.values()], warnings };
}
