import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { highlightCodeBlock, type TokenKind } from '../utils/highlight';

interface CodeViewerProps {
  code: string;
  fileName: string;
  title?: string;
  allowDownload?: boolean;
  maxHeightClass?: string;
}

const TOKEN_CLASSES: Record<TokenKind, string> = {
  plain: 'text-slate-800 dark:text-slate-200',
  keyword: 'text-emerald-700 dark:text-emerald-400 font-medium',
  string: 'text-amber-700 dark:text-amber-300',
  comment: 'text-slate-400 dark:text-slate-500 italic',
  number: 'text-sky-700 dark:text-sky-300',
  type: 'text-indigo-700 dark:text-indigo-300',
  fn: 'text-blue-700 dark:text-sky-200',
  punct: 'text-slate-500 dark:text-slate-400',
};

export function CodeViewer({
  code,
  fileName,
  title,
  allowDownload = true,
  maxHeightClass = 'max-h-[600px]',
}: CodeViewerProps) {
  const [copied, setCopied] = useState(false);

  const lines = useMemo(() => highlightCodeBlock(code), [code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([code], { type: 'text/typescript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 min-w-0">
          <span className="font-mono font-medium text-slate-900 dark:text-slate-100 truncate">
            {title ?? fileName}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums shrink-0">{lines.length} lines</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              copied
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500'
            }`}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied!' : 'Copy Full Code'}</span>
          </button>

          {allowDownload && (
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download .tsx</span>
            </button>
          )}
        </div>
      </div>

      {/* Code block */}
      <div className={`${maxHeightClass} overflow-auto bg-slate-50/50 dark:bg-slate-950`}>
        <pre className="py-4 font-mono text-[12.5px] leading-relaxed">
          <code>
            {lines.map((tokens, lineIdx) => (
              <div
                key={lineIdx}
                className="flex px-4 hover:bg-slate-100/80 dark:hover:bg-slate-900/70"
              >
                <span
                  aria-hidden="true"
                  className="mr-5 w-8 shrink-0 select-none text-right tabular-nums text-slate-400 dark:text-slate-600"
                >
                  {lineIdx + 1}
                </span>
                <span className="whitespace-pre">
                  {tokens.length === 0
                    ? ' '
                    : tokens.map((tok, tIdx) => (
                        <span key={tIdx} className={TOKEN_CLASSES[tok.kind]}>
                          {tok.value}
                        </span>
                      ))}
                </span>
              </div>
            ))}
          </code>
        </pre>
      </div>
    </div>
  );
}
