import { useState } from 'react';
import { Copy, Layers2, Plus, Settings2, X, Puzzle, RotateCcw } from 'lucide-react';
import { usePanelRegistry } from './panelRegistry';
import { useWorkspaceStore } from './workspaceStore';
import { useCoreStore } from '../core/store';
import PanelBuilder from './PanelBuilder';

interface Props {
  onOpenExtensions?: () => void;
}

export default function WorkspaceSwitcher({ onOpenExtensions }: Props) {
  const [open, setOpen] = useState(false);
  const [showBuilder, setShowBuilder] = useState(false);
  const [selectedPanels, setSelectedPanels] = useState<string[]>([]);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [groupTitle, setGroupTitle] = useState('Новая группа');

  const workspaces = useWorkspaceStore((state) => state.workspaces);
  const activeWorkspaceId = useWorkspaceStore((state) => state.activeWorkspaceId);
  const setActiveWorkspace = useWorkspaceStore((state) => state.setActiveWorkspace);
  const createWorkspace = useWorkspaceStore((state) => state.createWorkspace);
  const duplicateWorkspace = useWorkspaceStore((state) => state.duplicateWorkspace);
  const addPanel = useWorkspaceStore((state) => state.addPanel);
  const createGroup = useWorkspaceStore((state) => state.createGroup);
  const resetWorkspace = useWorkspaceStore((state) => state.resetWorkspace);
  const definitions = usePanelRegistry((state) => state.definitions);
  const notify = useCoreStore((state) => state.notify);

  const active = workspaces.find((item) => item.id === activeWorkspaceId);
  const available = definitions.filter(
    (definition) => !definition.singleton || !active?.panels.some((panel) => panel.type === definition.type),
  );

  const handleCreateWorkspace = () => {
    const trimmed = newWorkspaceName.trim();
    if (!trimmed) {
      notify('Введите название нового рабочего пространства');
      return;
    }
    createWorkspace(trimmed);
    setNewWorkspaceName('');
  };

  const addSelectedPanel = (type: string) => {
    if (!type) return;
    try {
      const definition = definitions.find((item) => item.type === type);
      const dock = definition?.placement?.allowedDocks[0] ?? 'right';
      addPanel(type, dock);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось добавить панель');
    }
  };

  const toggleSelected = (panelId: string) =>
    setSelectedPanels((items) => (items.includes(panelId) ? items.filter((item) => item !== panelId) : [...items, panelId]));

  const groupSelected = () => {
    if (selectedPanels.length < 2) return;
    try {
      createGroup(groupTitle.trim() || 'Новая группа', selectedPanels);
      setSelectedPanels([]);
      setGroupTitle('Новая группа');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось создать группу');
    }
  };

  return (
    <>
      <div className="workspace-manager">
        <button className="workspace-manager-trigger" onClick={() => setOpen((value) => !value)}>
          <Layers2 size={14} />
          <span>{active?.name ?? 'Пространство'}</span>
          <Settings2 size={13} />
        </button>

        {open && (
          <div className="workspace-manager-popover">
            <div className="workspace-manager-head">
              <b>Рабочие пространства</b>
              <div className="workspace-head-actions">
                <button title="Сбросить раскладку" onClick={() => resetWorkspace()}>
                  <RotateCcw size={13} />
                </button>
                <button title="Закрыть" onClick={() => setOpen(false)}>
                  <X size={14} />
                </button>
              </div>
            </div>

            <div className="workspace-list">
              {workspaces.map((workspace) => (
                <div className="workspace-choice" key={workspace.id}>
                  <button
                    className={workspace.id === activeWorkspaceId ? 'active' : ''}
                    onClick={() => setActiveWorkspace(workspace.id)}
                  >
                    <span>{workspace.name}</span>
                    <small>{workspace.panels.length} пан.</small>
                  </button>
                  <button title="Дублировать" onClick={() => duplicateWorkspace(workspace.id)}>
                    <Copy size={13} />
                  </button>
                </div>
              ))}
            </div>

            <div className="workspace-inline-form">
              <input
                value={newWorkspaceName}
                onChange={(e) => setNewWorkspaceName(e.target.value)}
                placeholder="Название пространства..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreateWorkspace();
                }}
              />
              <button className="workspace-inline-btn" onClick={handleCreateWorkspace} title="Создать">
                <Plus size={14} />
              </button>
            </div>

            <button
              className="workspace-create panel-builder-launch"
              onClick={() => {
                setOpen(false);
                if (onOpenExtensions) onOpenExtensions();
                else setShowBuilder(true);
              }}
            >
              <Puzzle size={14} /> Центр расширений и панелей
            </button>

            <div className="workspace-manager-divider" />
            <label className="workspace-manager-label">Добавить панель</label>
            <select
              className="workspace-add-select"
              defaultValue=""
              onChange={(event) => {
                addSelectedPanel(event.target.value);
                event.currentTarget.value = '';
              }}
            >
              <option value="" disabled>
                Выберите тип панели...
              </option>
              {available.map((definition) => (
                <option key={definition.type} value={definition.type}>
                  {definition.title} · {definition.category}
                </option>
              ))}
            </select>

            <div className="workspace-manager-divider" />
            <label className="workspace-manager-label">Группировка во вкладки</label>
            <div className="workspace-group-list">
              {active?.panels.map((panel) => (
                <label key={panel.id}>
                  <input
                    type="checkbox"
                    checked={selectedPanels.includes(panel.id)}
                    onChange={() => toggleSelected(panel.id)}
                  />
                  <span>{panel.title ?? definitions.find((item) => item.type === panel.type)?.title ?? panel.type}</span>
                </label>
              ))}
            </div>
            {selectedPanels.length >= 2 && (
              <div className="workspace-inline-form">
                <input
                  value={groupTitle}
                  onChange={(e) => setGroupTitle(e.target.value)}
                  placeholder="Название группы..."
                />
                <button className="workspace-inline-btn" onClick={groupSelected} title="Сгруппировать">
                  <Layers2 size={14} />
                </button>
              </div>
            )}
            <button className="workspace-create" disabled={selectedPanels.length < 2} onClick={groupSelected}>
              <Layers2 size={14} /> Объединить выбранные ({selectedPanels.length})
            </button>

            {active?.groups.length ? (
              <div className="workspace-existing-groups">
                <b>Группы в пространстве</b>
                {active.groups.map((group) => (
                  <div key={group.id}>
                    <span>{group.title}</span>
                    <small>{group.panelIds.length} вкл.</small>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>
      {showBuilder && <PanelBuilder onClose={() => setShowBuilder(false)} />}
    </>
  );
}
