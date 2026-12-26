import React, {useState} from 'react';
import {Check, Copy} from 'lucide-react';

interface Props {
  text: string;
  streaming?: boolean;
}

function isSafeLink(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

const CodeBlock: React.FC<{lang: string; code: string}> = ({lang, code}) => {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  };
  return (
    <div className="my-2.5 rounded-xl overflow-hidden border border-slate-200/80 dark:border-white/10 bg-slate-900 text-slate-100">
      <div className="flex items-center justify-between px-3 py-1.5 bg-slate-800/90 text-[11px] text-slate-300">
        <span className="font-mono">{lang || 'code'}</span>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[var(--lg-accent-text)]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-xs font-mono leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
};

function renderInline(line: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\$[^$\n]+\$|\[[^\]]+\]\([^)\s]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    const k = `${keyPrefix}-${idx++}`;
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={k} className="font-semibold text-slate-900 dark:text-white">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={k} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={k}
          className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-white/10 font-mono text-[12px]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('$') && token.endsWith('$')) {
      nodes.push(
        <span
          key={k}
          className="px-1 py-0.5 rounded bg-emerald-500/10 text-emerald-900 dark:text-emerald-200 font-serif italic"
        >
          {token.slice(1, -1)}
        </span>,
      );
    } else if (token.startsWith('[')) {
      const lm = token.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      if (lm && isSafeLink(lm[2])) {
        nodes.push(
          <a
            key={k}
            href={lm[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-emerald-700 dark:text-emerald-300 underline hover:opacity-80"
          >
            {lm[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < line.length) {
    nodes.push(line.slice(lastIndex));
  }
  return nodes;
}

export const MarkdownMessage: React.FC<Props> = ({text, streaming}) => {
  const blocks: React.ReactNode[] = [];
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      blocks.push(<CodeBlock key={`cb-${i}`} lang={lang} code={codeLines.join('\n')} />);
      i++;
      continue;
    }

    // Display math block $$...$$
    if (line.trim().startsWith('$$')) {
      const mathLines: string[] = [];
      if (line.trim().endsWith('$$') && line.trim().length > 4) {
        mathLines.push(line.trim().slice(2, -2).trim());
        i++;
      } else {
        i++;
        while (i < lines.length && !lines[i].trim().startsWith('$$')) {
          mathLines.push(lines[i]);
          i++;
        }
        i++;
      }
      blocks.push(
        <div
          key={`math-${i}`}
          className="my-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 font-serif italic text-sm text-center overflow-x-auto"
        >
          {mathLines.join('\n')}
        </div>,
      );
      continue;
    }

    // Markdown table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
    ) {
      const parseRow = (r: string) =>
        r
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => c.trim());
      const headers = parseRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        rows.push(parseRow(lines[i]));
        i++;
      }
      blocks.push(
        <div key={`tbl-${i}`} className="my-2.5 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100/80 dark:bg-white/[0.06]">
              <tr>
                {headers.map((h, hi) => (
                  <th key={hi} className="px-3 py-2 font-semibold text-slate-800 dark:text-slate-100 border-b border-slate-200 dark:border-white/10">
                    {renderInline(h, `th-${i}-${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri} className="border-b border-slate-100 dark:border-white/5 last:border-0">
                  {r.map((cell, ci) => (
                    <td key={ci} className="px-3 py-2 text-slate-700 dark:text-slate-300 tabular-nums">
                      {renderInline(cell, `td-${i}-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Horizontal rule
    if (/^\s*([-*_]){3,}\s*$/.test(line)) {
      blocks.push(<hr key={`hr-${i}`} className="my-3 border-slate-200 dark:border-white/10" />);
      i++;
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = renderInline(headingMatch[2], `h-${i}`);
      const cls =
        level === 1
          ? 'text-base font-bold text-slate-900 dark:text-white mt-3 mb-1'
          : level === 2
          ? 'text-sm font-bold text-slate-900 dark:text-white mt-2.5 mb-1'
          : 'text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200 mt-2 mb-1';
      blocks.push(
        <div key={`hd-${i}`} className={cls}>
          {content}
        </div>,
      );
      i++;
      continue;
    }

    // Blockquote
    if (line.trim().startsWith('>')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].trim().slice(1).trim());
        i++;
      }
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="my-2 pl-3 border-l-2 border-emerald-500/60 text-xs text-slate-600 dark:text-slate-300 italic"
        >
          {qLines.map((ql, qi) => (
            <p key={qi}>{renderInline(ql, `bq-${i}-${qi}`)}</p>
          ))}
        </blockquote>,
      );
      continue;
    }

    // Bullet list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-1.5 pl-5 list-disc space-y-1">
          {items.map((it, ii) => (
            <li key={ii}>{renderInline(it, `li-${i}-${ii}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-1.5 pl-5 list-decimal space-y-1">
          {items.map((it, ii) => (
            <li key={ii}>{renderInline(it, `oli-${i}-${ii}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Empty line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Paragraph
    blocks.push(
      <p key={`p-${i}`} className="my-1 leading-relaxed">
        {renderInline(line, `p-${i}`)}
      </p>,
    );
    i++;
  }

  return (
    <div className="text-sm leading-relaxed break-words">
      {blocks}
      {streaming && <span className="ai-stream-cursor" aria-label="Streaming" />}
    </div>
  );
};
