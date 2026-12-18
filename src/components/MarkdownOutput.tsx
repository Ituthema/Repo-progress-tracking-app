import React from "react";

interface MarkdownOutputProps {
  content: string;
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = pattern.exec(text);
  let key = 0;

  while (match !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("`") && token.endsWith("`")) {
      tokens.push(
        <code
          key={key++}
          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[13px] text-slate-800"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      tokens.push(
        <strong key={key++} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    }
    lastIndex = match.index + token.length;
    match = pattern.exec(text);
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }

  return tokens;
}

export function MarkdownOutput({ content }: MarkdownOutputProps) {
  const lines = content.split("\n");
  const elements: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim().startsWith("```")) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      elements.push(
        <div
          key={key++}
          className="my-3 overflow-x-auto rounded-lg border border-slate-200 bg-slate-950 text-slate-100"
        >
          {lang ? (
            <div className="border-b border-slate-800 px-3 py-1.5 font-mono text-[11px] text-slate-400">
              {lang}
            </div>
          ) : null}
          <pre className="p-3.5 font-mono text-[12.5px] leading-relaxed">
            <code>{codeLines.join("\n")}</code>
          </pre>
        </div>
      );
      continue;
    }

    if (line.startsWith("### ")) {
      elements.push(
        <h4
          key={key++}
          className="mt-5 mb-2 text-sm font-semibold text-slate-900"
        >
          {renderInlineFormatting(line.slice(4))}
        </h4>
      );
      i += 1;
      continue;
    }

    if (line.startsWith("## ")) {
      elements.push(
        <h3
          key={key++}
          className="mt-6 mb-2 border-b border-slate-200 pb-1.5 text-base font-semibold text-slate-900"
        >
          {renderInlineFormatting(line.slice(3))}
        </h3>
      );
      i += 1;
      continue;
    }

    if (line.startsWith("# ")) {
      elements.push(
        <h2
          key={key++}
          className="mt-6 mb-3 text-lg font-semibold text-slate-900"
        >
          {renderInlineFormatting(line.slice(2))}
        </h2>
      );
      i += 1;
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i += 1;
      }
      elements.push(
        <ul key={key++} className="my-2.5 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineFormatting(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i += 1;
      }
      elements.push(
        <ol key={key++} className="my-2.5 list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineFormatting(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    if (line.trim() === "---") {
      elements.push(<hr key={key++} className="my-4 border-slate-200" />);
      i += 1;
      continue;
    }

    if (line.trim() === "") {
      i += 1;
      continue;
    }

    elements.push(
      <p key={key++} className="my-2 text-sm leading-relaxed text-slate-700">
        {renderInlineFormatting(line)}
      </p>
    );
    i += 1;
  }

  return <div className="max-w-none">{elements}</div>;
}
