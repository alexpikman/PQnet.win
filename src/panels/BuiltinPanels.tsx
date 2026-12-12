import { useMemo, useState, type ChangeEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  History,
  ImagePlus,
  Layers,
  Plus,
  RefreshCw,
  Rocket,
  RotateCcw,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useCoreStore } from '../core/store';
import { useEventStore, type EventSeverity } from '../core/events';
import { ROLE_LABELS, usePermissionStore, type PlatformRole } from '../core/permissions';
import { useExtensionRegistries } from '../core/extensions';
import { getPanelDefinition } from '../layout/panelRegistry';
import type { PanelInstance } from '../layout/panelTypes';
import { useWorkspaceStore } from '../layout/workspaceStore';
import { executePlatformAction, resolveDataAdapter } from '../core/runtimeEngines';
import { computeSnapshotDiff } from '../core/versioning';
import type { PublishPolicy } from '../core/schemaEngine';

export function PagesPanel() {
  const snapshot = useCoreStore((s) => s.draftSnapshot);
  const activePageId = useCoreStore((s) => s.activePageId);
  const select = useCoreStore((s) => s.select);
  const addPage = useCoreStore((s) => s.addPage);

  const pages = useMemo(
    () => Object.values(snapshot.entities).filter((item) => item.type === 'page'),
    [snapshot.entities],
  );

  return (
    <div className="panel-module">
      <div className="panel-module-head">
        <span>Страницы ({pages.length})</span>
        <button className="panel-mini-btn" onClick={addPage}>
          <Plus size={13} /> Создать
        </button>
      </div>
      <div className="panel-module-list">
        {pages.map((page) => (
          <button
            key={page.id}
            className={`panel-module-row ${activePageId === page.id ? 'active' : ''}`}
            onClick={() => select(page.id)}
          >
            <FileText size={14} />
            <div className="panel-module-copy">
              <b>{page.name}</b>
              <small>
                {String(page.properties.path ?? '/')} · {page.childIds.length} блок.
              </small>
            </div>
            <span className="panel-row-meta">
              {page.status === 'published' ? 'Опубл.' : page.status === 'archived' ? 'Архив' : 'Черн.'}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function ComponentsPanel() {
  const components = useExtensionRegistries((s) => s.components);
  const insertComponent = useCoreStore((s) => s.insertComponent);
  const [filter, setFilter] = useState('');

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const enabledOnly = components.filter((c) => c.enabled !== false);
    if (!q) return enabledOnly;
    return enabledOnly.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q),
    );
  }, [components, filter]);

  return (
    <div className="panel-module">
      <div className="panel-module-head">
        <span>Каталог компонентов ({filtered.length})</span>
      </div>
      <input
        className="panel-module-search"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Фильтр компонентов..."
      />
      <div className="panel-module-list">
        {filtered.map((comp) => (
          <div key={comp.id} className="panel-component-card">
            <div className="panel-component-info">
              <b>{comp.title}</b>
              <small>
                {comp.category} · {comp.entityType}
              </small>
              <p>{comp.description}</p>
            </div>
            <button className="panel-mini-btn" onClick={() => insertComponent(comp.componentKey)}>
              <Plus size={12} /> Вставить
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AssetsPanel() {
  const assets = useCoreStore((s) => s.assets);
  const selectedId = useCoreStore((s) => s.selectedId);
  const snapshot = useCoreStore((s) => s.draftSnapshot);
  const addAsset = useCoreStore((s) => s.addAsset);
  const removeAsset = useCoreStore((s) => s.removeAsset);
  const updateProperties = useCoreStore((s) => s.updateProperties);
  const notify = useCoreStore((s) => s.notify);

  const selected = snapshot.entities[selectedId];

  const handleUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        addAsset({
          name: file.name,
          kind: 'image',
          category: 'Загруженные',
          url: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
    event.currentTarget.value = '';
  };

  return (
    <div className="panel-module">
      <div className="panel-module-head">
        <span>Медиатека ({assets.length})</span>
        <label className="panel-mini-btn upload-label">
          <ImagePlus size={13} /> Загрузить
          <input type="file" accept="image/*" hidden onChange={handleUpload} />
        </label>
      </div>
      <div className="assets-grid">
        {assets.map((asset) => (
          <div key={asset.id} className="asset-card">
            <div
              className="asset-preview"
              style={
                asset.kind === 'image'
                  ? { backgroundImage: `url(${asset.url})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                  : { background: asset.url }
              }
            />
            <div className="asset-card-body">
              <b>{asset.name}</b>
              <small>{asset.category}</small>
              <div className="asset-card-actions">
                <button
                  onClick={() => {
                    if (!selected || selected.type !== 'block') {
                      notify('Выберите блок на странице для привязки медиа');
                      return;
                    }
                    updateProperties(selected.id, { imageUrl: asset.url });
                    notify(`Медиа привязано к «${selected.name}»`);
                  }}
                >
                  Применить
                </button>
                {asset.kind === 'image' && (
                  <button title="Удалить" onClick={() => removeAsset(asset.id)}>
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ActivityPanel() {
  const events = useEventStore((s) => s.events);
  const clear = useEventStore((s) => s.clear);
  const exportLog = useEventStore((s) => s.exportLog);
  const select = useCoreStore((s) => s.select);
  const [severity, setSeverity] = useState<'all' | EventSeverity>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((item) => {
      if (severity !== 'all' && item.severity !== severity) return false;
      if (!q) return true;
      return (
        item.message.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.actorId.toLowerCase().includes(q)
      );
    });
  }, [events, severity, query]);

  const handleExportLog = () => {
    const blob = new Blob([exportLog()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pqnet-audit-log-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="panel-module compact-dock-panel">
      <div className="panel-module-head">
        <div className="dock-filter-row">
          {(['all', 'info', 'success', 'warning', 'error'] as const).map((item) => (
            <button
              key={item}
              className={`dock-filter-tab ${severity === item ? 'active' : ''}`}
              onClick={() => setSeverity(item)}
            >
              {item === 'all'
                ? 'Все'
                : item === 'info'
                  ? 'Инфо'
                  : item === 'success'
                    ? 'Успех'
                    : item === 'warning'
                      ? 'Внимание'
                      : 'Ошибки'}
            </button>
          ))}
        </div>
        <div className="dock-filter-row">
          <input
            className="dock-mini-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по журналу..."
          />
          <button className="panel-mini-btn" onClick={handleExportLog} title="Экспорт журнала в JSON">
            <Download size={12} /> Журнал
          </button>
          <button className="panel-mini-btn" onClick={clear}>
            Очистить
          </button>
        </div>
      </div>
      <div className="event-feed">
        {filtered.length === 0 ? (
          <p className="panel-empty-text">Событий в выбранном фильтре пока нет.</p>
        ) : (
          filtered.map((evt) => (
            <button
              key={evt.id}
              type="button"
              className={`event-row severity-${evt.severity} ${evt.entityId ? 'clickable' : ''}`}
              onClick={() => evt.entityId && select(evt.entityId)}
            >
              <span className="event-time tabular-nums">
                {new Date(evt.timestamp).toLocaleTimeString('ru-RU')}
              </span>
              <span className="event-subsystem">{evt.category}</span>
              <span className="event-subsystem">{evt.actorRole}</span>
              <span className="event-msg">{evt.message}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

export function ConsolePanel() {
  const lastReport = useCoreStore((s) => s.lastReport);
  const publishPolicy = useCoreStore((s) => s.publishPolicy);
  const setPublishPolicy = useCoreStore((s) => s.setPublishPolicy);
  const runCompatibilityCheck = useCoreStore((s) => s.runCompatibilityCheck);
  const select = useCoreStore((s) => s.select);
  const role = usePermissionStore((s) => s.role);
  const actor = usePermissionStore((s) => s.actor);
  const setRole = usePermissionStore((s) => s.setRole);
  const setActor = usePermissionStore((s) => s.setActor);

  return (
    <div className="panel-module compact-dock-panel">
      <div className="panel-module-head">
        <div className="console-controls">
          <button className="panel-mini-btn primary" onClick={runCompatibilityCheck}>
            <ShieldCheck size={13} /> Проверить совместимость
          </button>
          <label className="console-role-picker">
            <span>Политика:</span>
            <select
              value={publishPolicy}
              onChange={(e) => setPublishPolicy(e.target.value as PublishPolicy)}
            >
              <option value="strict">Строгая (без предупреждений)</option>
              <option value="allow-warnings">Допускать предупреждения</option>
            </select>
          </label>
          <label className="console-role-picker">
            <span>Оператор:</span>
            <input
              className="dock-mini-search"
              value={actor.actorName}
              onChange={(e) => setActor({ actorId: actor.actorId, actorName: e.target.value })}
              title="Идентификатор пользователя (клиентский контур до подключения сервера)"
            />
          </label>
          <label className="console-role-picker">
            <span>Роль (UI-контур):</span>
            <select value={role} onChange={(e) => setRole(e.target.value as PlatformRole)}>
              {(Object.keys(ROLE_LABELS) as PlatformRole[]).map((key) => (
                <option key={key} value={key}>
                  {ROLE_LABELS[key]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {lastReport && (
          <span className="panel-row-meta">
            Ошибок: {lastReport.errors.length} · Предупреждений: {lastReport.warnings.length}
          </span>
        )}
      </div>

      <div className="event-feed">
        {!lastReport ? (
          <p className="panel-empty-text">
            Нажмите «Проверить совместимость» для аудита обязательных полей, маршрутов, иерархии и зависимостей.
          </p>
        ) : lastReport.errors.length === 0 && lastReport.warnings.length === 0 ? (
          <div className="console-ok-banner">
            <CheckCircle2 size={15} />
            <span>Схема модели полностью валидна. Обязательные поля, маршруты и связи проверены.</span>
          </div>
        ) : (
          [...lastReport.errors, ...lastReport.warnings].map((issue) => (
            <button
              key={issue.id}
              className={`event-row severity-${issue.severity} clickable`}
              onClick={() => issue.entityId && select(issue.entityId)}
            >
              {issue.severity === 'error' ? <XCircle size={13} /> : <AlertTriangle size={13} />}
              <span className="event-subsystem">{issue.code}</span>
              <span className="event-msg">{issue.message}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

export function VersionsPanel() {
  const draft = useCoreStore((s) => s.draftSnapshot);
  const published = useCoreStore((s) => s.publishedSnapshot);
  const releases = useCoreStore((s) => s.releases);
  const publishDraft = useCoreStore((s) => s.publishDraft);
  const rollbackToRelease = useCoreStore((s) => s.rollbackToRelease);
  const select = useCoreStore((s) => s.select);
  const [releaseLabel, setReleaseLabel] = useState('');

  const diffs = useMemo(() => computeSnapshotDiff(published, draft), [published, draft]);

  return (
    <div className="panel-module compact-dock-panel versions-grid-layout">
      <div className="versions-col">
        <div className="panel-module-head">
          <span>Отличия черновика от публикации ({diffs.length})</span>
          <div className="versions-publish-inline">
            <input
              value={releaseLabel}
              onChange={(e) => setReleaseLabel(e.target.value)}
              placeholder="Метка релиза..."
            />
            <button
              className="panel-mini-btn primary"
              onClick={() => {
                const res = publishDraft(releaseLabel);
                if (res.ok) setReleaseLabel('');
              }}
            >
              <Rocket size={12} /> Опубликовать
            </button>
          </div>
        </div>
        <div className="event-feed">
          {diffs.length === 0 ? (
            <p className="panel-empty-text">Черновик полностью синхронизирован с опубликованной версией.</p>
          ) : (
            diffs.map((entry) => (
              <button
                key={entry.entityId}
                className="diff-row"
                onClick={() => select(entry.entityId)}
              >
                <span className={`diff-kind kind-${entry.kind}`}>
                  {entry.kind === 'added' ? '+' : entry.kind === 'removed' ? '−' : 'Δ'}
                </span>
                <b>{entry.name}</b>
                <small>{entry.changes.join(' · ')}</small>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="versions-col">
        <div className="panel-module-head">
          <span>
            <History size={13} /> История релизов ({releases.length})
          </span>
        </div>
        <div className="event-feed">
          {releases.map((rel) => (
            <div key={rel.id} className="release-row">
              <div>
                <b>{rel.label}</b>
                <small>
                  rev.{rel.revision} · {new Date(rel.publishedAt).toLocaleString('ru-RU')}
                </small>
              </div>
              <button className="panel-mini-btn" onClick={() => rollbackToRelease(rel.id)}>
                <RotateCcw size={12} /> Откатить
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CustomDeclarativePanel({ panel }: { panel: PanelInstance }) {
  const updatePanelSettings = useWorkspaceStore((s) => s.updatePanelSettings);
  const notify = useCoreStore((s) => s.notify);
  const [, setTick] = useState(0);

  const definition = (() => {
    try {
      return getPanelDefinition(panel.type);
    } catch {
      return null;
    }
  })();

  if (!definition) {
    return (
      <div className="panel-placeholder">
        <Layers size={20} />
        <b>{panel.title ?? panel.type}</b>
        <p>Определение панели не найдено в текущем реестре.</p>
      </div>
    );
  }

  const { records, error } = resolveDataAdapter(definition.dataSource ?? 'core.entities', panel.settings);

  return (
    <div className="custom-panel-content">
      {definition.parameters?.length ? (
        <div className="custom-panel-settings">
          {definition.parameters.map((parameter) => (
            <label key={parameter.key}>
              {parameter.label}
              {parameter.type === 'boolean' ? (
                <input
                  type="checkbox"
                  checked={Boolean(panel.settings[parameter.key] ?? parameter.defaultValue ?? false)}
                  onChange={(event) => updatePanelSettings(panel.id, { [parameter.key]: event.target.checked })}
                />
              ) : parameter.type === 'select' ? (
                <select
                  value={String(panel.settings[parameter.key] ?? parameter.defaultValue ?? parameter.options?.[0] ?? '')}
                  onChange={(event) => updatePanelSettings(panel.id, { [parameter.key]: event.target.value })}
                >
                  {(parameter.options ?? []).map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={parameter.type === 'number' ? 'number' : 'text'}
                  value={String(panel.settings[parameter.key] ?? parameter.defaultValue ?? '')}
                  onChange={(event) =>
                    updatePanelSettings(panel.id, {
                      [parameter.key]: parameter.type === 'number' ? Number(event.target.value) : event.target.value,
                    })
                  }
                />
              )}
            </label>
          ))}
        </div>
      ) : null}

      {error ? (
        <p className="custom-panel-empty">{error}</p>
      ) : definition.display === 'count' ? (
        <div className="custom-panel-count">
          <b className="tabular-nums">{records.length}</b>
          <span>записей в источнике · {definition.dataSource}</span>
        </div>
      ) : (
        <div className={definition.display === 'cards' ? 'custom-panel-records cards' : 'custom-panel-records'}>
          {records.map((record) => (
            <div className="custom-panel-record" key={record.id}>
              <div>
                <b>{record.name}</b>
                <small>{record.detail}</small>
              </div>
              {record.entityId &&
                definition.actions?.some((action) => action.handler === 'select-entity') && (
                  <button
                    onClick={() =>
                      executePlatformAction('select-entity', { entityId: record.entityId, onNotify: notify })
                    }
                  >
                    Открыть
                  </button>
                )}
            </div>
          ))}
          {!records.length && <p className="custom-panel-empty">Источник пока не содержит записей.</p>}
        </div>
      )}

      {definition.actions?.length ? (
        <div className="custom-panel-actions">
          {definition.actions.map((action) => (
            <button
              key={action.id}
              onClick={() => {
                executePlatformAction(action.handler, { onNotify: notify });
                setTick((t) => t + 1);
              }}
            >
              {action.handler === 'refresh' && <RefreshCw size={11} />}
              {action.handler === 'create-page' && <Activity size={11} />}
              <span>{action.label}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
