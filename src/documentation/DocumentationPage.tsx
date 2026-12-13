import { useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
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

function prepareMarkdown(markdown: string, documentIndex: number, allDocs: DocFile[]) {
  const rendered = marked.parse(markdown, { gfm: true, breaks: false }) as string;
  const parsed = new DOMParser().parseFromString(rendered, 'text/html');
  const used = new Set<string>();
  parsed.body.querySelectorAll('h1,h2,h3,h4').forEach((heading) => {
    const base = slugify(heading.textContent || 'section') || 'section';
    let id = base;
    let suffix = 2;
    while (used.has(id)) id = `${base}-${suffix++}`;
    used.add(id);
    heading.id = `doc-${documentIndex}-${id}`;
  });
  parsed.body.querySelectorAll('a[href]').forEach((anchor) => {
    const href = anchor.getAttribute('href') || '';
    const fileName = href.split(/[?#]/)[0].split('/').pop() || '';
    if (fileName.toLowerCase().endsWith('.md')) {
      const targetIndex = allDocs.findIndex((doc) => doc.path.endsWith(`/${fileName}`));
      if (targetIndex >= 0) anchor.setAttribute('href', `#documentation-${targetIndex}`);
    }
  });
  return DOMPurify.sanitize(parsed.body.innerHTML, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['target', 'rel'],
  });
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
