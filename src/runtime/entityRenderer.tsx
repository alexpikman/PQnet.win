import type { ReactNode } from 'react';
import { ArrowRight, Blocks } from 'lucide-react';
import type { CoreSnapshot, Entity } from '../core/model';
import { useExtensionRegistries, type EntityTypeDefinition } from '../core/extensions';
import type { StudioMode } from '../core/store';

export interface EntityRenderContext {
  snapshot: CoreSnapshot;
  mode: StudioMode;
  selectedId: string;
  typeDef?: EntityTypeDefinition;
  onSelect: (id: string) => void;
  onAction: (entity: Entity) => void;
  renderChildren: (entity: Entity) => ReactNode;
}

export type ComponentRenderer = (entity: Entity, ctx: EntityRenderContext) => ReactNode;
export type EntityRenderer = (entity: Entity, ctx: EntityRenderContext) => ReactNode;

const componentRendererMap = new Map<string, ComponentRenderer>();
const entityRendererMap = new Map<string, EntityRenderer>();

export function registerComponentRenderer(templateKey: string, renderer: ComponentRenderer): void {
  componentRendererMap.set(templateKey, renderer);
}

export function registerEntityRenderer(typeKey: string, renderer: EntityRenderer): void {
  entityRendererMap.set(typeKey, renderer);
}

function renderChildActionButtons(entity: Entity, ctx: EntityRenderContext): ReactNode {
  const childActions = entity.childIds
    .map((id) => ctx.snapshot.entities[id])
    .filter(
      (item): item is Entity =>
        Boolean(item) &&
        item.status !== 'archived' &&
        (ctx.mode === 'edit' || item.visible !== false) &&
        (item.type === 'button' || item.type === 'link'),
    );

  if (!childActions.length) return null;

  return (
    <div className="canvas-block-actions-row">
      {childActions.map((item) => {
        const isSelected = ctx.mode === 'edit' && ctx.selectedId === item.id;
        const tone = String(item.properties.tone ?? 'primary');
        const label = String(item.properties.label ?? item.name);
        return (
          <button
            key={item.id}
            type="button"
            className={`canvas-cta-btn tone-${tone} ${isSelected ? 'canvas-selected-child' : ''} ${
              item.visible === false ? 'canvas-hidden-dim' : ''
            }`}
            onClick={(e) => {
              e.stopPropagation();
              ctx.onAction(item);
            }}
          >
            <span>{label}</span>
            <ArrowRight size={14} />
          </button>
        );
      })}
    </div>
  );
}

// Register built-in Component Renderers
registerComponentRenderer('hero', (entity, ctx) => {
  const kicker = String(entity.properties.kicker ?? '');
  const title = String(entity.properties.title ?? entity.name);
  const subtitle = String(entity.properties.subtitle ?? '');
  const imageUrl = typeof entity.properties.imageUrl === 'string' ? entity.properties.imageUrl : '';

  return (
    <div className="site-block-hero">
      <div className="site-hero-copy">
        {kicker && <div className="site-kicker">{kicker}</div>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
        {renderChildActionButtons(entity, ctx)}
      </div>
      <div
        className="site-hero-visual"
        style={
          imageUrl
            ? imageUrl.startsWith('data:') || imageUrl.startsWith('http') || imageUrl.startsWith('/')
              ? { backgroundImage: `url(${imageUrl})`, backgroundSize: 'cover' }
              : { background: imageUrl }
            : undefined
        }
      >
        {!imageUrl && (
          <div className="hero-core-sculpture">
            <div className="hero-ring ring-outer" />
            <div className="hero-ring ring-inner" />
            <div className="hero-nucleus">
              <Blocks size={20} />
              <b>ONE CORE</b>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

registerComponentRenderer('features', (entity, ctx) => {
  const kicker = String(entity.properties.kicker ?? '');
  const title = String(entity.properties.title ?? entity.name);
  const subtitle = String(entity.properties.subtitle ?? '');
  const items = subtitle
    .split('·')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="site-block-features">
      {kicker && <div className="site-kicker">{kicker}</div>}
      <h2>{title}</h2>
      <div className="site-features-grid">
        {(items.length ? items : ['Единая модель ядра', 'Гибридные панели', 'Версионный контроль']).map(
          (item, idx) => (
            <div key={idx} className="site-feature-card">
              <span className="tabular-nums">0{idx + 1}</span>
              <p>{item}</p>
            </div>
          ),
        )}
      </div>
      {renderChildActionButtons(entity, ctx)}
    </div>
  );
});

registerComponentRenderer('stats-row', (entity, ctx) => {
  const kicker = String(entity.properties.kicker ?? '');
  const title = String(entity.properties.title ?? entity.name);
  const subtitle = String(entity.properties.subtitle ?? '');
  const metrics = subtitle
    .split('·')
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="site-block-stats">
      <div>
        {kicker && <div className="site-kicker">{kicker}</div>}
        <h3>{title}</h3>
      </div>
      <div className="site-stats-items">
        {(metrics.length ? metrics : ['1 ядро', '5 реестров', '100% схема']).map((m, i) => (
          <div key={i} className="site-stat-item">
            <b>{m}</b>
          </div>
        ))}
      </div>
      {renderChildActionButtons(entity, ctx)}
    </div>
  );
});

const standardBlockRenderer: ComponentRenderer = (entity, ctx) => {
  const variant = String(entity.properties.variant ?? 'text-block');
  const kicker = String(entity.properties.kicker ?? '');
  const title = String(entity.properties.title ?? entity.name);
  const subtitle = String(entity.properties.subtitle ?? '');
  const imageUrl = typeof entity.properties.imageUrl === 'string' ? entity.properties.imageUrl : '';

  return (
    <div className={`site-block-standard variant-${variant}`}>
      <div className="site-standard-copy">
        {kicker && <div className="site-kicker">{kicker}</div>}
        <h2>{title}</h2>
        {subtitle && <p>{subtitle}</p>}
        {renderChildActionButtons(entity, ctx)}
      </div>
      {imageUrl && (
        <div
          className="site-standard-media"
          style={
            imageUrl.startsWith('data:') || imageUrl.startsWith('http') || imageUrl.startsWith('/')
              ? { backgroundImage: `url(${imageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }
              : { background: imageUrl }
          }
        />
      )}
    </div>
  );
};

registerComponentRenderer('text-block', standardBlockRenderer);
registerComponentRenderer('cta-banner', standardBlockRenderer);
registerComponentRenderer('custom-card', standardBlockRenderer);

// Register built-in Entity Renderers
registerEntityRenderer('block', (entity, ctx) => {
  const variant = String(entity.properties.variant ?? 'text-block');
  const compRenderer = componentRendererMap.get(variant) ?? standardBlockRenderer;
  const nestedNonActions = entity.childIds
    .map((id) => ctx.snapshot.entities[id])
    .filter(
      (child): child is Entity =>
        Boolean(child) &&
        child.status !== 'archived' &&
        (ctx.mode === 'edit' || child.visible !== false) &&
        child.type !== 'button' &&
        child.type !== 'link',
    );

  return (
    <>
      {compRenderer(entity, ctx)}
      {nestedNonActions.length > 0 && (
        <div className="dynamic-entity-children">
          {nestedNonActions.map((child) => ctx.renderChildren(child))}
        </div>
      )}
    </>
  );
});

/**
 * 7-step Universal Entity Renderer:
 * 1. Receives entity
 * 2. Determines type & component template
 * 3. Finds registered EntityRenderer / ComponentRenderer
 * 4. Reads property schema from EntityRegistry
 * 5. Builds visual representation
 * 6. Wires allowed actions & children
 * 7. Falls back to safe schema-driven dynamic rendering for any custom Entity Type
 */
export function UniversalEntityRenderer({
  entity,
  snapshot,
  mode,
  selectedId,
  onSelect,
  onAction,
}: {
  entity: Entity;
  snapshot: CoreSnapshot;
  mode: StudioMode;
  selectedId: string;
  onSelect: (id: string) => void;
  onAction: (entity: Entity) => void;
}) {
  const entityTypes = useExtensionRegistries((s) => s.entityTypes);
  const typeDef = entityTypes.find((t) => t.typeKey === entity.type);

  const renderChild = (child: Entity) => (
    <UniversalEntityRenderer
      key={child.id}
      entity={child}
      snapshot={snapshot}
      mode={mode}
      selectedId={selectedId}
      onSelect={onSelect}
      onAction={onAction}
    />
  );

  const ctx: EntityRenderContext = {
    snapshot,
    mode,
    selectedId,
    typeDef,
    onSelect,
    onAction,
    renderChildren: renderChild,
  };

  // Check explicit EntityRenderer first
  const entityRenderer = entityRendererMap.get(entity.type);
  if (entityRenderer) {
    return <>{entityRenderer(entity, ctx)}</>;
  }

  // Check ComponentRenderer by variant/componentKey if present
  const variant = typeof entity.properties.variant === 'string' ? entity.properties.variant : '';
  const compRenderer = variant ? componentRendererMap.get(variant) : undefined;
  if (compRenderer) {
    return <>{compRenderer(entity, ctx)}</>;
  }

  // Step 7: Safe schema-driven representation for any dynamic custom Entity Type
  const fields = typeDef?.fields ?? [];
  const childEntities = entity.childIds
    .map((id) => snapshot.entities[id])
    .filter(
      (child): child is Entity =>
        Boolean(child) &&
        child.status !== 'archived' &&
        (mode === 'edit' || child.visible !== false) &&
        child.type !== 'button' &&
        child.type !== 'link',
    );

  return (
    <div
      className="dynamic-entity-card"
      onClick={(e) => {
        if (mode === 'edit') {
          e.stopPropagation();
          onSelect(entity.id);
        }
      }}
    >
      <div className="dynamic-entity-kicker">{typeDef?.title ?? entity.type}</div>
      <h3>{String(entity.properties.title ?? entity.name)}</h3>
      {fields.length > 0 && (
        <dl className="dynamic-entity-fields">
          {fields
            .filter((f) => f.key !== 'title')
            .map((field) => {
              const val = entity.properties[field.key];
              if (val === undefined || val === null || val === '') return null;
              return (
                <div key={field.key} className="dynamic-entity-field-row">
                  <dt>{field.label}</dt>
                  <dd>
                    {field.type === 'boolean'
                      ? val
                        ? 'Да'
                        : 'Нет'
                      : field.type === 'color'
                        ? String(val)
                        : field.type === 'entityRef'
                          ? snapshot.entities[String(val)]?.name ?? String(val)
                          : String(val)}
                  </dd>
                </div>
              );
            })}
        </dl>
      )}
      {renderChildActionButtons(entity, ctx)}
      {childEntities.length > 0 && (
        <div className="dynamic-entity-children">{childEntities.map(renderChild)}</div>
      )}
    </div>
  );
}
