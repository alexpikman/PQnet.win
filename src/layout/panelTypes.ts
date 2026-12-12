export type PanelId = string;
export type PanelGroupId = string;
export type WorkspaceId = string;
export type DockSide = 'left' | 'right' | 'top' | 'bottom' | 'center';

export interface PanelParameter {
  key: string;
  label: string;
  type: 'text' | 'number' | 'boolean' | 'select';
  defaultValue?: string | number | boolean;
  options?: string[];
}

export interface PanelAction {
  id: string;
  label: string;
  handler: string;
}

export interface PanelPlacementRules {
  allowedDocks: DockSide[];
  singleton: boolean;
  movable: boolean;
  resizable: boolean;
  collapsible: boolean;
  closable: boolean;
  groupable: boolean;
}

export interface PanelDefinition {
  type: string;
  title: string;
  description: string;
  icon: string;
  category: string;
  version?: string;
  singleton?: boolean;
  defaultSize: { width: number; height: number };
  minSize?: { width: number; height: number };
  capabilities: {
    movable: boolean;
    resizable: boolean;
    collapsible: boolean;
    closable: boolean;
    groupable: boolean;
  };
  custom?: boolean;
  dataSource?: string;
  display?: 'list' | 'cards' | 'count';
  parameters?: PanelParameter[];
  actions?: PanelAction[];
  placement?: PanelPlacementRules;
}

export interface PanelInstance {
  id: PanelId;
  type: string;
  title?: string;
  groupId: PanelGroupId | null;
  dock: DockSide;
  order: number;
  size: { width: number; height: number };
  collapsed: boolean;
  pinned: boolean;
  visible: boolean;
  settings: Record<string, unknown>;
}

export interface PanelGroup {
  id: PanelGroupId;
  title: string;
  panelIds: PanelId[];
  activePanelId: PanelId;
  dock: DockSide;
  order: number;
}

export interface WorkspaceDefinition {
  id: WorkspaceId;
  name: string;
  description: string;
  icon: string;
  system: boolean;
  createdAt: string;
  updatedAt: string;
  panels: PanelInstance[];
  groups: PanelGroup[];
}

export interface WorkspaceSnapshot {
  version: 1;
  activeWorkspaceId: WorkspaceId;
  workspaces: WorkspaceDefinition[];
}

export type PanelRegistry = Map<string, PanelDefinition>;
