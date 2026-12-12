import { useMemo, useState, type ReactNode, type PointerEvent, type DragEvent } from 'react';
import { Activity, ArrowRight, Bell, Blocks, BookOpen, ChevronDown, ChevronRight, Code2, Eye, FileText, Globe2, Layers3, Link2, Menu, PanelLeftClose, PanelRightClose, Plus, Rocket, Search, Settings2, ShieldCheck, Sparkles, Undo2, Redo2, Workflow, X } from 'lucide-react';
import { useCoreStore } from './core/store';
import type { Entity, EntityType } from './core/model';
import { useLayoutStore, type PanelId } from './layout/layoutStore';
import WorkspaceSwitcher from './layout/WorkspaceSwitcher';

const labels: Record<EntityType, string> = { site: 'Сайт', menu: 'Меню', section: 'Раздел', page: 'Страница', block: 'Блок', button: 'Кнопка', link: 'Ссылка' };
const icons: Record<EntityType, typeof Globe2> = { site: Globe2, menu: Menu, section: Layers3, page: FileText, block: Blocks, button: Blocks, link: Link2 };

export default function App() {
  const { snapshot, selectedId, select, renameSelected, addPage } = useCoreStore();
  const { structureAtLeft, structureWidth, inspectorWidth, structureCollapsed, inspectorCollapsed, setPanelWidth, togglePanel, movePanel } = useLayoutStore();
  const [dragSize, setDragSize] = useState<{ panel: PanelId; startX: number; startWidth: number } | null>(null);
  const structureOnLeft = structureAtLeft;
  const structureSideWidth = structureCollapsed ? 42 : structureWidth;
  const inspectorSideWidth = inspectorCollapsed ? 42 : inspectorWidth;
  const [mode, setMode] = useState<'edit' | 'preview' | 'structure'>('edit');
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState('');
  const selected = snapshot.entities[selectedId];
  const matches = useMemo(() => Object.values(snapshot.entities).filter((item) => item.name.toLowerCase().includes(query.toLowerCase())), [snapshot, query]);
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2200); };
  const beginResize = (panel: PanelId, event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const width = panel === 'structure' ? structureWidth : inspectorWidth;
    setDragSize({ panel, startX: event.clientX, startWidth: width });
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const resizeMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragSize) return;
    const panelOnLeft = dragSize.panel === 'structure' ? structureAtLeft : !structureAtLeft;
    const delta = (event.clientX - dragSize.startX) * (panelOnLeft ? 1 : -1);
    setPanelWidth(dragSize.panel, dragSize.startWidth + delta);
  };
  const endResize = () => setDragSize(null);
  const startPanelDrag = (panel: PanelId, event: DragEvent<HTMLDivElement>) => {
    event.dataTransfer.setData('text/pqnet-panel', panel);
    event.dataTransfer.effectAllowed = 'move';
  };
  const dropPanel = (side: 'left' | 'right', event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    const panel = event.dataTransfer.getData('text/pqnet-panel') as PanelId;
    if (panel === 'structure' || panel === 'inspector') movePanel(panel, side);
  };
  const tree = (entity: Entity, depth = 0): ReactNode => {
    const Icon = icons[entity.type];
    return <div key={entity.id}><button className={`tree-row ${selectedId === entity.id ? 'selected' : ''}`} style={{ paddingLeft: 12 + depth * 15 }} onClick={() => select(entity.id)}><span className="tree-chevron">{entity.childIds.length ? <ChevronDown size={13}/> : null}</span><Icon size={15}/><span className="tree-name">{entity.name}</span>{entity.type === 'page' && <i className="tree-dot"/>}</button>{entity.childIds.map((id) => snapshot.entities[id] && tree(snapshot.entities[id], depth + 1))}</div>;
  };
  return <div className="app-shell">
    <header className="topbar"><div className="brand-area"><div className="brand-mark"><span/></div><div className="brand-name">PQ<span>net</span><small>STUDIO</small></div><div className="top-divider"/><div className="project-switch"><span className="project-icon"><Globe2 size={15}/></span><span><b>PQnet Portal</b><small>Проект</small></span><ChevronDown size={14}/></div><WorkspaceSwitcher/></div>
      <div className="save-state"><i className="pulse-dot"/> Все изменения сохранены <span className="revision">REV. {String(snapshot.revision).padStart(3, '0')}</span></div>
      <div className="top-actions"><button className="icon-button"><Undo2 size={17}/></button><button className="icon-button"><Redo2 size={17}/></button><span className="top-divider"/><button className="icon-button"><Bell size={17}/></button><span className="avatar">AP</span><button className="publish-button" onClick={() => notify('Публикация будет подключена на следующем этапе')}><Rocket size={15}/> Опубликовать <ChevronDown size={13}/></button></div>
    </header>
    <div className="workspace" onPointerMove={resizeMove} onPointerUp={endResize} onPointerCancel={endResize}>
      <aside className={`left-panel ${structureCollapsed ? 'is-collapsed' : ''} ${structureOnLeft ? 'dock-left' : 'dock-right'}`} style={{ order: structureOnLeft ? 0 : 2, width: structureSideWidth }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => dropPanel(structureOnLeft ? 'left' : 'right', e)}>
        {structureCollapsed ? <button className="collapsed-rail" title="Развернуть структуру" onClick={() => togglePanel('structure')}><PanelLeftClose size={17}/><span>СТРУКТУРА</span></button> : <><div className="panel-heading" draggable onDragStart={(e) => startPanelDrag('structure', e)}><div><span className="eyebrow">WORKSPACE · ПЕРЕТАЩИТЕ ДЛЯ ПЕРЕМЕЩЕНИЯ</span><h2>Структура сайта</h2></div><button className="subtle-icon" onClick={() => togglePanel('structure')}><PanelLeftClose size={16}/></button></div>
        <div className="site-card"><div className="site-card-icon"><Globe2 size={18}/></div><div><b>pqnet.win</b><small>Основной домен · Черновик</small></div></div>
        <div className="tree-toolbar"><span>СОДЕРЖИМОЕ</span><button onClick={addPage}><Plus size={16}/></button></div>
        <div className="tree-search"><Search size={14}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти элемент..."/></div>
        <div className="tree-list">{query ? matches.map((entity) => { const Icon = icons[entity.type]; return <button key={entity.id} className={`tree-row ${selectedId === entity.id ? 'selected' : ''}`} onClick={() => select(entity.id)}><Icon size={15}/><span className="tree-name">{entity.name}</span></button>; }) : snapshot.rootIds.map((id) => snapshot.entities[id] && tree(snapshot.entities[id]))}</div>
        <div className="left-bottom"><div className="library-link"><BookOpen size={16}/>Библиотека компонентов<span className="count-pill">12</span></div><div className="library-link"><Workflow size={16}/>Схема ядра<span className="mini-status">LIVE</span></div></div></>}
        <div className={`resize-grip ${structureOnLeft ? 'edge-right' : 'edge-left'}`} onPointerDown={(e) => beginResize('structure', e)} />
      </aside>
      <main className="canvas-area" style={{ order: 1 }}><div className="canvas-toolbar"><div className="breadcrumbs"><span>Сайт</span><ChevronRight size={13}/><span>Страницы</span><ChevronRight size={13}/><b>{selected?.name ?? 'Главная'}</b></div><div className="canvas-tools"><div className="mode-switch"><button className={mode === 'edit' ? 'active' : ''} onClick={() => setMode('edit')}><Code2 size={14}/> Редактор</button><button className={mode === 'preview' ? 'active' : ''} onClick={() => setMode('preview')}><Eye size={14}/> Просмотр</button><button className={mode === 'structure' ? 'active' : ''} onClick={() => setMode('structure')}><Layers3 size={14}/> Слои</button></div></div></div>
        <div className="canvas-scroll"><div className="canvas-meta"><span className="canvas-label"><i className="live-dot"/> {mode === 'preview' ? 'LIVE PREVIEW' : mode === 'structure' ? 'STRUCTURE VIEW' : 'PAGE CANVAS'}</span><span className="viewport-controls">Desktop <small>1440 × 900</small></span></div>
          {mode === 'structure' ? <div className="structure-view"><div className="structure-node root-node"><Globe2 size={18}/><b>PQnet</b><small>ROOT ENTITY</small></div><div className="structure-branches">{snapshot.rootIds.map((id) => <div className="structure-branch" key={id}><i className="branch-line"/>{snapshot.entities[id]?.childIds.map((child) => <div className="structure-node" key={child}><Layers3 size={16}/><b>{snapshot.entities[child]?.name}</b><small>{labels[snapshot.entities[child]?.type ?? 'section'].toUpperCase()}</small></div>)}</div>)}</div></div> :
          <div className={`site-preview ${mode === 'preview' ? 'preview-mode' : ''}`}><nav className="preview-nav"><div className="preview-logo"><span>P</span>PQnet</div><div className="preview-links"><span>Возможности</span><span>Платформа</span><span>Решения</span><span>О проекте</span></div><button className="preview-nav-button">Личный кабинет <ArrowRight size={13}/></button></nav>
            <section className="hero-section"><div className="hero-copy"><div className="hero-kicker"><Sparkles size={13}/> ЕДИНАЯ ЦИФРОВАЯ СРЕДА</div><h1>Всё начинается<br/>с <span>одного ядра.</span></h1><p>PQnet объединяет инструменты, сервисы и цифровые продукты в единую гибкую экосистему.</p><div className="hero-buttons"><button className="hero-primary">Исследовать платформу <ArrowRight size={15}/></button><button className="hero-secondary">Узнать больше</button></div><small className="hero-footnote">Архитектура без границ. Возможности без шаблонов.</small></div>
              <div className="hero-visual"><div className="orbit orbit-a"/><div className="orbit orbit-b"/><div className="core-card"><div className="core-symbol"><i/><i/><i/></div><b>ONE CORE</b><small>UNIFIED SYSTEM</small></div><div className="float-card float-top"><Blocks size={16}/>Модульность</div><div className="float-card float-right"><ShieldCheck size={16}/>Контроль</div><div className="float-card float-bottom"><Workflow size={16}/>Связность</div></div></section>
            <section className="preview-features"><div><span>01 / CORE</span><h3>Единая основа.</h3><p>Общее ядро для управления всей цифровой инфраструктурой.</p></div><div><span>02 / FLEX</span><h3>Свободная структура.</h3><p>Создавайте и перестраивайте пространство под свои задачи.</p></div><div><span>03 / CONTROL</span><h3>Всё под контролем.</h3><p>Изменения, версии и публикации в одном рабочем контуре.</p></div></section><footer className="preview-footer">PQnet · DIGITAL ECOSYSTEM <span>BUILT AROUND ONE CORE</span></footer>
          </div>}
        </div><footer className="statusbar"><span><i/> Core online　/　{Object.keys(snapshot.entities).length} сущностей　/　{snapshot.revision} изменений</span><span>Схема валидна　·　RU　·　UTF-8</span></footer>
      </main>
      <aside className={`right-panel ${inspectorCollapsed ? 'is-collapsed' : ''} ${!structureOnLeft ? 'dock-left' : 'dock-right'}`} style={{ order: structureOnLeft ? 2 : 0, width: inspectorSideWidth }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => dropPanel(!structureOnLeft ? 'left' : 'right', e)}>
        {inspectorCollapsed ? <button className="collapsed-rail" title="Развернуть свойства" onClick={() => togglePanel('inspector')}><PanelRightClose size={17}/><span>СВОЙСТВА</span></button> : <><div className="panel-heading" draggable onDragStart={(e) => startPanelDrag('inspector', e)}><div><span className="eyebrow">INSPECTOR · ПЕРЕТАЩИТЕ ДЛЯ ПЕРЕМЕЩЕНИЯ</span><h2>Свойства элемента</h2></div><button className="subtle-icon" onClick={() => togglePanel('inspector')}><PanelRightClose size={16}/></button></div>
        {selected ? <><div className="inspector-entity"><div className="entity-icon"><FileText size={19}/></div><div><b>{selected.name}</b><small>{labels[selected.type]} · {selected.id}</small></div></div><div className="inspector-section"><div className="section-title">ОСНОВНЫЕ ПАРАМЕТРЫ</div><label>Название</label><input className="property-input" value={selected.name} onChange={(e) => renameSelected(e.target.value)}/><label>Тип сущности</label><div className="readonly-field">{labels[selected.type]} <small>LOCKED</small></div><label>Родительский элемент</label><div className="readonly-field">{selected.parentId ? snapshot.entities[selected.parentId]?.name : 'Корневой элемент'}</div></div><div className="inspector-section"><div className="section-title">СОСТОЯНИЕ</div><div className="property-row"><span>Публикация</span><b className="draft-badge">Черновик</b></div><div className="property-row"><span>Версия сущности</span><b>v{selected.version}.0</b></div><div className="property-row"><span>Дочерние элементы</span><b>{selected.childIds.length}</b></div></div><div className="inspector-section"><div className="section-title">ИДЕНТИФИКАЦИЯ</div><div className="code-field">{selected.id}</div>{typeof selected.properties.path === 'string' && <><label>URL страницы</label><div className="readonly-field">{selected.properties.path}</div></>}</div></> : <p className="empty-inspector">Выберите элемент в структуре</p>}
        <div className="inspector-bottom"><button onClick={() => notify('Расширенные настройки появятся на следующем этапе')}><Settings2 size={15}/> Дополнительные настройки</button></div></>}
        <div className={`resize-grip ${!structureOnLeft ? 'edge-right' : 'edge-left'}`} onPointerDown={(e) => beginResize('inspector', e)} />
      </aside>
    </div>{toast && <div className="toast"><Activity size={15}/>{toast}<button onClick={() => setToast('')}><X size={14}/></button></div>}
  </div>;
}