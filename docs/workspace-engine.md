# PQnet Workspace Engine

## Architecture

The workspace layer is independent from the content Core. It models the Studio shell and does not create or mutate site entities.

- Panel Registry (src/layout/panelRegistry.ts) stores panel type definitions: title, category, default/minimum size and supported capabilities. Extensions register new definitions with registerPanel().
- Panel Instances are concrete placements of registered types. Each instance has its own identity, dock, order, dimensions, visibility, collapse/pin state and settings.
- Panel Groups model tabbed collections. A group owns ordered panel IDs and an active panel ID.
- Workspaces are independent collections of panel instances and groups. The workspace store supports create, duplicate, rename, delete, switch and reset.
- Persistence uses the versioned Zustand key pqnet-workspace-engine-v1 in local storage. This is browser-local persistence, not yet account/server synchronization.

## Built-in workspace presets

- Общее: Structure + Inspector.
- Контент: Structure + Pages + Assets + Inspector.
- Разработка: Components + Console + Inspector.

## Store operations

The useWorkspaceStore API supports panel creation/removal, docking, resizing, collapse, settings, group creation, joining/leaving groups, tab activation and workspace lifecycle operations.

## Extension contract

A plugin or future administrator-defined panel type must register a PanelDefinition before an instance can be created. A panel renderer can then resolve the type through the registry. The registry currently contains built-in panel types; administrator-authored renderer code, permissions, server synchronization and cross-device sharing are later integration stages.

## Compatibility

The existing two-panel shell and useLayoutStore remain intact during migration. The new workspace store is introduced alongside it to avoid breaking the current Studio while the renderer is migrated to consume workspace definitions.
