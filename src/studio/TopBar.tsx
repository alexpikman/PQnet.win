import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  BookOpen,
  Puzzle,
  Redo2,
  Rocket,
  ShieldCheck,
  Sparkles,
  Sun,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import WorkspaceSwitcher from '../layout/WorkspaceSwitcher';
import { useCoreStore } from '../core/store';
import { checkPermission } from '../core/permissions';
import {
  buildPlatformBundle,
  commitPlatformBundle,
  inspectPlatformBundle,
  type ImportPreviewReport,
} from '../core/versioning';

interface Props {
  onOpenExtensions: () => void;
  onOpenDocumentation: () => void;
}

export default function TopBar({ onOpenExtensions, onOpenDocumentation }: Props) {
  const draft = useCoreStore((s) => s.draftSnapshot);
  const published = useCoreStore((s) => s.publishedSnapshot);
  const releases = useCoreStore((s) => s.releases);
  const history = useCoreStore((s) => s.history);
  const redoStack = useCoreStore((s) => s.redoStack);
  const theme = useCoreStore((s) => s.theme);

  const setTheme = useCoreStore((s) => s.setTheme);
  const undo = useCoreStore((s) => s.undo);
  const redo = useCoreStore((s) => s.redo);
  const publishDraft = useCoreStore((s) => s.publishDraft);
  const runCompatibilityCheck = useCoreStore((s) => s.runCompatibilityCheck);
  const applyImportedCore = useCoreStore((s) => s.applyImportedCore);
  const notify = useCoreStore((s) => s.notify);

  const [ioMenuOpen, setIoMenuOpen] = useState(false);
  const [importCandidate, setImportCandidate] = useState<{ raw: string; report: ImportPreviewReport } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    if (!checkPermission('io.export', 'Экспорт JSON-пакета', { auditSuccess: true })) {
      notify('Недостаточно прав для экспорта конфигурации');
      return;
    }
    const bundle = buildPlatformBundle({
      theme,
      draftSnapshot: draft,
      publishedSnapshot: published,
      releases,
    });
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pqnet-bundle-rev${draft.revision}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setIoMenuOpen(false);
    notify('Конфигурация экспортирована в JSON');
  };

  const handleImportClick = () => {
    setIoMenuOpen(false);
    if (!checkPermission('io.import', 'Открытие импорта JSON-пакета')) {
      notify('Импорт запрещён для текущей роли (требуется Администратор)');
      return;
    }
    fileInputRef.current?.click();
  };

  const handleImportFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const report = inspectPlatformBundle(reader.result, draft);
        setImportCandidate({ raw: reader.result, report });
      }
    };
    reader.readAsText(file);
    event.currentTarget.value = '';
  };

  const confirmImport = () => {
    if (!importCandidate) return;
    const res = commitPlatformBundle(importCandidate.raw, applyImportedCore, {
      theme,
      draftSnapshot: draft,
      publishedSnapshot: published,
      releases,
    });
    notify(res.message);
    if (res.ok) setImportCandidate(null);
  };

  return (
    <>
      <header className="topbar">
        <div className="topbar-zone-left">
          <div className="brand-lockup">
            <div className="brand-mark">
              <span />
            </div>
            <span className="brand-wordmark">PQnet Studio</span>
          </div>

          <WorkspaceSwitcher onOpenExtensions={onOpenExtensions} />

          <button className="topbar-ghost-btn" onClick={onOpenDocumentation}>
            <BookOpen size={14} />
            <span>Документация</span>
          </button>

          <div className="io-dropdown-wrap">
            <button className="topbar-ghost-btn" onClick={() => setIoMenuOpen((v) => !v)}>
              <Download size={14} />
              <span>Пакет JSON</span>
            </button>
            {ioMenuOpen && (
              <div className="io-dropdown-menu">
                <button onClick={handleExport}>
                  <Download size={14} /> Экспортировать всё в JSON
                </button>
                <button onClick={handleImportClick}>
                  <Upload size={14} /> Импортировать из JSON
                </button>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={handleImportFile}
            />
          </div>
        </div>

        <div className="topbar-zone-center">
          <button className="topbar-ghost-btn" onClick={onOpenExtensions}>
            <Puzzle size={14} />
            <span>Реестры расширений</span>
          </button>
          <button
            className="topbar-ghost-btn"
            onClick={() => {
              const report = runCompatibilityCheck();
              notify(
                report.valid
                  ? `Схема валидна (${report.warnings.length} предупреждений)`
                  : `Найдено ошибок: ${report.errors.length}`,
              );
            }}
          >
            <ShieldCheck size={14} />
            <span>Проверка схемы</span>
          </button>
          <span className="topbar-rev-label tabular-nums">
            <CheckCircle2 size={13} />
            <span>rev.{String(draft.revision).padStart(3, '0')}</span>
          </span>
        </div>

        <div className="topbar-zone-right">
          <button
            className="theme-toggle-btn"
            onClick={() => setTheme(theme === 'pearl' ? 'glass' : 'pearl')}
            title="Переключить тему 2027"
          >
            {theme === 'pearl' ? <Sparkles size={14} /> : <Sun size={14} />}
            <span>{theme === 'pearl' ? 'Перламутр' : 'Стекло'}</span>
          </button>

          <div className="history-btn-pair">
            <button className="icon-button" disabled={!history.length} onClick={undo} title="Отменить (Undo)">
              <Undo2 size={15} />
            </button>
            <button className="icon-button" disabled={!redoStack.length} onClick={redo} title="Повторить (Redo)">
              <Redo2 size={15} />
            </button>
          </div>

          <button className="publish-button" onClick={() => publishDraft()}>
            <Rocket size={14} />
            <span>Опубликовать</span>
          </button>
        </div>
      </header>

      {importCandidate && (
        <div
          className="panel-builder-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setImportCandidate(null);
          }}
        >
          <section className="import-preview-modal">
            <header className="extension-studio-head">
              <div>
                <span>Транзакционный импорт</span>
                <h2>Предпросмотр JSON-пакета</h2>
                <p>Перед применением выполнена полная проверка Zod-схем, зависимостей и связей ядра.</p>
              </div>
              <button className="studio-close-btn" onClick={() => setImportCandidate(null)}>
                <X size={17} />
              </button>
            </header>

            <div className="import-preview-body">
              <div className="import-summary-grid">
                <div>
                  <b className="tabular-nums">{importCandidate.report.summary.entitiesCount}</b>
                  <span>Сущностей</span>
                </div>
                <div>
                  <b className="tabular-nums">{importCandidate.report.summary.releasesCount}</b>
                  <span>Релизов</span>
                </div>
                <div>
                  <b className="tabular-nums">
                    {importCandidate.report.summary.customEntityTypes +
                      importCandidate.report.summary.customAdapters +
                      importCandidate.report.summary.customActions +
                      importCandidate.report.summary.customComponents +
                      importCandidate.report.summary.customPanels}
                  </b>
                  <span>Расширений</span>
                </div>
                <div>
                  <b className="tabular-nums">{importCandidate.report.summary.workspacesCount}</b>
                  <span>Пространств</span>
                </div>
              </div>

              {importCandidate.report.errors.length > 0 && (
                <div className="panel-builder-error">
                  <b>Ошибки проверки ({importCandidate.report.errors.length}):</b>
                  <ul>
                    {importCandidate.report.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              {importCandidate.report.warnings.length > 0 && (
                <div className="import-warnings-box">
                  <AlertTriangle size={14} />
                  <span>Предупреждения схемы: {importCandidate.report.warnings.length}</span>
                </div>
              )}

              <div className="import-diffs-section">
                <b>Изменения относительно текущего черновика ({importCandidate.report.diffs.length})</b>
                <div className="event-feed">
                  {importCandidate.report.diffs.length === 0 ? (
                    <p className="panel-empty-text">Отличий в структуре сущностей нет.</p>
                  ) : (
                    importCandidate.report.diffs.slice(0, 20).map((diff) => (
                      <div key={diff.entityId} className="diff-row">
                        <span className={`diff-kind kind-${diff.kind}`}>
                          {diff.kind === 'added' ? '+' : diff.kind === 'removed' ? '−' : 'Δ'}
                        </span>
                        <b>{diff.name}</b>
                        <small>{diff.changes.join(' · ')}</small>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <footer className="import-preview-footer">
              <button className="topbar-ghost-btn" onClick={() => setImportCandidate(null)}>
                Отмена
              </button>
              <button
                className="studio-primary-btn"
                disabled={!importCandidate.report.valid}
                onClick={confirmImport}
              >
                <Upload size={14} /> Применить импорт транзакционно
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
