# PQnet Core: архитектура платформы

## Принятые принципы
- **Panels: HYBRID.** Независимая гибридная система панелей с перемещением, изменением размеров, сворачиванием, группировкой во вкладки и управлением рабочими пространствами.
- **Entity Model: TYPED.** Типизированная модель сущностей с общими контрактами, динамической схемой полей из `EntityRegistry`, жизненным циклом (`draft`, `published`, `archived`) и связями по устойчивым ID.
- **Reorganization: DYNAMIC.** Динамическая перестройка иерархии, порядка, типов и рабочих пространств через команды с проверкой совместимости, версионированием, сравнением и откатом.

## Подсистемы ядра (`src/core/`)
1. **Core Model & Structure Engine (`model.ts`, `store.ts`)**: команды создания, переименования, обновления свойств, переключения видимости, перемещения, изменения порядка (`reorder`), смены совместимого типа, дублирования, архивирования (`entity.archive` / `entity.restore`) и каскадного удаления. Любая правка опубликованной сущности автоматически переводит её обратно в `draft`.
2. **Schema Engine (`schemaEngine.ts`)**: строгая проверка допустимой вложенности (`childrenPolicy: 'restricted' | 'any'`), совместимости смены типа, обязательных полей и дублирующихся маршрутов (ошибки, блокирующие публикацию), циклических ссылок и битых `targetEntityId`. Политика публикации `publishPolicy` (`strict` | `allow-warnings`) управляет допуском предупреждений на Publish Gate.
3. **Extension Registries & Dependency Engine (`extensions.ts`, `dependencyEngine.ts`)**: строгие Zod-контракты для `EntityRegistry`, `DataAdapterRegistry`, `ActionRegistry`, `ComponentRegistry`, жизненный цикл плагинов (`enabled`) и защита от удаления используемых расширений со списком зависимостей.
4. **Universal Runtime (`src/runtime/providers.ts`, `src/runtime/entityRenderer.tsx`, `runtimeEngines.ts`)**:
   - Подключаемый реестр провайдеров источников данных (`DataAdapterProvider`) и обработчиков действий (`ActionHandler`) без жёстко зашитых ветвлений в ядре.
   - Универсальный конвейер рендеринга сущностей (`UniversalEntityRenderer`) с реестром рендереров и динамическим fallback-карточным рендером по схеме полей пользовательского типа.
5. **Event & Permission Engines (`events.ts`, `permissions.ts`)**: разделение идентичности оператора (`actorId`, `actorName`) и роли (`admin`, `editor`, `viewer`), клиентская обвязка `PermissionVerifier`, постоянный журнал аудита событий в `localStorage` (`pqnet-event-log-v1`) с категориями, фильтрацией и JSON-экспортом.
6. **Version & Migration Engine (`versioning.ts`)**: строгие Zod-схемы `PlatformBundleSchema` (без `z.any()`), предварительный анализ пакета (`inspectPlatformBundle`) с отчётом и diff, а также транзакционный импорт (`commitPlatformBundle`) с гарантированным откатом всех сторов при ошибке.

## Разделение слоёв и тестирование
- `App.tsx` выступает исключительно композиционной оболочкой (`TopBar`, `UniversalPanelRenderer`, `ExtensionStudioModal`, `Toast`).
- `src/studio/LiveSiteCanvas.tsx` делегирует отображение узлов универсальному `UniversalEntityRenderer`.
- `src/panels/` содержит изолированные модули всех встроенных и декларативных панелей, подключённые через `panelRenderers.tsx`.
- `src/core/__tests__/platform.test.ts` проверяет Publish Gate, жизненный цикл сущностей, строгие правила вложенности, транзакционный импорт, зависимости, подключаемые провайдеры и журнал аудита (`npm test`).


## Общая концепция и целевая инфраструктура

Полное описание платформы, включая PQnet Studio, одностороннюю синхронизацию Google AI Studio → GitHub → Server, режимы Proxy/Server, Cloudflare, серверный Control Plane, Runtime и публикацию сайтов на поддоменах, вынесено в отдельный документ:

- [Общая концепция и целевая архитектура PQnet](./vision-and-deployment-architecture.md)

Этот документ разделяет реализованные механизмы, принятые архитектурные решения и будущие серверные компоненты. Серверное хранение, серверная авторизация и публикация независимых сайтов не считаются реализованными только на основании описания целевой архитектуры.
