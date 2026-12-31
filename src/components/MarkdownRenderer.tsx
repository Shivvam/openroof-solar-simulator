import React from "react";

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const re = /(!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(([^)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let idx = 0;

  while ((m = re.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const k = `${keyPrefix}-${idx++}`;
    if (m[2] !== undefined && m[3] !== undefined) {
      // eslint-disable-next-line @next/next/no-img-element
      nodes.push(<img key={k} src={m[3]} alt={m[2]} className="md-img" />);
    } else if (m[4] !== undefined && m[5] !== undefined) {
      const href = m[5].trim();
      const safeHref = /^(https?:|\/|mailto:|#)/i.test(href) ? href : "#";
      const external = /^https?:/i.test(safeHref);
      nodes.push(
        <a key={k} href={safeHref} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>
          {renderInline(m[4], k)}
        </a>,
      );
    } else if (m[6] !== undefined) {
      nodes.push(<code key={k} className="md-inline-code">{m[6]}</code>);
    } else if (m[7] !== undefined) {
      nodes.push(<strong key={k}>{renderInline(m[7], k)}</strong>);
    } else if (m[8] !== undefined) {
      nodes.push(<em key={k}>{renderInline(m[8], k)}</em>);
    }
    last = re.lastIndex;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function splitTableRow(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

/** Zero-dependency safe React markdown renderer (no dangerouslySetInnerHTML). */
export function MarkdownRenderer({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    // Fenced code block
    if (line.trim().startsWith("```")) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      blocks.push(<pre key={`pre-${i}`} className="md-pre"><code>{codeLines.join("\n")}</code></pre>);
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      blocks.push(<hr key={`hr-${i}`} className="md-hr" />);
      i++;
      continue;
    }

    // Headings
    const hMatch = line.match(/^(#{1,4})\s+(.*)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const body = renderInline(hMatch[2].trim(), `h-${i}`);
      if (level === 1) blocks.push(<h2 key={`h-${i}`}>{body}</h2>);
      else if (level === 2) blocks.push(<h2 key={`h-${i}`}>{body}</h2>);
      else if (level === 3) blocks.push(<h3 key={`h-${i}`}>{body}</h3>);
      else blocks.push(<h4 key={`h-${i}`}>{body}</h4>);
      i++;
      continue;
    }

    // Blockquote
    if (line.trim().startsWith(">")) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        qLines.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      blocks.push(<blockquote key={`bq-${i}`} className="md-quote">{renderInline(qLines.join(" "), `bq-${i}`)}</blockquote>);
      continue;
    }

    // GFM Table
    if (line.includes("|") && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]+\|?\s*$/.test(lines[i + 1])) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push(
        <div key={`tbl-${i}`} className="table-wrap md-table-wrap">
          <table>
            <thead>
              <tr>{headers.map((h, ci) => <th key={ci}>{renderInline(h, `th-${i}-${ci}`)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>{headers.map((_, ci) => <td key={ci}>{renderInline(r[ci] ?? "", `td-${i}-${ri}-${ci}`)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="md-list">
          {items.map((it, li) => <li key={li}>{renderInline(it, `ul-${i}-${li}`)}</li>)}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="md-list">
          {items.map((it, li) => <li key={li}>{renderInline(it, `ol-${i}-${li}`)}</li>)}
        </ol>,
      );
      continue;
    }

    // Paragraph
    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s|```|>|[-*]\s|\d+\.\s|-{3,}$|\*{3,}$)/.test(lines[i].trim())
    ) {
      if (lines[i].includes("|") && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]+\|?\s*$/.test(lines[i + 1])) break;
      pLines.push(lines[i].trim());
      i++;
    }
    if (pLines.length > 0) {
      blocks.push(<p key={`p-${i}`} className="md-p">{renderInline(pLines.join(" "), `p-${i}`)}</p>);
    } else {
      i++;
    }
  }

  return <div className="md-body">{blocks}</div>;
}
