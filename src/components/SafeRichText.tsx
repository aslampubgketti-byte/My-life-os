import React from 'react';

interface Props {
  content: string;
  onToggleChecklistLine?: (lineIndex: number) => void;
}

function isSafeUrl(url: string): boolean {
  try {
    const u = new URL(url.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' || u.protocol === 'mailto:';
  } catch {
    return false;
  }
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  // Matches **bold**, *italic*, `code`, or [label](url)
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-slate-900 dark:text-slate-100">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(<em key={`${keyPrefix}-i-${idx}`} className="italic">{token.slice(1, -1)}</em>);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={`${keyPrefix}-c-${idx}`} className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 font-mono text-[12px]">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('[')) {
      const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (m && isSafeUrl(m[2])) {
        parts.push(
          <a
            key={`${keyPrefix}-a-${idx}`}
            href={m[2].trim()}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#14532D] dark:text-emerald-400 underline underline-offset-2"
          >
            {m[1]}
          </a>,
        );
      } else {
        parts.push(token);
      }
    }
    lastIndex = regex.lastIndex;
    idx++;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

export const SafeRichText: React.FC<Props> = ({content, onToggleChecklistLine}) => {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const codeLines: string[] = [];
      const start = i;
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      blocks.push(
        <pre
          key={`code-${start}`}
          className="p-3 rounded-xl bg-slate-900 text-slate-100 dark:bg-black/50 font-mono text-xs overflow-x-auto leading-relaxed"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>,
      );
      i++;
      continue;
    }

    // Heading
    if (line.startsWith('### ')) {
      blocks.push(
        <h4 key={`h3-${i}`} className="text-sm font-semibold text-slate-900 dark:text-slate-100 pt-2">
          {renderInline(line.slice(4), `h3-${i}`)}
        </h4>,
      );
      i++;
      continue;
    }
    if (line.startsWith('## ')) {
      blocks.push(
        <h3 key={`h2-${i}`} className="text-base font-semibold text-slate-900 dark:text-slate-100 pt-2">
          {renderInline(line.slice(3), `h2-${i}`)}
        </h3>,
      );
      i++;
      continue;
    }
    if (line.startsWith('# ')) {
      blocks.push(
        <h2 key={`h1-${i}`} className="text-lg font-bold text-slate-900 dark:text-slate-100 pt-1">
          {renderInline(line.slice(2), `h1-${i}`)}
        </h2>,
      );
      i++;
      continue;
    }

    // Checklist item
    const checkMatch = /^-\s\[( |x|X)\]\s(.*)$/.exec(line);
    if (checkMatch) {
      const checked = checkMatch[1].toLowerCase() === 'x';
      const lineIdx = i;
      blocks.push(
        <label key={`chk-${i}`} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={checked}
            onChange={() => onToggleChecklistLine?.(lineIdx)}
            disabled={!onToggleChecklistLine}
            className="mt-1 w-4 h-4 accent-[#14532D] shrink-0"
          />
          <span className={checked ? 'line-through text-slate-400 dark:text-slate-500' : ''}>
            {renderInline(checkMatch[2], `chk-${i}`)}
          </span>
        </label>,
      );
      i++;
      continue;
    }

    // Bullet list
    if (/^[-*]\s+/.test(line)) {
      const items: {idx: number; text: string}[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i]) && !/^-\s\[( |x|X)\]\s/.test(lines[i])) {
        items.push({idx: i, text: lines[i].replace(/^[-*]\s+/, '')});
        i++;
      }
      blocks.push(
        <ul key={`ul-${items[0].idx}`} className="list-disc pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
          {items.map((it) => (
            <li key={it.idx}>{renderInline(it.text, `ul-${it.idx}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Numbered list
    if (/^\d+\.\s+/.test(line)) {
      const items: {idx: number; text: string}[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push({idx: i, text: lines[i].replace(/^\d+\.\s+/, '')});
        i++;
      }
      blocks.push(
        <ol key={`ol-${items[0].idx}`} className="list-decimal pl-5 space-y-1 text-sm text-slate-700 dark:text-slate-300">
          {items.map((it) => (
            <li key={it.idx}>{renderInline(it.text, `ol-${it.idx}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Empty line
    if (!line.trim()) {
      blocks.push(<div key={`sp-${i}`} className="h-2" />);
      i++;
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
        {renderInline(line, `p-${i}`)}
      </p>,
    );
    i++;
  }

  return <div className="space-y-1.5">{blocks}</div>;
};
