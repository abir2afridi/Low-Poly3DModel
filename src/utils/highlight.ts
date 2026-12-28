export type TokenKind =
  | 'plain'
  | 'keyword'
  | 'string'
  | 'comment'
  | 'number'
  | 'type'
  | 'fn'
  | 'punct';

export interface HighlightToken {
  kind: TokenKind;
  value: string;
}

const KEYWORDS = new Set([
  'import',
  'from',
  'export',
  'default',
  'function',
  'return',
  'const',
  'let',
  'var',
  'if',
  'else',
  'for',
  'while',
  'of',
  'in',
  'new',
  'true',
  'false',
  'null',
  'undefined',
  'typeof',
  'as',
  'interface',
  'type',
  'try',
  'catch',
  'finally',
  'void',
  'break',
  'continue',
  'switch',
  'case',
]);

const TYPES = new Set([
  'THREE',
  'string',
  'number',
  'boolean',
  'HTMLElement',
  'HTMLDivElement',
  'WebGL2RenderingContext',
  'WebGLRenderingContext',
  'ResizeObserver',
  'React',
  'CSSProperties',
]);

const TOKEN_REGEX =
  /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][A-Za-z0-9_$]*\b|[{}()[\].,;:+\-*/=<>!&|?]+)/g;

export function tokenizeTsxLine(line: string): HighlightToken[] {
  const tokens: HighlightToken[] = [];
  let lastIndex = 0;

  TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = TOKEN_REGEX.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: 'plain', value: line.slice(lastIndex, match.index) });
    }

    const value = match[0];
    let kind: TokenKind = 'plain';

    if (value.startsWith('//') || value.startsWith('/*')) {
      kind = 'comment';
    } else if (value.startsWith("'") || value.startsWith('"') || value.startsWith('`')) {
      kind = 'string';
    } else if (/^(?:0x[0-9a-fA-F]+|\d)/.test(value)) {
      kind = 'number';
    } else if (KEYWORDS.has(value)) {
      kind = 'keyword';
    } else if (TYPES.has(value) || /^[A-Z][A-Za-z0-9_]*$/.test(value)) {
      kind = 'type';
    } else if (/^[a-z_$]/.test(value)) {
      const nextChar = line[match.index + value.length];
      kind = nextChar === '(' ? 'fn' : 'plain';
    } else {
      kind = 'punct';
    }

    tokens.push({ kind, value });
    lastIndex = match.index + value.length;
  }

  if (lastIndex < line.length) {
    tokens.push({ kind: 'plain', value: line.slice(lastIndex) });
  }

  return tokens;
}

export function highlightCodeBlock(code: string): HighlightToken[][] {
  return code.split(/\r?\n/).map((line) => tokenizeTsxLine(line));
}
