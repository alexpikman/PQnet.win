# PQnet Implementation Status

> Назначение: отделять фактическое состояние репозитория от целевой архитектуры.
>
> **Статус этого снимка: Not verified against the current source commit.** Сведения ниже перенесены из ранее составленных описаний реализации в документах проекта. В рамках текущей работы проверяется и изменяется только каталог `docs/`; исходный код и CI не перепроверялись. Поэтому этот документ не утверждает, что перечисленные механизмы присутствуют в текущем `main` без изменений.

## 1. Как читать статусы

- **Implemented (client/local)** — механизм описан как реализованный внутри браузерного приложения или локального состояния. Это не означает серверную реализацию.
- **Partial** — часть механизма существует, но целевой контракт/серверная реализация отсутствует.
- **Not implemented / not evidenced** — документация не содержит подтверждения реализации.
- **Not verified** — сведения не сверены с конкретным commit и проверками.

Статусы **Accepted** из ADR не являются статусами реализации. Принятое решение может оставаться полностью нереализованным.

## 2. Снимок по подсистемам

| Подсистема | Состояние, указанное в прежних описаниях проекта | Граница утверждения | Что требуется для Verified |
|---|---|---|---|
| Studio UI | Implemented (client/local) | React/TypeScript/Vite приложение, интерфейс Studio | Проверить текущий код и production build |
| Entity/Core model | Implemented (client/local) | Типизированные сущности, CoreSnapshot и локальные команды | Проверить модель, store и unit tests |
| Schema Engine / Publish Gate | Implemented (client/local) | Клиентская проверка структуры и правил публикации | Проверить схемы, ошибки/предупреждения и тесты |
| Extension registries | Implemented (client/local) | Декларативные клиентские реестры | Проверить схемы, регистрацию и lifecycle |
| DataAdapterProvider / ActionHandler | Implemented (client/local) | Подключение обработчиков в клиентском runtime | Проверить вызовы, ошибки и границы полномочий |
| Entity Renderer | Implemented (client/local) | Рендеринг сущностей в браузере | Проверить renderer registry и fallback |
| Dependency Engine | Implemented (client/local) | Локальные зависимости расширений | Проверить граф зависимостей и защиту удаления |
| Workspace Engine | Implemented (client/local) | Панели, группы вкладок, раскладки и локальное состояние | Проверить store, миграции и тесты |
| Versioning / JSON import-export | Implemented (client/local) | Локальные версии, diff, проверка и транзакционное применение пакета | Проверить схемы, rollback и тесты |
| Event Engine | Partial | Локальный журнал/аудит в браузере, не распределённая шина | Отдельно проверить журнал; Event Bus проектируется отдельно |
| Permission Engine | Partial | Клиентские роли и UI-проверки, не security boundary | Проверить UI-логику; серверный enforcement реализовать отдельно |
| Module Manifest / Module Host | Not implemented / not evidenced | Полноценная пакетная система не подтверждена | Реализация Host, manifest validation и lifecycle |
| Module API / trusted ProjectScope | Not implemented / not evidenced | Канонический контракт принят в ADR, но серверное применение не подтверждено | Реализация на серверных границах и тесты изоляции |
| Control Plane / Project Registry / Content API | Not implemented / not evidenced | Целевая серверная архитектура | Серверные API, хранилище, auth и интеграционные тесты |
| Secret Store / server-side permissions | Not implemented / not evidenced | Клиентские настройки не заменяют эти механизмы | Серверное хранилище секретов и negative security tests |
| OCI Module Host / sandbox | Not implemented / not evidenced | Требование относится к коду, который PQnet сама размещает и исполняет | Проверка trust pools, изоляции, лимитов и сетевого egress |
| Event Bus | Not implemented / not evidenced | Локальный Event Engine не является pub/sub | Контрактная доставка, outbox, retries, idempotency и dead-letter tests |
| Build / Export Pipeline | Not implemented / not evidenced | JSON export не является генератором автономных сайтов | Воспроизводимая сборка и проверка артефактов |
| Public Runtime / Domain Manager | Not implemented / not evidenced | Локальная публикация не равна обслуживанию независимых сайтов | Hostname routing, activeRelease, compatibility и rollback tests |
| GitHub → Server deployment | Not implemented / not evidenced | Описанный поток доставки не доказывает работающий deployment | Workflow/deployment code, logs и rollback test |

## 3. Известные области кода, требующие повторной проверки

Пути ниже упоминались в предыдущих описаниях проекта. Их актуальное наличие и содержимое на текущем commit в рамках этого документационного прохода не проверялись.

- Core: `src/core/model.ts`, `src/core/store.ts`, `src/core/schemaEngine.ts`, `src/core/extensions.ts`, `src/core/dependencyEngine.ts`, `src/core/events.ts`, `src/core/permissions.ts`, `src/core/versioning.ts`.
- Runtime: `src/runtime/providers.ts`, `src/runtime/entityRenderer.tsx`, `src/core/runtimeEngines.ts`.
- Workspace: `src/layout/panelRegistry.ts`, `src/layout/workspaceStore.ts`, `src/panels/panelRenderers.tsx`.
- Tests previously referenced: `src/core/__tests__/platform.test.ts`.

Путь к файлу сам по себе не доказывает наличие или корректность функции. Для каждого статуса нужны просмотр реализации и соответствующие тесты.

## 4. Правило подтверждения статуса

Строку можно перевести в **Verified** только если запись содержит:

1. точный commit SHA;
2. конкретные файлы/символы, реализующие требование;
3. команду теста или ссылку на успешный CI run;
4. результат проверки;
5. известные ограничения и неподтверждённые сценарии.

Для серверных и security-critical функций одного успешного frontend build недостаточно. Нужны contract/integration/security tests на реальной доверенной границе.

## 5. Связанные документы

- [Архитектурные решения](./architecture-decisions.md) — что принято проектировать.
- [Архитектура Core](./architecture.md) — ответственность и внутреннее устройство ядра.
- [PQnet Module Standard](./module-system-specification.md) — целевые контракты модулей.
- [Архитектура развёртывания](./vision-and-deployment-architecture.md) — целевая серверная среда.
- [Roadmap](./roadmap.md) — что и в каком порядке предстоит реализовать.
