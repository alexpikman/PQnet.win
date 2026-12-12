import { useMemo, useState, type ReactNode } from 'react';
import { Activity, ArrowRight, Bell, Blocks, BookOpen, ChevronDown, ChevronRight, Code2, Eye, FileText, Globe2, Layers3, Link2, Menu, Plus, Rocket, Search, Settings2, ShieldCheck, Sparkles, Undo2, Redo2, Workflow, X } from 'lucide-react';
import { useCoreStore } from './core/store';
import type { Entity, EntityType } from './core/model';
import WorkspaceSwitcher from './layout/WorkspaceSwitcher';
import UniversalPanelRenderer from './layout/UniversalPanelRenderer';
import type { PanelInstance } from './layout/panelTypes';
import { getPanelDefinition } from './layout/panelRegistry';
import { useWorkspaceStore } from './layout/workspaceStore';

const labels: Record<EntityType, string> = { site: 'Сайт', menu: 'Меню', section: 'Раздел', page: 'Страница', block: 'Блок', button: 'Кнопка', link: 'Ссылка' };
const icons: Record<EntityType, typeof Globe2> = { site: Globe2, menu: Menu, section: Layers3, page: FileText, block: Blocks, button: Blocks, link: Link2 };

export default function App() {
  const { snapshot, selectedId, select, renameSelected, addPage } = useCoreStore();
  const updatePanelSettings = useWorkspaceStore((state) => state.updatePanelSettings);
  const [mode, setMode] = useState<'edit' | 'preview' | 'structure'>('edit');
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState('');
  const selected = snapshot.entities[selectedId];
  const matches = useMemo(() => Object.values(snapshot.entities).filter((item) => item.name.toLowerCase().includes(query.toLowerCase())), [snapshot, query]);
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2200); };
  const tree = (entity: Entity, depth = 0): ReactNode => {
    const Icon = icons[entity.type];
    return <div key={entity.id}><button className={`tree-row ${selectedId === entity.id ? 'selected' : ''}`} style={{ paddingLeft: 12 + depth * 15 }} onClick={() => select(entity.id)}><span className="tree-chevron">{entity.childIds.length ? <ChevronDown size={13}/> : null}</span><Icon size={15}/><span className="tree-name">{entity.name}</span>{entity.type === 'page' && <i className="tree-dot"/>}</button>{entity.childIds.map((id) => snapshot.entities[id] && tree(snapshot.entities[id], depth + 1))}</div>;
  };
  const renderPanel = (panel: PanelInstance): ReactNode => {
    if (panel.type === 'structure') return <>
      <div className="site-card"><div className="site-card-icon"><Globe2 size={18}/></div><div><b>pqnet.win</b><small>Основной домен · Черновик</small></div></div>
      <div className="tree-toolbar"><span>СОДЕРЖИМОЕ</span><button onClick={addPage}><Plus size={16}/></button></div>
      <div className="tree-search"><Search size={14}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Найти элемент..."/></div>
      <div className="tree-list">{query ? matches.map((entity) => { const Icon = icons[entity.type]; return <button key={entity.id} className={`tree-row ${selectedId === entity.id ? 'selected' : ''}`} onClick={() => select(entity.id)}><Icon size={15}/><span className="tree-name">{entity.name}</span></button>; }) : snapshot.rootIds.map((id) => snapshot.entities[id] && tree(snapshot.entities[id]))}</div>
      <div className="left-bottom"><div className="library-link"><BookOpen size={16}/>Библиотека компонентов<span className="count-pill">12</span></div><div className="library-link"><Workflow size={16}/>Схема ядра<span className="mini-status">LIVE</span></div></div>
    </>;
    if (panel.type === 'inspector') return <>
      {selected ? <><div className="inspector-entity"><div className="entity-icon"><FileText size={19}/></div><div><b>{selected.name}</b><small>{labels[selected.type]} · {selected.id}</small></div></div>
      <div className="inspector-section"><div className="section-title">ОСНОВНЫЕ ПАРАМЕТРЫ</div><label>Название</label><input className="property-input" value={selected.name} onChange={(event) => renameSelected(event.target.value)}/><label>Тип сущности</label><div className="readonly-field">{labels[selected.type]} <small>LOCKED</small></div><label>Родительский элемент</label><div className="readonly-field">{selected.parentId ? snapshot.entities[selected.parentId]?.name : 'Корневой элемент'}</div></div>
      <div className="inspector-section"><div className="section-title">СОСТОЯНИЕ</div><div className="property-row"><span>Публикация</span><b className="draft-badge">Черновик</b></div><div className="property-row"><span>Версия сущности</span><b>v{selected.version}.0</b></div><div className="property-row"><span>Дочерние элементы</span><b>{selected.childIds.length}</b></div></div>
      <div className="inspector-section"><div className="section-title">ИДЕНТИФИКАЦИЯ</div><div className="code-field">{selected.id}</div>{typeof selected.properties.path === 'string' && <><label>URL страницы</label><div className="readonly-field">{selected.properties.path}</div></>}</div></> : <p className="empty-inspector">Выберите элемент в структуре</p>}
      <div className="inspector-bottom"><button onClick={() => notify('Расширенные настройки появятся на следующем этапе')}><Settings2 size={15}/> Дополнительные настройки</button></div>
    </>;
    const customDefinition = (() => { try { return getPanelDefinition(panel.type); } catch { return null; } })();
    if (customDefinition?.custom) {
      const entities = Object.values(snapshot.entities);
      const records: Array<{ id: string; name: string; detail: string }> =
        customDefinition.dataSource === 'core.pages'
          ? entities.filter((item) => item.type === 'page').map((item) => ({ id: item.id, name: item.name, detail: 'Страница' }))
          : customDefinition.dataSource === 'workspace.panels'
            ? (useWorkspaceStore.getState().workspaces.find((item) => item.id === useWorkspaceStore.getState().activeWorkspaceId)?.panels ?? []).map((item) => ({ id: item.id, name: item.title ?? getPanelDefinition(item.type).title, detail: item.dock.toUpperCase() }))
            : customDefinition.dataSource === 'system.status'
              ? [{ id: 'core', name: 'PQnet Core', detail: 'ONLINE' }, { id: 'workspace', name: 'Workspace Engine', detail: 'ONLINE' }, { id: 'renderer', name: 'Universal Renderer', detail: 'ONLINE' }]
              : entities.map((item) => ({ id: item.id, name: item.name, detail: labels[item.type] }));
      const limitValue = panel.settings.limit ?? customDefinition.parameters?.find((item) => item.key === 'limit')?.defaultValue ?? 10;
      const visibleRecords = records.slice(0, Math.max(1, Number(limitValue) || 10));
      const runAction = (handler: string, record?: { id: string }) => {
        if (handler === 'select-entity' && record && snapshot.entities[record.id]) select(record.id);
        else if (handler === 'create-page') addPage();
        else if (handler === 'refresh') notify('Данные панели обновлены');
      };
      return <div className="custom-panel-content">
        {customDefinition.parameters?.length ? <div className="custom-panel-settings">{customDefinition.parameters.map((parameter) => <label key={parameter.key}>{parameter.label}
          {parameter.type === 'boolean' ? <input type="checkbox" checked={Boolean(panel.settings[parameter.key] ?? parameter.defaultValue ?? false)} onChange={(event) => updatePanelSettings(panel.id, { [parameter.key]: event.target.checked })}/> :
          parameter.type === 'select' ? <select value={String(panel.settings[parameter.key] ?? parameter.defaultValue ?? parameter.options?.[0] ?? '')} onChange={(event) => updatePanelSettings(panel.id, { [parameter.key]: event.target.value })}>{(parameter.options ?? []).map(option => <option key={option} value={option}>{option}</option>)}</select> :
          <input type={parameter.type === 'number' ? 'number' : 'text'} value={String(panel.settings[parameter.key] ?? parameter.defaultValue ?? '')} onChange={(event) => updatePanelSettings(panel.id, { [parameter.key]: parameter.type === 'number' ? Number(event.target.value) : event.target.value })}/>}
        </label>)}</div> : null}
        {customDefinition.display === 'count' ? <div className="custom-panel-count"><b>{records.length}</b><span>записей в источнике</span></div> :
          <div className={customDefinition.display === 'cards' ? 'custom-panel-records cards' : 'custom-panel-records'}>{visibleRecords.map(record => <div className="custom-panel-record" key={record.id}><div><b>{record.name}</b><small>{record.detail}</small></div>{customDefinition.actions?.some(action => action.handler === 'select-entity') && snapshot.entities[record.id] ? <button onClick={() => runAction('select-entity', record)}>Открыть</button> : null}</div>)}
          {!visibleRecords.length && <p className="custom-panel-empty">Источник пока не содержит записей.</p>}</div>}
        {customDefinition.actions?.length ? <div className="custom-panel-actions">{customDefinition.actions.map(action => <button key={action.id} onClick={() => runAction(action.handler)}>{action.label}</button>)}</div> : null}
      </div>;
    }
    const definition = panel.type;
    const descriptions: Record<string, string> = { pages: 'Быстрый доступ к страницам проекта', assets: 'Здесь будет медиатека изображений и файлов', components: 'Каталог доступных компонентов интерфейса', activity: 'История действий и события системы', console: 'Системные сообщения и диагностика' };
    const Icon = panel.type === 'assets' ? BookOpen : panel.type === 'console' ? Code2 : panel.type === 'activity' ? Activity : Blocks;
    return <div className="panel-placeholder"><Icon size={22}/><b>{panel.title ?? definition}</b><p>{descriptions[definition] ?? 'Панель зарегистрирована в Panel Registry. Контент подключается отдельным renderer-модулем.'}</p><small>TYPE · {definition.toUpperCase()}</small></div>;
  };
  return <div className="app-shell">
    <header className="topbar"><div className="brand-area"><div className="brand-mark"><span/></div><div className="brand-name">PQ<span>net</span><small>STUDIO</small></div><div className="top-divider"/><div className="project-switch"><span className="project-icon"><Globe2 size={15}/></span><span><b>PQnet Portal</b><small>Проект</small></span><ChevronDown size={14}/></div><WorkspaceSwitcher/></div>
      <div className="save-state"><i className="pulse-dot"/> Все изменения сохранены <span className="revision">REV. {String(snapshot.revision).padStart(3, '0')}</span></div>
      <div className="top-actions"><button className="icon-button"><Undo2 size={17}/></button><button className="icon-button"><Redo2 size={17}/></button><span className="top-divider"/><button className="icon-button"><Bell size={17}/></button><span className="avatar">AP</span><button className="publish-button" onClick={() => notify('Публикация будет подключена на следующем этапе')}><Rocket size={15}/> Опубликовать <ChevronDown size={13}/></button></div>
    </header>
    <UniversalPanelRenderer center={<>      <main className="canvas-area"><div className="canvas-toolbar"><div className="breadcrumbs"><span>Сайт</span><ChevronRight size={13}/><span>Страницы</span><ChevronRight size={13}/><b>{selected?.name ?? 'Главная'}</b></div><div className="canvas-tools"><div className="mode-switch"><button className={mode === 'edit' ? 'active' : ''} onClick={() => setMode('edit')}><Code2 size={14}/> Редактор</button><button className={mode === 'preview' ? 'active' : ''} onClick={() => setMode('preview')}><Eye size={14}/> Просмотр</button><button className={mode === 'structure' ? 'active' : ''} onClick={() => setMode('structure')}><Layers3 size={14}/> Слои</button></div></div></div>
        <div className="canvas-scroll"><div className="canvas-meta"><span className="canvas-label"><i className="live-dot"/> {mode === 'preview' ? 'LIVE PREVIEW' : mode === 'structure' ? 'STRUCTURE VIEW' : 'PAGE CANVAS'}</span><span className="viewport-controls">Desktop <small>1440 × 900</small></span></div>
          {mode === 'structure' ? <div className="structure-view"><div className="structure-node root-node"><Globe2 size={18}/><b>PQnet</b><small>ROOT ENTITY</small></div><div className="structure-branches">{snapshot.rootIds.map((id) => <div className="structure-branch" key={id}><i className="branch-line"/>{snapshot.entities[id]?.childIds.map((child) => <div className="structure-node" key={child}><Layers3 size={16}/><b>{snapshot.entities[child]?.name}</b><small>{labels[snapshot.entities[child]?.type ?? 'section'].toUpperCase()}</small></div>)}</div>)}</div></div> :
          <div className={`site-preview ${mode === 'preview' ? 'preview-mode' : ''}`}><nav className="preview-nav"><div className="preview-logo"><span>P</span>PQnet</div><div className="preview-links"><span>Возможности</span><span>Платформа</span><span>Решения</span><span>О проекте</span></div><button className="preview-nav-button">Личный кабинет <ArrowRight size={13}/></button></nav>
            <section className="hero-section"><div className="hero-copy"><div className="hero-kicker"><Sparkles size={13}/> ЕДИНАЯ ЦИФРОВАЯ СРЕДА</div><h1>Всё начинается<br/>с <span>одного ядра.</span></h1><p>PQnet объединяет инструменты, сервисы и цифровые продукты в единую гибкую экосистему.</p><div className="hero-buttons"><button className="hero-primary">Исследовать платформу <ArrowRight size={15}/></button><button className="hero-secondary">Узнать больше</button></div><small className="hero-footnote">Архитектура без границ. Возможности без шаблонов.</small></div>
              <div className="hero-visual"><div className="orbit orbit-a"/><div className="orbit orbit-b"/><div className="core-card"><div className="core-symbol"><i/><i/><i/></div><b>ONE CORE</b><small>UNIFIED SYSTEM</small></div><div className="float-card float-top"><Blocks size={16}/>Модульность</div><div className="float-card float-right"><ShieldCheck size={16}/>Контроль</div><div className="float-card float-bottom"><Workflow size={16}/>Связность</div></div></section>
            <section className="preview-features"><div><span>01 / CORE</span><h3>Единая основа.</h3><p>Общее ядро для управления всей цифровой инфраструктурой.</p></div><div><span>02 / FLEX</span><h3>Свободная структура.</h3><p>Создавайте и перестраивайте пространство под свои задачи.</p></div><div><span>03 / CONTROL</span><h3>Всё под контролем.</h3><p>Изменения, версии и публикации в одном рабочем контуре.</p></div></section><footer className="preview-footer">PQnet · DIGITAL ECOSYSTEM <span>BUILT AROUND ONE CORE</span></footer>
          </div>}
        </div><footer className="statusbar"><span><i/> Core online　/　{Object.keys(snapshot.entities).length} сущностей　/　{snapshot.revision} изменений</span><span>Схема валидна　·　RU　·　UTF-8</span></footer>
      </main></>} renderPanel={renderPanel}/>
    {toast && <div className="toast"><Activity size={15}/>{toast}<button onClick={() => setToast('')}><X size={14}/></button></div>}
  </div>;
}
