import { useRef, useState, type ChangeEvent } from 'react';
import {
  CheckCircle2,
  Download,
  Puzzle,
  Redo2,
  Rocket,
  ShieldCheck,
  Sparkles,
  Sun,
  Undo2,
  Upload,
} from 'lucide-react';
import WorkspaceSwitcher from '../layout/WorkspaceSwitcher';
import { useCoreStore } from '../core/store';
import { buildPlatformBundle, parseAndApplyPlatformBundle } from '../core/versioning';

interface Props {
  onOpenExtensions: () => void;
}

export default function TopBar({ onOpenExtensions }: Props) {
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
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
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

  const handleImportFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const res = parseAndApplyPlatformBundle(reader.result, applyImportedCore);
        notify(res.message);
      }
    };
    reader.readAsText(file);
    event.currentTarget.value = '';
    setIoMenuOpen(false);
  };

  return (
    <header className="topbar">
      <div className="topbar-zone-left">
        <div className="brand-lockup">
          <div className="brand-mark">
            <span />
          </div>
          <span className="brand-wordmark">PQnet Studio</span>
        </div>

        <WorkspaceSwitcher onOpenExtensions={onOpenExtensions} />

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
              <button onClick={() => fileInputRef.current?.click()}>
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
          <button
            className="icon-button"
            disabled={!history.length}
            onClick={undo}
            title="Отменить (Undo)"
          >
            <Undo2 size={15} />
          </button>
          <button
            className="icon-button"
            disabled={!redoStack.length}
            onClick={redo}
            title="Повторить (Redo)"
          >
            <Redo2 size={15} />
          </button>
        </div>

        <button className="publish-button" onClick={() => publishDraft()}>
          <Rocket size={14} />
          <span>Опубликовать</span>
        </button>
      </div>
    </header>
  );
}
