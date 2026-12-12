import { useMemo, useState, type PointerEvent, type ReactNode, type DragEvent } from 'react';
import { ChevronDown, ChevronRight, X } from 'lucide-react';
import { getPanelDefinition } from './panelRegistry';
import { useWorkspaceStore } from './workspaceStore';
import type { DockSide, PanelGroup, PanelInstance } from './panelTypes';

type Props = { center: ReactNode; renderPanel: (panel: PanelInstance) => ReactNode };

export default function UniversalPanelRenderer({ center, renderPanel }: Props) {
  const workspace = useWorkspaceStore((state) => state.workspaces.find((item) => item.id === state.activeWorkspaceId));
  const movePanel = useWorkspaceStore((state) => state.movePanel);
  const resizePanel = useWorkspaceStore((state) => state.resizePanel);
  const togglePanel = useWorkspaceStore((state) => state.togglePanel);
  const removePanel = useWorkspaceStore((state) => state.removePanel);
  const createGroup = useWorkspaceStore((state) => state.createGroup);
  const addToGroup = useWorkspaceStore((state) => state.addToGroup);
  const activateGroupPanel = useWorkspaceStore((state) => state.activateGroupPanel);
  const [resizing, setResizing] = useState<{ id: string; x: number; y: number; width: number; height: number; side: DockSide } | null>(null);
  const [draggedPanel, setDraggedPanel] = useState<string | null>(null);
  const panels = workspace?.panels.filter((panel) => panel.visible) ?? [];
  const groups = workspace?.groups ?? [];
  const groupedIds = useMemo(() => new Set(groups.flatMap((group) => group.panelIds)), [groups]);

  const definitionFor = (type: string) => { try { return getPanelDefinition(type); } catch { return { type, title: type, description: 'Панель не зарегистрирована в текущей сборке', icon: 'panel', category: 'Расширение', defaultSize: { width: 300, height: 300 }, capabilities: { movable: true, resizable: true, collapsible: true, closable: true, groupable: true }, placement: undefined }; } };

  const beginResize = (panel: PanelInstance, side: DockSide, event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setResizing({ id: panel.id, x: event.clientX, y: event.clientY, width: panel.size.width, height: panel.size.height, side });
  };
  const resizeMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!resizing) return;
    const horizontal = resizing.side === 'left' ? event.clientX - resizing.x : resizing.side === 'right' ? resizing.x - event.clientX : 0;
    const vertical = resizing.side === 'top' ? event.clientY - resizing.y : resizing.side === 'bottom' || resizing.side === 'center' ? resizing.y - event.clientY : 0;
    resizePanel(resizing.id, { width: resizing.width + horizontal, height: resizing.height + vertical });
  };
  const dropToDock = (side: DockSide, event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const id = event.dataTransfer.getData('text/pqnet-panel');
    const source = panels.find((panel) => panel.id === id);
    const sourceDefinition = source ? definitionFor(source.type) : null;
    if (id && sourceDefinition?.capabilities.movable && (!sourceDefinition.placement?.allowedDocks || sourceDefinition.placement.allowedDocks.includes(side))) movePanel(id, side);
    setDraggedPanel(null);
  };
  const dropOnPanel = (target: PanelInstance, event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const sourceId = event.dataTransfer.getData('text/pqnet-panel');
    if (!sourceId || sourceId === target.id) return;
    const source = panels.find((item) => item.id === sourceId);
    if (!source) return;
    const sourceDefinition = definitionFor(source.type);
    if (!sourceDefinition.capabilities.groupable || !definitionFor(target.type).capabilities.groupable) return;
    if (sourceDefinition.placement?.allowedDocks && !sourceDefinition.placement.allowedDocks.includes(target.dock)) return;
    if (target.groupId) addToGroup(target.groupId, sourceId);
    else createGroup(`${definitionFor(target.type).title} + ${definitionFor(source.type).title}`, [target.id, sourceId]);
    setDraggedPanel(null);
  };

  const renderPanelFrame = (panel: PanelInstance, side: DockSide, group?: PanelGroup) => {
    const definition = definitionFor(panel.type);
    const title = panel.title ?? definition.title;
    const collapsed = panel.collapsed;
    return <section key={panel.id} className={`universal-panel dock-${side} ${collapsed ? 'is-collapsed' : ''} ${draggedPanel === panel.id ? 'is-dragging' : ''}`}
      style={side === 'left' || side === 'right' ? { width: collapsed ? 42 : panel.size.width } : { width: collapsed ? 42 : panel.size.width, height: collapsed ? 38 : panel.size.height }}
      onDragOver={(event) => event.preventDefault()} onDrop={(event) => dropOnPanel(panel, event)}>
      {collapsed ? <button className="universal-collapsed" title={`Развернуть ${title}`} onClick={() => togglePanel(panel.id)}><ChevronRight size={14}/><span>{title}</span></button> :
      <>
        <header className="universal-panel-header" draggable={definition.capabilities.movable} onDragStart={(event) => { if (!definition.capabilities.movable) { event.preventDefault(); return; } setDraggedPanel(panel.id); event.dataTransfer.setData('text/pqnet-panel', panel.id); event.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => setDraggedPanel(null)}>
          <div className="universal-panel-title"><span className="universal-panel-category">{definition.category}</span><b>{title}</b></div>
          <div className="universal-panel-actions">
            {definition.capabilities.collapsible && <button title="Свернуть" onClick={() => togglePanel(panel.id)}><ChevronDown size={14}/></button>}
            {definition.capabilities.closable && <button title="Закрыть" onClick={() => removePanel(panel.id)}><X size={14}/></button>}
          </div>
        </header>
        {group && <div className="universal-panel-tabs" role="tablist">{group.panelIds.map((id) => {
          const tab = panels.find((item) => item.id === id);
          if (!tab) return null;
          const tabDefinition = definitionFor(tab.type);
          return <button key={id} role="tab" aria-selected={id === group.activePanelId} className={id === group.activePanelId ? 'active' : ''} onClick={() => activateGroupPanel(group.id, id)}>{tab.title ?? tabDefinition.title}</button>;
        })}</div>}
        <div className="universal-panel-content">{renderPanel(panel)}</div>
        {definition.capabilities.resizable && <div className={`universal-resize ${side === 'left' || side === 'right' ? 'resize-x' : 'resize-y'}`} onPointerDown={(event) => beginResize(panel, side, event)} onPointerUp={() => setResizing(null)} onPointerCancel={() => setResizing(null)}/>}
      </>}
    </section>;
  };

  const region = (side: DockSide) => {
    const used = new Set<string>();
    const items: ReactNode[] = [];
    for (const group of groups.filter((item) => item.dock === side)) {
      const active = panels.find((panel) => panel.id === group.activePanelId) ?? panels.find((panel) => group.panelIds.includes(panel.id));
      if (!active) continue;
      group.panelIds.forEach((id) => used.add(id));
      items.push(renderPanelFrame(active, side, group));
    }
    for (const panel of panels.filter((item) => item.dock === side && !groupedIds.has(item.id) && !used.has(item.id)).sort((a,b) => a.order-b.order)) {
      items.push(renderPanelFrame(panel, side));
    }
    return <div key={side} className={`universal-dock dock-region-${side}`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => dropToDock(side, event)}>{items}</div>;
  };

  return <div className="universal-workspace" onPointerMove={resizeMove} onPointerUp={() => setResizing(null)} onPointerCancel={() => setResizing(null)}>
    {region('left')}
    <div className="universal-center-column">{region('top')}{region('center')}<div className="universal-center-content" onDragOver={(event) => event.preventDefault()} onDrop={(event) => dropToDock('center', event)}>{center}</div>{region('bottom')}</div>
    {region('right')}
  </div>;
}
