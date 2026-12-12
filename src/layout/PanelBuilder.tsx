import { useState } from 'react';
import { X, Plus, Layers3 } from 'lucide-react';
import type { DockSide, PanelAction, PanelDefinition, PanelParameter } from './panelTypes';
import { usePanelRegistry } from './panelRegistry';
const docks: DockSide[] = ['left','right','top','bottom','center'];
const actionOptions: PanelAction[] = [
 {id:'select-entity',label:'Открыть выбранную сущность',handler:'select-entity'},
 {id:'create-page',label:'Создать страницу',handler:'create-page'},
 {id:'refresh',label:'Обновить данные',handler:'refresh'},
];
export default function PanelBuilder({onClose}:{onClose:()=>void}) {
 const add = usePanelRegistry(state=>state.add);
 const [title,setTitle]=useState('Новая панель');
 const [type,setType]=useState('custom-panel');
 const [category,setCategory]=useState('Пользовательские');
 const [description,setDescription]=useState('Панель, созданная администратором');
 const [dataSource,setDataSource]=useState<NonNullable<PanelDefinition['dataSource']>>('core.entities');
 const [display,setDisplay]=useState<NonNullable<PanelDefinition['display']>>('list');
 const [params,setParams]=useState('[\n  { "key": "limit", "label": "Количество записей", "type": "number", "defaultValue": 10 }\n]');
 const [selectedActions,setSelectedActions]=useState<string[]>(['refresh']);
 const [allowedDocks,setAllowedDocks]=useState<DockSide[]>(['left','right','top','bottom','center']);
 const [singleton,setSingleton]=useState(false);
 const [movable,setMovable]=useState(true);
 const [resizable,setResizable]=useState(true);
 const [collapsible,setCollapsible]=useState(true);
 const [closable,setClosable]=useState(true);
 const [groupable,setGroupable]=useState(true);
 const [width,setWidth]=useState(300);
 const [height,setHeight]=useState(420);
 const [error,setError]=useState('');
 const toggleDock=(dock:DockSide)=>setAllowedDocks(items=>items.includes(dock)?items.filter(item=>item!==dock):[...items,dock]);
 const save=()=>{
  try {
   const parsed=JSON.parse(params) as PanelParameter[];
   if(!Array.isArray(parsed) || parsed.some(item=>!item.key || !item.label || !['text','number','boolean','select'].includes(item.type))) throw new Error('Параметры должны быть массивом объектов с key, label и type');
   if(!title.trim() || !category.trim() || !allowedDocks.length) throw new Error('Заполните название, категорию и выберите хотя бы одну зону размещения');
   const definition:PanelDefinition={
    type:type.trim(),title:title.trim(),description:description.trim(),icon:'layout-panel-left',category:category.trim(),custom:true,
    dataSource,display,parameters:parsed,actions:actionOptions.filter(item=>selectedActions.includes(item.id)),
    defaultSize:{width,height},minSize:{width:180,height:120},singleton,
    capabilities:{movable,resizable,collapsible,closable,groupable},
    placement:{allowedDocks,singleton,movable,resizable,collapsible,closable,groupable},
   };
   add(definition);onClose();
  } catch(e){setError(e instanceof Error?e.message:'Не удалось сохранить определение панели');}
 };
 return <div className="panel-builder-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)onClose();}}>
  <section className="panel-builder">
   <header><div><span>РАСШИРЕНИЕ PQNET STUDIO</span><h2>Конструктор панелей</h2><p>Опишите новую панель. Её тип сразу появится в списке доступных панелей.</p></div><button onClick={onClose}><X size={17}/></button></header>
   <div className="panel-builder-grid">
    <label>Название<input value={title} onChange={e=>setTitle(e.target.value)}/></label>
    <label>Системный ID<input value={type} onChange={e=>setType(e.target.value.toLowerCase().replace(/\s+/g,'-'))}/></label>
    <label>Категория<input value={category} onChange={e=>setCategory(e.target.value)}/></label>
    <label>Источник данных<select value={dataSource} onChange={e=>setDataSource(e.target.value as typeof dataSource)}><option value="core.entities">Ядро · все сущности</option><option value="core.pages">Ядро · страницы</option><option value="workspace.panels">Рабочее пространство · панели</option><option value="system.status">Система · состояние</option></select></label>
    <label className="wide">Описание<input value={description} onChange={e=>setDescription(e.target.value)}/></label>
    <label>Представление<select value={display} onChange={e=>setDisplay(e.target.value as typeof display)}><option value="list">Список</option><option value="cards">Карточки</option><option value="count">Счётчик</option></select></label>
    <label>Размер по умолчанию<div className="panel-builder-size"><input type="number" min="180" max="1200" value={width} onChange={e=>setWidth(Number(e.target.value))}/><input type="number" min="120" max="1200" value={height} onChange={e=>setHeight(Number(e.target.value))}/></div></label>
    <label className="wide">Параметры панели · JSON<textarea rows={5} value={params} onChange={e=>setParams(e.target.value)}/><small>Поля: key, label, type (text / number / boolean / select), defaultValue, options.</small></label>
    <div className="wide"><b>Доступные действия</b><div className="panel-builder-options">{actionOptions.map(action=><label key={action.id}><input type="checkbox" checked={selectedActions.includes(action.id)} onChange={()=>setSelectedActions(items=>items.includes(action.id)?items.filter(id=>id!==action.id):[...items,action.id])}/>{action.label}</label>)}</div></div>
    <div className="wide"><b>Разрешённые зоны размещения</b><div className="panel-builder-options">{docks.map(dock=><label key={dock}><input type="checkbox" checked={allowedDocks.includes(dock)} onChange={()=>toggleDock(dock)}/>{dock}</label>)}</div></div>
    <div className="wide"><b>Правила поведения панели</b><div className="panel-builder-options">{[['singleton','Только один экземпляр',singleton,setSingleton],['movable','Перемещение',movable,setMovable],['resizable','Изменение размера',resizable,setResizable],['collapsible','Сворачивание',collapsible,setCollapsible],['closable','Закрытие',closable,setClosable],['groupable','Объединение в группы',groupable,setGroupable]].map(([id,label,value,setter])=><label key={String(id)}><input type="checkbox" checked={Boolean(value)} onChange={e=>(setter as (v:boolean)=>void)(e.target.checked)}/>{String(label)}</label>)}</div></div>
   </div>
   {error&&<div className="panel-builder-error">{error}</div>}
   <footer><small><Layers3 size={13}/> Определение сохраняется в этом браузере</small><button onClick={save}><Plus size={15}/> Создать тип панели</button></footer>
  </section>
 </div>;
}
