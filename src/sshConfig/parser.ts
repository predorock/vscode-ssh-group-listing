/**
 * Minimal, line-based ssh_config parser.
 *
 * It only understands what the sidebar needs: `Host` blocks (with the path
 * comment directly above them), a handful of host options, `Include` and
 * `Match` (which terminates the current Host block).
 */

export interface ParsedHost {
  /** First pattern of the `Host` line: what you pass to `ssh`. */
  alias: string;
  /** Folder segments taken from the path comment (empty = root). */
  path: string[];
  /** Last segment of the path comment, or the alias when there is none. */
  label: string;
  hostName?: string;
  user?: string;
  port?: string;
  proxyJump?: string;
  /** Absolute path of the file that defines the host. */
  file: string;
  /** 0-based line of the `Host` keyword. */
  line: number;
}

export type ConfigEntry =
  | { kind: 'host'; host: ParsedHost }
  | { kind: 'include'; patterns: string[]; line: number };

const WILDCARD = /[*?!]/;
const PATH_SEPARATOR = /\s+\/\s+/;
const KEYWORD_LINE = /^(\S+?)(?:\s*=\s*|\s+)(.*)$/;

/** Splits option arguments on whitespace, honouring double quotes. */
export function tokenize(args: string): string[] {
  const tokens: string[] = [];
  const re = /"([^"]*)"|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(args)) !== null) {
    tokens.push(m[1] ?? m[2]);
  }
  return tokens;
}

/**
 * Parses a `# A / B / C / label` comment into its segments.
 * Returns undefined for anything that is not a path comment
 * (plain comments, `# ===== banner =====` lines, single segments).
 */
export function parsePathComment(line: string): string[] | undefined {
  const trimmed = line.trim();
  if (!trimmed.startsWith('#')) {
    return undefined;
  }
  const text = trimmed.replace(/^#+/, '').trim();
  if (text.startsWith('=')) {
    return undefined;
  }
  const segments = text
    .split(PATH_SEPARATOR)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return segments.length >= 2 ? segments : undefined;
}

export function parseSshConfig(text: string, file: string): ConfigEntry[] {
  const entries: ConfigEntry[] = [];
  let current: ParsedHost | undefined;
  let previousComment: string | undefined;

  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line.startsWith('#')) {
      previousComment = line;
      continue;
    }
    const commentAbove = previousComment;
    previousComment = undefined;

    if (line === '') {
      continue;
    }
    const match = KEYWORD_LINE.exec(line);
    if (!match) {
      continue;
    }
    const keyword = match[1].toLowerCase();
    const args = tokenize(match[2]);

    if (keyword === 'host') {
      current = undefined;
      if (args.length === 0 || args.some((a) => WILDCARD.test(a))) {
        continue;
      }
      const segments = commentAbove ? parsePathComment(commentAbove) : undefined;
      current = {
        alias: args[0],
        path: segments ? segments.slice(0, -1) : [],
        label: segments ? segments[segments.length - 1] : args[0],
        file,
        line: i,
      };
      entries.push({ kind: 'host', host: current });
      continue;
    }
    if (keyword === 'match') {
      current = undefined;
      continue;
    }
    if (keyword === 'include') {
      entries.push({ kind: 'include', patterns: args, line: i });
      continue;
    }

    const value = args[0];
    if (!current || value === undefined) {
      continue;
    }
    // ssh uses the first value it sees for each option.
    switch (keyword) {
      case 'hostname':
        current.hostName ??= value;
        break;
      case 'user':
        current.user ??= value;
        break;
      case 'port':
        current.port ??= value;
        break;
      case 'proxyjump':
        current.proxyJump ??= value;
        break;
    }
  }
  return entries;
}
