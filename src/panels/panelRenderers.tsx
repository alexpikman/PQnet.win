import type { ReactNode } from 'react';
import type { PanelInstance } from '../layout/panelTypes';
import { getPanelDefinition } from '../layout/panelRegistry';
import StructurePanel from './StructurePanel';
import InspectorPanel from './InspectorPanel';
import {
  ActivityPanel,
  AssetsPanel,
  ComponentsPanel,
  ConsolePanel,
  CustomDeclarativePanel,
  PagesPanel,
  VersionsPanel,
} from './BuiltinPanels';

export interface PanelRenderContext {
  onOpenExtensions?: () => void;
}

export type PanelContentRenderer = (panel: PanelInstance, ctx: PanelRenderContext) => ReactNode;

const rendererMap = new Map<string, PanelContentRenderer>([
  ['structure', (_panel, ctx) => <StructurePanel onOpenExtensions={ctx.onOpenExtensions} />],
  ['inspector', () => <InspectorPanel />],
  ['pages', () => <PagesPanel />],
  ['assets', () => <AssetsPanel />],
  ['components', () => <ComponentsPanel />],
  ['activity', () => <ActivityPanel />],
  ['console', () => <ConsolePanel />],
  ['versions', () => <VersionsPanel />],
]);

export function registerPanelRenderer(type: string, renderer: PanelContentRenderer): void {
  rendererMap.set(type, renderer);
}

export function renderRegisteredPanel(panel: PanelInstance, ctx: PanelRenderContext = {}): ReactNode {
  const builtinRenderer = rendererMap.get(panel.type);
  if (builtinRenderer) return builtinRenderer(panel, ctx);

  try {
    const def = getPanelDefinition(panel.type);
    if (def.custom) {
      return <CustomDeclarativePanel panel={panel} />;
    }
  } catch {
    // fallback below
  }

  return <CustomDeclarativePanel panel={panel} />;
}
