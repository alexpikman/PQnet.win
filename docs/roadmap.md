# PQnet Roadmap

> Единственный канонический порядок реализации PQnet. Обзор проекта и Module Standard ссылаются на этот документ и не поддерживают собственные конкурирующие нумерованные планы.
> ADR фиксируют обязательные архитектурные контракты, roadmap задаёт порядок их внедрения. [x] означает подтверждённый результат текущего репозитория; серверные механизмы не считаются реализованными только на основании документации.

## Этап 0 — Существующая клиентская основа Studio

**Статус: базовая реализация присутствует в репозитории.**
- [x] React + TypeScript + Vite + Zustand.
- [x] Типизированная модель сущностей и командное состояние.
- [x] Гибридная сетка панелей, док-зоны и рабочие пространства.
- [x] Режимы редактора, просмотра и структуры.
- [x] Extension registries, локальный Dependency Engine и универсальный Entity Renderer.
- [x] Локальные версии, diff, Publish Gate и JSON import/export.
- [ ] Подключить unit/contract tests к обязательному CI pipeline и подтвердить их выполнение.

**Граница этапа:** это клиентская Studio и локальные механизмы. Он не подтверждает наличие серверной авторизации, Control Plane, Module Host, Event Bus или production deployment pipeline.

**Связанные решения:** ADR-003, ADR-004, ADR-007.

## Этап 1 — Нормативные контракты и архитектурная фиксация
- [ ] Зафиксировать Module Manifest, Module API, SemVer и compatibility ranges.
- [ ] Утвердить единый ProjectScope и доверенный способ его передачи.
- [ ] Зафиксировать Static / Hybrid / Server profiles и Build Manifest.
- [ ] Зафиксировать платформенные структурные примитивы и ownership доменных сущностей.
- [ ] Утвердить открытые стандарты интеграции и правила выбора транспорта.

**Критерий приёмки:** контракты описаны единообразно, имеют версии, схемы и проверяемые compatibility rules; тесты не допускают подмену ProjectScope.

**Связанные решения:** ADR-001, ADR-002, ADR-003, ADR-004, ADR-008.

## Этап 2 — Серверный Control Plane и многосайтовая модель
- [ ] Создать серверное хранилище tenant/project/site/environment.
- [ ] Реализовать Project Registry и Content API.
- [ ] Реализовать Identity & Access и серверную проверку прав.
- [ ] Ввести ProjectScope во все серверные операции, запросы и хранилища.
- [ ] Реализовать Secret Store и scoped credentials.
- [ ] Добавить revision/optimistic concurrency для изменений проектов и конфигураций.

**Критерий приёмки:** tenant/project/site/environment изолированы сервером; клиентский payload не может расширить scope; конфликтующие изменения обнаруживаются, а секреты недоступны из браузерного bundle.

**Связанные решения:** ADR-001, ADR-002, ADR-005, ADR-007.

## Этап 3 — Module Host, пакетная модель и sandbox
- [ ] Реализовать проверку manifest, checksum/provenance, совместимости, зависимостей и capabilities.
- [ ] Реализовать установку, активацию, обновление, отключение и удаление модулей.
- [ ] Разделить in-process/UI modules, PQnet-hosted services и externally hosted integrations.
- [ ] Запускать PQnet-hosted server code в OCI-контейнерах по группам доверия.
- [ ] Применить non-root, read-only filesystem, seccomp/AppArmor, CPU/RAM/PID limits и egress allowlist.
- [ ] Запретить прямой доступ модулей к БД Control Plane, host filesystem, Docker socket и runtime secrets.

**Критерий приёмки:** модуль получает только объявленные capabilities и scoped API; недоверенный серверный код не может выйти за установленные resource/network boundaries.

**Связанные решения:** ADR-002, ADR-006, ADR-008.

## Этап 4 — Конфигурация, права, секреты и владение данными
- [ ] Реализовать ModuleConfig по проекту и environment с schema validation и migrations.
- [ ] Реализовать server-side permission enforcement и делегированные capabilities.
- [ ] Ввести module data ownership и миграции схем.
- [ ] Реализовать безопасные backup/restore и отключение без потери данных.
- [ ] Обеспечить изоляцию tenant/project/site/environment для конфигураций, файлов и секретов.

**Критерий приёмки:** модуль не читает данные другого scope; отключение не удаляет данные; миграции и восстановление проходят тесты.

**Связанные решения:** ADR-001, ADR-002, ADR-004, ADR-005, ADR-006.

## Этап 5 — Event Bus и эксплуатационные механизмы
- [ ] Отделить Event Bus от локального/серверного audit log.
- [ ] Реализовать schema-versioned events, delivery retries, idempotency, dead-letter и transactional outbox.
- [ ] Ввести requestId/correlationId, redaction и retention policies.
- [ ] Ввести quotas, rate/concurrency limits, deadlines, cancellation и circuit breakers.
- [ ] Обеспечить аудит межмодульных и межпроектных вызовов.

**Критерий приёмки:** события доставляются в пределах разрешённого scope, повторная доставка безопасна, а сбой одного модуля не блокирует остальные.

**Связанные решения:** ADR-001, ADR-006, ADR-007, ADR-008.

## Этап 6 — Build / Export Pipeline и три профиля сайта
- [ ] Реализовать воспроизводимую сборку из опубликованного snapshot и закреплённых версий модулей.
- [ ] Поддержать Static, Hybrid и Server profiles.
- [ ] Сформировать Build Manifest с buildContractVersion, coreApiVersion, moduleApiVersion, runtime version, module versions и artifact hash.
- [ ] В Hybrid подключать версионируемый клиентский Runtime по immutable URL с integrity metadata.
- [ ] Исключить секреты, server handlers и приватные данные из client bundle.
- [ ] Проверять HTML/CSS/JS isolation, CSP и разрешённые browser capabilities.

**Критерий приёмки:** одна и та же входная ревизия даёт воспроизводимый артефакт; Publish Gate блокирует профиль, несовместимый с возможностями модулей.

**Связанные решения:** ADR-003, ADR-004, ADR-007.

## Этап 7 — Runtime, домены, атомарная публикация и rollback
- [ ] Реализовать hostname → Project Registry → activeRelease resolution.
- [ ] Активировать релиз атомарно через transaction или compare-and-swap с revision/generation fencing.
- [ ] Оставить DNS/Cloudflare routing стабильным; переключать release pointer, а не DNS при каждом релизе.
- [ ] Определить cache keys с hostname, release/build ID и path.
- [ ] Настроить короткий TTL/revalidation для HTML/manifest/routes и immutable caching для hash-assets/runtime bundles.
- [ ] Реализовать edge/reverse-proxy cache purge при активации и rollback.
- [ ] Сохранять предыдущие совместимые артефакты и их assets на период rollback.
- [ ] Проверять runtime/build compatibility до выдачи страницы.

**Критерий приёмки:** конкурентные публикации не перезаписывают более новый релиз; после rollback edge и origin согласованно отдают предыдущий релиз; старые immutable assets доступны для уже закэшированных HTML.

**Связанные решения:** ADR-003, ADR-005, ADR-007.

## Этап 8 — Подключение Studio и доставка платформы
- [ ] Подключить Studio к серверным Project Registry, Content API, permissions и audit.
- [ ] Реализовать управление несколькими проектами, сайтами, окружениями и доменами.
- [ ] Разделить deployment Studio и deployment пользовательских сайтов.
- [ ] Сохранить односторонний поток исходников Google AI Studio → GitHub → Server.
- [ ] Поддержать Proxy Mode и Server Mode без создания конкурирующих источников истины.

**Критерий приёмки:** Studio управляет серверными проектами, а синхронизация кода Studio не смешивается с публикацией пользовательских сайтов.

**Связанные решения:** ADR-005, ADR-007.

## Этап 9 — Независимые тестовые интеграции
- [ ] Подключить минимум два независимых тестовых компонента с разными моделями размещения.
- [ ] Проверить PQnet-hosted OCI service и externally hosted API/SaaS/VPS agent.
- [ ] Проверить webhook HMAC/anti-replay, OAuth 2.0/OIDC или mTLS по выбранному сценарию.
- [ ] Проверить межмодульные и межпроектные вызовы, ProjectScope, quotas, timeouts, idempotency и audit.
- [ ] Подтвердить, что новые интеграции не требуют специальных ветвей в Core.

**Критерий приёмки:** два независимых компонента проходят contract/security tests и подключаются только через опубликованные интерфейсы.

**Связанные решения:** ADR-001, ADR-002, ADR-006, ADR-007, ADR-008.

## Этап 10 — Первые бизнес-модули
- [ ] Создать E-commerce module: каталог, товары, корзина, заказы, платежи, склад и доставка.
- [ ] Создать AI Integration module: внешние AI API, локальные модели/серверы, провайдеры и безопасное управление ключами.
- [ ] Проверить владение доменными данными, миграции, permissions и event contracts.

**Критерий приёмки:** бизнес-модули используют существующие Core/Module API и не требуют изменения Core под предметную логику.

**Связанные решения:** ADR-004, ADR-006, ADR-008.

## Этап 11 — Каталог и экосистема модулей
- [ ] Развить private/public module catalog.
- [ ] Добавить publisher identity, provenance, подписи и policy checks.
- [ ] Реализовать безопасные обновления, совместимость, rollback и deprecation lifecycle.
- [ ] Развить интеграции с внешними платформами и межпроектную композицию через API/events.

**Критерий приёмки:** сторонние модули могут публиковаться и подключаться без нарушения tenant isolation, security policy и обратной совместимости.

**Связанные решения:** ADR-002, ADR-006, ADR-007, ADR-008.

---

## Нормативные документы
- [ADR Register](./architecture-decisions.md) — обязательные архитектурные решения ADR-001–ADR-008.
- [PQnet Module Standard](./module-system-specification.md) — контракты и критерии совместимости модулей.
- [Общий обзор проекта](./project-overview.md) — краткая картина и подтверждённое состояние.
- [Целевая архитектура и развёртывание](./vision-and-deployment-architecture.md) — инфраструктурные границы и deployment model.

## Правило изменения порядка
Изменение зависимостей между этапами фиксируется здесь. Если оно меняет принятый архитектурный контракт, сначала добавляется или обновляется ADR, затем синхронизируются Module Standard и обзор проекта. Локальные списки этапов в других документах не создаются.
