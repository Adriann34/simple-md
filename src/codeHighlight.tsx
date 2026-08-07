import type { ReactNode } from 'react';

type TokenKind = 'comment' | 'string' | 'number' | 'keyword' | 'function' | 'property' | 'boolean' | 'operator';

const languageNames: Record<string, string> = {
  bash: 'Shell',
  css: 'CSS',
  html: 'HTML',
  javascript: 'JavaScript',
  js: 'JavaScript',
  json: 'JSON',
  jsx: 'JSX',
  markdown: 'Markdown',
  md: 'Markdown',
  python: 'Python',
  py: 'Python',
  sh: 'Shell',
  shell: 'Shell',
  sql: 'SQL',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  tsx: 'TSX',
  xml: 'XML',
};

const keywordSets: Record<string, Set<string>> = {
  css: new Set(['important', 'from', 'to']),
  javascript: new Set(['as', 'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default', 'else', 'export', 'extends', 'finally', 'for', 'from', 'function', 'if', 'import', 'in', 'let', 'new', 'of', 'return', 'static', 'switch', 'this', 'throw', 'try', 'typeof', 'var', 'while', 'with', 'yield']),
  json: new Set(['true', 'false', 'null']),
  python: new Set(['and', 'as', 'assert', 'async', 'await', 'break', 'case', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'match', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield']),
  shell: new Set(['case', 'do', 'done', 'elif', 'else', 'esac', 'fi', 'for', 'function', 'if', 'in', 'then', 'until', 'while']),
  sql: new Set(['alter', 'and', 'as', 'create', 'delete', 'drop', 'from', 'group', 'insert', 'into', 'join', 'left', 'limit', 'not', 'null', 'on', 'or', 'order', 'select', 'set', 'table', 'update', 'values', 'where']),
  typescript: new Set(['as', 'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default', 'else', 'enum', 'export', 'extends', 'finally', 'for', 'from', 'function', 'if', 'implements', 'import', 'in', 'interface', 'let', 'new', 'of', 'private', 'public', 'return', 'static', 'switch', 'this', 'throw', 'try', 'type', 'typeof', 'var', 'while', 'with', 'yield']),
};

const aliases: Record<string, string> = { js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript', py: 'python', sh: 'shell', bash: 'shell' };

function normalizedLanguage(language: string): string {
  return aliases[language.toLowerCase()] ?? language.toLowerCase();
}

export function getLanguageName(language?: string): string {
  if (!language) return 'Code';
  const normalized = language.toLowerCase();
  return languageNames[normalized] ?? language.charAt(0).toUpperCase() + language.slice(1);
}

function tokenKind(value: string, language: string, before: string): TokenKind | null {
  if (/^#/.test(value) && language === 'css') return null;
  if (/^(\/\/|\/\*|<!--|#|--)/.test(value)) return 'comment';
  if (/^(?:['"`]|`)/.test(value)) return 'string';
  if (/^\d/.test(value)) return 'number';
  if (/^(true|false|null|undefined|None|True|False)$/.test(value)) return 'boolean';
  if (keywordSets[language]?.has(value)) return 'keyword';
  if (/^[A-Za-z_$][\w$-]*$/.test(value) && /\s*\(/.test(before)) return 'function';
  if (language === 'css' && /^[\w-]+$/.test(value) && /\s*:/.test(before)) return 'property';
  if (/^(=>|===|!==|==|!=|<=|>=|&&|\|\||[+*/%=<>!?&|~-])$/.test(value)) return 'operator';
  return null;
}

export function highlightCode(source: string, language = ''): ReactNode[] {
  const normalized = normalizedLanguage(language);
  const pattern = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|#[^\n]*|--[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][\w$-]*\b|=>|===|!==|==|!=|<=|>=|&&|\|\||[+*/%=<>!?&|~-])/g;
  const result: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source)) !== null) {
    if (match.index > lastIndex) result.push(source.slice(lastIndex, match.index));
    const value = match[0];
    const kind = tokenKind(value, normalized, source.slice(Math.max(0, match.index - 1), match.index + value.length + 2));
    result.push(kind ? <span className={`token-${kind}`} key={`${match.index}-${value}`}>{value}</span> : value);
    lastIndex = match.index + value.length;
  }
  if (lastIndex < source.length) result.push(source.slice(lastIndex));
  return result;
}
