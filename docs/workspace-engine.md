# PQnet Workspace Engine

## Architecture

The workspace layer models the Studio shell independently from the site content Core. The active workspace is the source of truth for the panel layout.

- **Panel Registry** (src/layout/panelRegistry.ts) stores panel type definitions: title, category, default/minimum size and capabilities. Extensions register renderer-backed definitions with registerPanel().
- **Panel Instances** are concrete placements with an independent ID, dock, order, dimensions, collapse state, visibility and settings.
- **Panel Groups** are tabbed collections. A group owns ordered panel IDs and an active panel ID. Dropping one compatible panel onto another creates a group.
- **Workspaces** are independent panel/group configurations. The store supports create, duplicate, rename, delete, switch and reset.
- **Universal Panel Renderer** (src/layout/UniversalPanelRenderer.tsx) consumes the active workspace and renders left, right, top, bottom and center docks. It handles panel drag-and-drop, resize, collapse, close and tab activation.
- **Panel content rendering** is supplied by App through a type-to-content renderer. Structure and Inspector use the existing live Core data. Other registered built-ins currently render informative placeholders until their feature modules are implemented.
- **Persistence** uses the versioned Zustand key pqnet-workspace-engine-v1 in localStorage. It is browser-local, not account/server synchronization.

## Built-in workspace presets

- Общее: Structure + Inspector.
- Контент: Structure + Pages + Assets + Inspector.
- Разработка: Components + Console + Inspector.

## Extension contract

A panel type is described by PanelDefinition. Its capabilities control whether it can be moved, resized, collapsed, closed or grouped. The registry and renderer fallback allow the Studio to remain usable if a persisted panel type is temporarily unavailable. Registering a new definition alone does not provide its functional content: a corresponding content renderer/module must also be connected.

Administrator-authored panel schemas, permissions, server-side extension loading and cross-device workspace synchronization are future stages. Arbitrary executable code must not be accepted from the admin UI.

## Compatibility and migration

The Studio shell now renders from useWorkspaceStore. The earlier useLayoutStore remains in the repository as a legacy migration artifact but is no longer the active source of layout state. Existing browser data under the old pqnet-studio-layout-v1 key is not automatically converted into the new workspace model.


## Administrator Panel Builder

The Studio exposes a Panel Builder from the workspace switcher. Custom definitions are persisted in the browser under `pqnet-panel-registry-v1` and appear in the Add Panel selector without editing App.tsx.

Each definition includes:
- stable type ID, display name, category and description;
- safe data-source adapter: `core.entities`, `core.pages`, `workspace.panels` or `system.status`;
- display mode: list, cards or count;
- typed configurable parameters (text, number, boolean, select);
- allowlisted actions: select entity, create page and refresh;
- default dimensions, placement docks and movement/resize/collapse/close/group capabilities.

The custom renderer resolves the definition from the registry and renders the selected adapter and allowlisted actions. Dock placement and singleton constraints are validated when adding a panel and during drag/drop. No arbitrary JavaScript, network URL, SQL, or executable expression can be entered in the builder.

## Current boundaries

Definitions and workspace layouts are currently browser-local. The data-source adapters and action handlers are a controlled built-in allowlist; adding a new adapter or action still requires a code-level extension. A server-backed registry, role-based admin permissions, schema validation/migrations and cross-device synchronization remain future work.
