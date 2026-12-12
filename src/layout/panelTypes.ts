import { z } from 'zod';

export type PanelId = string;
export type PanelGroupId = string;
export type WorkspaceId = string;
export type DockSide = 'left' | 'right' | 'top' | 'bottom' | 'center';

export const DockSideSchema = z.enum(['left', 'right', 'top', 'bottom', 'center']);

export const PanelParameterSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(1),
  type: z.enum(['text', 'number', 'boolean', 'select']),
  defaultValue: z.union([z.string(), z.number(), z.boolean()]).optional(),
  options: z.array(z.string()).optional(),
});

export type PanelParameter = z.infer<typeof PanelParameterSchema>;

export const PanelActionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  handler: z.string().min(1),
});

export type PanelAction = z.infer<typeof PanelActionSchema>;

export const PanelPlacementRulesSchema = z.object({
  allowedDocks: z.array(DockSideSchema),
  singleton: z.boolean(),
  movable: z.boolean(),
  resizable: z.boolean(),
  collapsible: z.boolean(),
  closable: z.boolean(),
  groupable: z.boolean(),
});

export type PanelPlacementRules = z.infer<typeof PanelPlacementRulesSchema>;

export const PanelDefinitionSchema = z.object({
  type: z.string().min(1),
  title: z.string().min(1),
  description: z.string().default(''),
  icon: z.string().default('layout-panel-left'),
  category: z.string().min(1),
  version: z.string().optional(),
  enabled: z.boolean().optional(),
  singleton: z.boolean().optional(),
  defaultSize: z.object({ width: z.number().positive(), height: z.number().positive() }),
  minSize: z.object({ width: z.number().positive(), height: z.number().positive() }).optional(),
  capabilities: z.object({
    movable: z.boolean(),
    resizable: z.boolean(),
    collapsible: z.boolean(),
    closable: z.boolean(),
    groupable: z.boolean(),
  }),
  custom: z.boolean().optional(),
  dataSource: z.string().optional(),
  display: z.enum(['list', 'cards', 'count']).optional(),
  parameters: z.array(PanelParameterSchema).optional(),
  actions: z.array(PanelActionSchema).optional(),
  placement: PanelPlacementRulesSchema.optional(),
});

export type PanelDefinition = z.infer<typeof PanelDefinitionSchema>;

export const PanelInstanceSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  title: z.string().optional(),
  groupId: z.string().nullable(),
  dock: DockSideSchema,
  order: z.number().int().nonnegative(),
  size: z.object({ width: z.number().positive(), height: z.number().positive() }),
  collapsed: z.boolean(),
  pinned: z.boolean(),
  visible: z.boolean(),
  settings: z.record(z.unknown()),
});

export type PanelInstance = z.infer<typeof PanelInstanceSchema>;

export const PanelGroupSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  panelIds: z.array(z.string()),
  activePanelId: z.string(),
  dock: DockSideSchema,
  order: z.number().int().nonnegative(),
});

export type PanelGroup = z.infer<typeof PanelGroupSchema>;

export const WorkspaceDefinitionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().default(''),
  icon: z.string().default('layout-dashboard'),
  system: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
  panels: z.array(PanelInstanceSchema),
  groups: z.array(PanelGroupSchema),
});

export type WorkspaceDefinition = z.infer<typeof WorkspaceDefinitionSchema>;

export const WorkspaceSnapshotSchema = z.object({
  version: z.literal(1),
  activeWorkspaceId: z.string().min(1),
  workspaces: z.array(WorkspaceDefinitionSchema).min(1),
});

export type WorkspaceSnapshot = z.infer<typeof WorkspaceSnapshotSchema>;

export type PanelRegistry = Map<string, PanelDefinition>;
