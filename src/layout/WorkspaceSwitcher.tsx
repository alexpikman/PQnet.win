import { useState } from 'react';
import { Copy, Layers2, Plus, Settings2, X, Puzzle } from 'lucide-react';
import { usePanelRegistry } from './panelRegistry';
import { useWorkspaceStore } from './workspaceStore';
import PanelBuilder from './PanelBuilder';

export default function WorkspaceSwitcher() {
 const [open,setOpen]=useState(false);
 const [showBuilder,setShowBuilder]=useState(false);
 const [selectedPanels,setSelectedPanels]=useState<string[]>([]);
 const workspaces=useWorkspaceStore(state=>state.workspaces);
 const activeWorkspaceId=useWorkspaceStore(state=>state.activeWorkspaceId);
 const setActiveWorkspace=useWorkspaceStore(state=>state.setActiveWorkspace);
 const createWorkspace=useWorkspaceStore(state=>state.createWorkspace);
 const duplicateWorkspace=useWorkspaceStore(state=>state.duplicateWorkspace);
 const addPanel=useWorkspaceStore(state=>state.addPanel);
 const createGroup=useWorkspaceStore(state=>state.createGroup);
 const definitions=usePanelRegistry(state=>state.definitions);
 const active=workspaces.find(item=>item.id===activeWorkspaceId);
 const available=definitions.filter(definition=>!definition.singleton||!active?.panels.some(panel=>panel.type===definition.type));
 const newWorkspace=()=>{const name=window.prompt('Название рабочего пространства');if(name?.trim())createWorkspace(name.trim());};
 const addSelectedPanel=(type:string)=>{if(!type)return;try{const definition=definitions.find(item=>item.type===type);const dock=definition?.placement?.allowedDocks[0]??'right';addPanel(type,dock);}catch(error){window.alert(error instanceof Error?error.message:'Не удалось добавить панель');}};
 const toggleSelected=(panelId:string)=>setSelectedPanels(items=>items.includes(panelId)?items.filter(item=>item!==panelId):[...items,panelId]);
 const groupSelected=()=>{if(selectedPanels.length<2)return;const name=window.prompt('Название группы панелей','Новая группа');if(name?.trim()){try{createGroup(name.trim(),selectedPanels);setSelectedPanels([]);}catch(error){window.alert(error instanceof Error?error.message:'Не удалось создать группу');}}};
 return <>
  <div className="workspace-manager">
   <button className="workspace-manager-trigger" onClick={()=>setOpen(value=>!value)}><Layers2 size={14}/><span>{active?.name??'Рабочее пространство'}</span><Settings2 size={13}/></button>
   {open&&<div className="workspace-manager-popover">
    <div className="workspace-manager-head"><b>Рабочие пространства</b><button onClick={()=>setOpen(false)}><X size={14}/></button></div>
    <div className="workspace-list">{workspaces.map(workspace=><div className="workspace-choice" key={workspace.id}>
     <button className={workspace.id===activeWorkspaceId?'active':''} onClick={()=>setActiveWorkspace(workspace.id)}><span>{workspace.name}</span><small>{workspace.panels.length} панелей</small></button>
     <button title="Создать копию" onClick={()=>duplicateWorkspace(workspace.id)}><Copy size={13}/></button>
    </div>)}</div>
    <button className="workspace-create" onClick={newWorkspace}><Plus size={14}/> Создать пространство</button>
    <button className="workspace-create panel-builder-launch" onClick={()=>setShowBuilder(true)}><Puzzle size={14}/> Конструктор типов панелей</button>
    <div className="workspace-manager-divider"/>
    <label className="workspace-manager-label">ДОБАВИТЬ ПАНЕЛЬ</label>
    <select className="workspace-add-select" defaultValue="" onChange={event=>{addSelectedPanel(event.target.value);event.currentTarget.value='';}}>
     <option value="" disabled>Выберите тип панели...</option>
     {available.map(definition=><option key={definition.type} value={definition.type}>{definition.title} · {definition.category}</option>)}
    </select>
    <div className="workspace-manager-divider"/>
    <label className="workspace-manager-label">СОБРАТЬ ГРУППУ · ВЫБЕРИТЕ ПАНЕЛИ</label>
    <div className="workspace-group-list">{active?.panels.map(panel=><label key={panel.id}><input type="checkbox" checked={selectedPanels.includes(panel.id)} onChange={()=>toggleSelected(panel.id)}/><span>{panel.title??definitions.find(item=>item.type===panel.type)?.title??panel.type}</span></label>)}</div>
    <button className="workspace-create" disabled={selectedPanels.length<2} onClick={groupSelected}><Layers2 size={14}/> Сгруппировать ({selectedPanels.length})</button>
    {active?.groups.length?<div className="workspace-existing-groups"><b>Группы в пространстве</b>{active.groups.map(group=><div key={group.id}>{group.title} <small>{group.panelIds.length} вкладки</small></div>)}</div>:null}
   </div>}
  </div>
  {showBuilder&&<PanelBuilder onClose={()=>setShowBuilder(false)}/>}
 </>;
}
