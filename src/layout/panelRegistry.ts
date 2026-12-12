import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { PanelDefinition } from './panelTypes';
const builtins: PanelDefinition[] = [
 { type:'structure',title:'Структура сайта',description:'Дерево страниц, разделов и меню',icon:'network',category:'Контент',singleton:true,defaultSize:{width:258,height:600},minSize:{width:190,height:240},capabilities:{movable:true,resizable:true,collapsible:true,closable:false,groupable:true}},
 { type:'inspector',title:'Свойства элемента',description:'Параметры выбранной сущности',icon:'sliders-horizontal',category:'Основные',singleton:true,defaultSize:{width:278,height:600},minSize:{width:210,height:240},capabilities:{movable:true,resizable:true,collapsible:true,closable:false,groupable:true}},
 { type:'pages',title:'Страницы',description:'Быстрый доступ к страницам проекта',icon:'files',category:'Контент',defaultSize:{width:280,height:420},capabilities:{movable:true,resizable:true,collapsible:true,closable:true,groupable:true}},
 { type:'assets',title:'Медиатека',description:'Изображения, файлы и ресурсы',icon:'images',category:'Контент',defaultSize:{width:320,height:420},capabilities:{movable:true,resizable:true,collapsible:true,closable:true,groupable:true}},
 { type:'components',title:'Компоненты',description:'Каталог компонентов интерфейса',icon:'blocks',category:'Разработка',defaultSize:{width:300,height:420},capabilities:{movable:true,resizable:true,collapsible:true,closable:true,groupable:true}},
 { type:'activity',title:'Активность',description:'События и история изменений',icon:'activity',category:'Система',defaultSize:{width:340,height:300},capabilities:{movable:true,resizable:true,collapsible:true,closable:true,groupable:true}},
 { type:'console',title:'Консоль',description:'Системные сообщения и диагностика',icon:'terminal',category:'Разработка',defaultSize:{width:560,height:260},capabilities:{movable:true,resizable:true,collapsible:true,closable:true,groupable:true}},
];
interface RegistryState { definitions: PanelDefinition[]; add: (definition: PanelDefinition) => void; remove: (type: string) => void; }
export const usePanelRegistry = create<RegistryState>()(persist((set,get)=>({
 definitions: builtins,
 add: (definition) => {
  if (!/^[a-z][a-z0-9-]{1,39}$/.test(definition.type)) throw new Error('ID: латиница, цифры и дефис, начиная с буквы');
  if (get().definitions.some(item=>item.type===definition.type)) throw new Error(`Тип панели "${definition.type}" уже существует`);
  set(state=>({definitions:[...state.definitions,definition]}));
 },
 remove: (type) => set(state=>({definitions:state.definitions.filter(item=>item.type!==type || !item.custom)})),
}),{name:'pqnet-panel-registry-v1',storage:createJSONStorage(()=>localStorage),version:1}));
export const panelRegistry = new Map<string,PanelDefinition>(builtins.map(item=>[item.type,item]));
export function getPanelDefinition(type:string):PanelDefinition {
 const definition=usePanelRegistry.getState().definitions.find(item=>item.type===type);
 if(!definition) throw new Error(`Unknown panel type: ${type}`);
 return definition;
}
export function getPanelDefinitions():PanelDefinition[] { return usePanelRegistry.getState().definitions; }
export function registerPanel(definition:PanelDefinition):void { usePanelRegistry.getState().add(definition); }
