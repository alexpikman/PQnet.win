import { useMemo, useState } from 'react';
import { BookOpen, Download, FileText, Search, X } from 'lucide-react';

type DocumentationPageProps = { onClose: () => void };
type DocFile = { path: string; markdown: string; title: string };

const sources = import.meta.glob('../../docs/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

const slugify = (value: string) =>
  value.toLowerCase().trim().replace(/<[^>]*>/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char] ?? char);

function renderInline(source: string, allDocs: DocFile[]) {
  const tokens: string[] = [];
  const hold = (html: string) => {
    const key = `@@PQNET_TOKEN_${tokens.length}@@`;
    tokens.push(html);
    return key;
  };
  let text = source.replace(/`([^`]+)`/g, (_match, code: string) =>
    hold(`<code>${escapeHtml(code)}</code>`),
  );
  text = text.replace(/!?\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g, (match, label: string, rawHref: string, title?: string) => {
    if (match.startsWith('!')) return escapeHtml(label);
    let href = rawHref;
    if (href.toLowerCase().endsWith('.md') || href.includes('.md#')) {
      const fileName = href.split(/[?#]/)[0].split('/').pop() || '';
      const targetIndex = allDocs.findIndex((doc) => doc.path.endsWith(`/${fileName}`));
      if (targetIndex >= 0) href = `#documentation-${targetIndex}`;
    }
    const safe = /^(https?:|mailto:|#)/i.test(href);
    if (!safe) return escapeHtml(label);
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
    const external = /^https?:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
    return hold(`<a href="${escapeHtml(href)}"${titleAttr}${external}>${escapeHtml(label)}</a>`);
  });
  text = escapeHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/~~(.+?)~~/g, '<del>$1</del>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  return text.replace(/@@PQNET_TOKEN_(\d+)@@/g, (_match, index: string) => tokens[Number(index)] || '');
}

function renderMarkdown(markdown: string, documentIndex: number, allDocs: DocFile[]) {
  const lines = markdown.replace(/\r/g, '').split('\n');
  const output: string[] = [];
  const used = new Set<string>();
  const isTableRow = (line: string) => /^\s*\|.*\|\s*$/.test(line);
  const isList = (line: string) => /^\s*(?:[-*+] |\d+\. )/.test(line);
  const isBlockStart = (line: string) =>
    /^\s*(?:#{1,6} |\`\`\`|>|[-*_]{3,}\s*$)/.test(line) || isList(line) || isTableRow(line);
  const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index += 1; continue; }

    const fence = line.match(/^\s*\`\`\`([\w-]*)\s*$/);
    if (fence) {
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !/^\s*\`\`\`\s*$/.test(lines[index])) code.push(lines[index++]);
      if (index < lines.length) index += 1;
      output.push(`<pre><code${fence[1] ? ` class="language-${escapeHtml(fence[1])}"` : ''}>${escapeHtml(code.join('\n'))}</code></pre>`);
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (heading) {
      const depth = heading[1].length;
      const title = heading[2].replace(/\*\*/g, '').replace(/`/g, '');
      const base = slugify(title) || 'section';
      let id = base;
      let suffix = 2;
      while (used.has(id)) id = `${base}-${suffix++}`;
      used.add(id);
      output.push(`<h${depth} id="doc-${documentIndex}-${id}">${renderInline(heading[2], allDocs)}</h${depth}>`);
      index += 1;
      continue;
    }

    if (/^\s*([-*_])\1\1+\s*$/.test(line)) {
      output.push('<hr>');
      index += 1;
      continue;
    }

    if (line.trim().startsWith('>')) {
      const quote: string[] = [];
      while (index < lines.length && lines[index].trim().startsWith('>')) {
        quote.push(lines[index].replace(/^\s*>\s?/, ''));
        index += 1;
      }
      output.push(`<blockquote><p>${renderInline(quote.join(' '), allDocs)}</p></blockquote>`);
      continue;
    }

    if (isTableRow(line) && index + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[index + 1])) {
      const headers = cells(line);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && isTableRow(lines[index])) rows.push(cells(lines[index++]));
      output.push(`<table><thead><tr>${headers.map((cell) => `<th>${renderInline(cell, allDocs)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${headers.map((_header, cellIndex) => `<td>${renderInline(row[cellIndex] || '', allDocs)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }

    if (isList(line)) {
      const ordered = /^\s*\d+\. /.test(line);
      const items: string[] = [];
      while (index < lines.length && isList(lines[index]) && /^\s*\d+\. /.test(lines[index]) === ordered) {
        const item = lines[index].replace(/^\s*(?:[-*+] |\d+\. )/, '');
        const task = item.match(/^\[([ xX])\]\s*(.*)$/);
        items.push(task
          ? `<li><input type="checkbox" disabled${task[1].toLowerCase() === 'x' ? ' checked' : ''}> ${renderInline(task[2], allDocs)}</li>`
          : `<li>${renderInline(item, allDocs)}</li>`);
        index += 1;
      }
      const tag = ordered ? 'ol' : 'ul';
      output.push(`<${tag}>${items.join('')}</${tag}>`);
      continue;
    }

    const paragraph: string[] = [line.trim()];
    index += 1;
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    output.push(`<p>${renderInline(paragraph.join(' '), allDocs)}</p>`);
  }
  return output.join('\n');
}

function makeStandaloneHtml(docs: DocFile[], rendered: string[]) {
  const toc = docs.map((doc, index) =>
    `<li><a href="#documentation-${index}">${escapeHtml(doc.title)}</a></li>`,
  ).join('');
  const sections = docs.map((doc, index) =>
    `<section class="doc-section" id="documentation-${index}"><div class="doc-kicker">PQNET DOCUMENTATION · ${String(index + 1).padStart(2, '0')}</div><h1>${escapeHtml(doc.title)}</h1>${rendered[index]}</section>`,
  ).join('<hr class="doc-divider">');
  return `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PQnet Documentation</title>
<style>
:root{color-scheme:light;--ink:#172033;--muted:#667085;--line:#e6e9f0;--accent:#4858e8;--surface:#fff;--canvas:#f5f6fa}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--canvas);color:var(--ink);font:16px/1.7 Inter,system-ui,-apple-system,sans-serif}
.layout{max-width:1440px;margin:auto;display:grid;grid-template-columns:280px minmax(0,860px);gap:44px;padding:48px 32px}
nav{position:sticky;top:32px;align-self:start;max-height:calc(100vh - 64px);overflow:auto;background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:22px}
nav strong{display:block;font-size:13px;letter-spacing:.12em;text-transform:uppercase;margin-bottom:16px}nav ul{list-style:none;padding:0;margin:0}nav li{margin:8px 0}nav a{color:var(--muted);text-decoration:none;font-size:13px}nav a:hover{color:var(--accent)}
main{min-width:0;background:var(--surface);border:1px solid var(--line);border-radius:20px;padding:48px 58px;box-shadow:0 12px 40px #1720330a}
h1,h2,h3,h4{line-height:1.25;scroll-margin-top:24px}h1{font-size:34px;letter-spacing:-.04em}h2{font-size:25px;margin-top:38px}h3{font-size:19px;margin-top:28px}p,li{color:#38445a}a{color:var(--accent)}code{font: .88em ui-monospace,SFMono-Regular,Consolas,monospace;background:#f0f2f8;padding:2px 5px;border-radius:5px}pre{overflow:auto;padding:18px;background:#111827;color:#e5e7eb;border-radius:12px}pre code{background:none;color:inherit;padding:0}blockquote{margin:20px 0;padding:12px 18px;border-left:3px solid var(--accent);background:#f6f7fc;color:var(--muted)}table{border-collapse:collapse;width:100%;display:block;overflow:auto}th,td{border:1px solid var(--line);padding:9px 12px;text-align:left}th{background:#f6f7fb}hr{border:0;border-top:1px solid var(--line);margin:44px 0}.doc-kicker{font-size:11px;letter-spacing:.16em;color:var(--accent);font-weight:700;margin-bottom:10px}.doc-section>h1{margin-top:0}
@media(max-width:900px){.layout{display:block;padding:16px}nav{position:static;max-height:none;margin-bottom:16px}main{padding:28px 22px}}
@media print{body{background:#fff}.layout{display:block;padding:0;max-width:none}nav{display:none}main{border:0;box-shadow:none;padding:0}.doc-section{break-inside:avoid-page}.doc-divider{break-after:page}}
</style></head><body><div class="layout"><nav><strong>PQnet · Содержание</strong><ul>${toc}</ul></nav><main><div class="doc-kicker">UNIFIED PROJECT DOCUMENTATION</div><h1>PQnet Documentation</h1><p>Автоматически собранная документация проекта. Документы включены целиком на момент экспорта.</p>${sections}</main></div></body></html>`;
}

export default function DocumentationPage({ onClose }: DocumentationPageProps) {
  const [query, setQuery] = useState('');
  const docs = useMemo<DocFile[]>(() => Object.entries(sources)
    .map(([path, markdown]) => {
      const firstHeading = markdown.match(/^#\s+(.+)$/m)?.[1]?.trim();
      const fileName = path.split('/').pop()?.replace(/\.md$/, '') ?? path;
      return { path, markdown, title: firstHeading || fileName };
    })
    .sort((a, b) => a.title.localeCompare(b.title, 'ru')),
  []);
  const renderedDocs = useMemo(() => docs.map((doc, index) => prepareMarkdown(doc.markdown, index, docs)), [docs]);
  const filteredDocs = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('ru');
    if (!normalized) return docs.map((doc, index) => ({ doc, index }));
    return docs.map((doc, index) => ({ doc, index })).filter(({ doc }) =>
      doc.title.toLocaleLowerCase('ru').includes(normalized) ||
      doc.markdown.toLocaleLowerCase('ru').includes(normalized),
    );
  }, [docs, query]);

  const exportHtml = () => {
    const html = makeStandaloneHtml(docs, renderedDocs);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pqnet-documentation-${new Date().toISOString().slice(0, 10)}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="documentation-overlay">
      <header className="documentation-topbar">
        <div className="documentation-brand"><BookOpen size={19} /><div><b>PQnet Documentation</b><small>{docs.length} документов · автоматически из /docs</small></div></div>
        <div className="documentation-actions">
          <button className="topbar-ghost-btn" onClick={exportHtml}><Download size={14} /> Сохранить всё в HTML</button>
          <button className="icon-button" onClick={onClose} aria-label="Закрыть документацию"><X size={16} /></button>
        </div>
      </header>
      <div className="documentation-layout">
        <aside className="documentation-sidebar">
          <label className="documentation-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск по документации..." /></label>
          <div className="documentation-sidebar-caption">ДОКУМЕНТЫ ПРОЕКТА <span>{filteredDocs.length}</span></div>
          <nav className="documentation-file-list">
            {filteredDocs.map(({ doc, index }) => (
              <a key={doc.path} href={`#documentation-${index}`} onClick={(event) => {
                event.preventDefault();
                document.getElementById(`documentation-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}>
                <FileText size={14} /><span>{doc.title}</span>
              </a>
            ))}
            {filteredDocs.length === 0 && <p className="documentation-empty">Ничего не найдено.</p>}
          </nav>
          <div className="documentation-sidebar-foot">Источник: папка <code>docs/</code><br />Состав обновляется при сборке проекта.</div>
        </aside>
        <main className="documentation-content">
          <div className="documentation-hero"><span>PROJECT KNOWLEDGE BASE</span><h1>Документация PQnet</h1><p>Единое пространство архитектуры, спецификаций, решений и дорожной карты.</p><div className="documentation-stats"><b>{docs.length}</b><span>документов собрано</span></div></div>
          {docs.map((doc, index) => (
            <article className="documentation-article" id={`documentation-${index}`} key={doc.path}>
              <div className="documentation-article-meta">DOCUMENT {String(index + 1).padStart(2, '0')} · {doc.path}</div>
              <div className="documentation-markdown" dangerouslySetInnerHTML={{ __html: renderedDocs[index] }} />
            </article>
          ))}
        </main>
      </div>
    </div>
  );
}
