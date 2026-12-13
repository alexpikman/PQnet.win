# PQnet Roadmap

> **Единственный канонический порядок реализации PQnet.** Здесь находятся этапы, зависимости и критерии приёмки. Архитектурные решения задаются ADR, контракты модулей — Module Standard, а фактическое состояние кода — Implementation Status.
>
> Важно различать:
> - **Accepted** — решение принято на архитектурном уровне;
> - **Specified** — контракт описан достаточно подробно для реализации и проверки;
> - **Implemented** — механизм присутствует в коде;
> - **Verified** — реализация проверена на конкретном commit тестами/CI.
>
> Галочка в этом файле относится только к явно названному результату. Наличие ADR не означает, что контракт полностью специфицирован или реализован.

## Сводка этапов

| Этап | Результат | Зависит от |
|---|---|---|
| 0 | Клиентская основа Studio | — |
| 1 | Нормативные контракты, пригодные для реализации | 0 |
| 2 | Серверный Control Plane и доверенный ProjectScope | 1 |
| 3 | Module Host и изоляция размещаемого кода | 2 |
| 4 | ModuleConfig, ownership и миграции данных | 2–3 |
| 5 | Event Bus и эксплуатационные ограничения | 2–4 |
| 6 | Build / Export Pipeline | 1, 3–5 |
| 7 | Runtime, домены, релизы и rollback | 2, 5–6 |
| 8 | Интеграция Studio и доставка платформы | 2, 7 |
| 9 | Независимые тестовые интеграции | 3–8 |
| 10 | Первые бизнес-модули | 9 |
| 11 | Каталог и экосистема | 10 |

## Этап 0 — Существующая клиентская основа Studio

**Состояние по прежнему описанию репозитория:** клиентская основа реализована; текущий commit не перепроверен в рамках документационного прохода. Детали и ограничения: [Implementation Status](./implementation-status.md).

Описанные ранее механизмы:
- React + TypeScript + Vite + Zustand;
- типизированная модель сущностей и командное состояние;
- гибридная система панелей и рабочих пространств;
- клиентские extension registries и Dependency Engine;
- Entity Renderer и Publish Gate;
- локальные версии, diff и JSON import/export;
- локальные события и клиентские permissions.

**Граница этапа:** это браузерная Studio и локальные механизмы. Это не подтверждает наличие Control Plane, серверной авторизации, Module Host, Event Bus, HTML compiler или production deployment pipeline.

**Критерий подтверждения этапа:** повторный аудит исходников на конкретном commit, успешный TypeScript/production build и unit tests. Обязательные CI checks определяются ADR-007.

## Этап 1 — Нормативные контракты

**Состояние:** архитектурные направления приняты ADR-001–ADR-008; полная спецификация исполняемых контрактов ещё не завершена.

### Уже принято на уровне архитектурных решений
- [x] Единая форма ProjectScope и запрет доверять scope из браузерного payload — ADR-001.
- [x] Совместное проектирование ProjectScope, серверной модели и Module Host — ADR-002.
- [x] Профили Static / Hybrid / Server и правило явной смены профиля — ADR-003.
- [x] Разделение платформенных структурных и доменных сущностей — ADR-004.
- [x] Разделение источников истины и атомарная активация релиза — ADR-005.
- [x] Контейнерная изоляция только для кода, который размещает и исполняет PQnet — ADR-006.
- [x] Требование CI/build/unit/contract/security checks — ADR-007.
- [x] Интеграция независимых систем через подходящие открытые стандарты — ADR-008.

### Ещё требуется специфицировать до реализации
- [ ] JSON Schema для Module Manifest с валидными и невалидными примерами.
- [ ] Точные интерфейсы Module API: операции, request/response, ошибки, deadlines и cancellation.
- [ ] Формат проверяемого ProjectScope assertion/token: issuer, audience, claims, expiry, rotation и replay protection.
- [ ] JSON Schema Build Manifest и правила формирования integrity/hash.
- [ ] Формальные правила SemVer, compatibility ranges, conflicts и deprecation.
- [ ] Контракты capabilities/permissions и матрицу «модуль → ресурс → операция».
- [ ] Event envelope и schema/version policy, согласованные с будущим Event Bus.
- [ ] Набор contract test vectors для позитивных и негативных сценариев.

**Критерий приёмки:** независимая реализация может валидировать manifest, Build Manifest, ProjectScope и Module API без догадок и скрытых соглашений; тестовые векторы позволяют проверить совместимость и отказ в доступе.

**Связанные решения:** ADR-001–ADR-008. Нормативные спецификации: [Module Standard](./module-system-specification.md).

## Этап 2 — Серверный Control Plane и многосайтовая модель

- [ ] Создать постоянное серверное хранилище tenant/project/site/environment.
- [ ] Реализовать Project Registry и Content API.
- [ ] Реализовать Identity & Access: сессии, роли, permissions и серверное enforcement.
- [ ] Ввести доверенное формирование и проверку ProjectScope на каждой серверной границе.
- [ ] Реализовать базовый Secret Store и scoped credentials.
- [ ] Ввести revision/optimistic concurrency для изменений проектов и конфигураций.
- [ ] Разделить данные платформы, данные проектов, конфигурации и секреты.

**Критерий приёмки:** cross-tenant/project/site тесты подтверждают изоляцию; клиентский payload не может расширить scope; просроченный, подменённый или предназначенный другой audience token отклоняется; секреты не попадают в browser bundle; конфликтующие изменения обнаруживаются.

**Зависит от:** завершения контракта ProjectScope на этапе 1.

**Связанные решения:** ADR-001, ADR-002, ADR-005, ADR-007.

## Этап 3 — Module Host, пакетная модель и sandbox

- [ ] Реализовать проверку manifest, checksum/provenance, совместимости, зависимостей и capabilities.
- [ ] Реализовать установку, активацию, обновление, отключение и удаление модулей.
- [ ] Разделить in-process/UI extensions, PQnet-hosted services и externally hosted integrations.
- [ ] Запускать PQnet-hosted server code в OCI-контейнерах по группам доверия.
- [ ] Применить non-root, read-only filesystem, seccomp/AppArmor или эквивалент, CPU/RAM/PID limits и временное хранилище с лимитами.
- [ ] Запретить прямой доступ модулей к БД Control Plane, host filesystem, Docker socket и runtime secrets.
- [ ] Реализовать egress deny-by-default с адресными allowlist и изоляцию trust pools.
- [ ] Ввести per-scope concurrency/queue/resource budgets и защиту от noisy neighbor.

**Критерий приёмки:** тестовый модуль получает только выданные capabilities и scoped API; недоверенный серверный код не выходит за resource/network boundaries; отказ или исчерпание ресурсов одного модуля не блокирует другие проекты.

**Зависит от:** этапов 1 и 2. Серверная идентичность и минимальные permissions должны существовать до запуска модулей.

**Связанные решения:** ADR-002, ADR-006, ADR-008.

## Этап 4 — ModuleConfig, владение данными и миграции

- [ ] Реализовать ModuleConfig по проекту и environment с schema validation.
- [ ] Реализовать версионирование и миграции конфигураций модулей.
- [ ] Зафиксировать ownership доменных сущностей, таблиц/коллекций и файлов.
- [ ] Реализовать миграции доменных схем под контролем Host.
- [ ] Обеспечить backup/restore и отключение модуля без потери данных.
- [ ] Реализовать экспорт конфигураций без секретов и восстановление после неуспешной миграции.
- [ ] Проверить изоляцию конфигураций, файлов и доменных данных по tenant/project/site/environment.

**Критерий приёмки:** модуль не читает данные другого scope; миграция проверяется до применения; сбой миграции не оставляет частично обновлённое состояние; отключение модуля не удаляет его данные; секреты не попадают в экспорт.

**Зависит от:** Control Plane и Module Host (этапы 2–3).

**Связанные решения:** ADR-001, ADR-002, ADR-004, ADR-005, ADR-006.

## Этап 5 — Event Bus и эксплуатационные механизмы

- [ ] Отделить Event Bus от локального/серверного audit log.
- [ ] Реализовать versioned event schemas и publish/subscribe authorization.
- [ ] Реализовать delivery retries, idempotency, dead-letter и transactional outbox.
- [ ] Ввести requestId/correlationId, redaction и retention policies.
- [ ] Ввести quotas, rate/concurrency limits, deadlines, cancellation и circuit breakers.
- [ ] Обеспечить аудит межмодульных и межпроектных вызовов.
- [ ] Исключить передачу лишних данных подписчикам и утечки событий между scope.

**Критерий приёмки:** повторная доставка безопасна; события не пересекают scope; потеря/сбой подписчика не блокирует publisher; операции ограничены ресурсными бюджетами и наблюдаемы.

**Зависит от:** этапов 2–4.

**Связанные решения:** ADR-001, ADR-006, ADR-007, ADR-008.

## Этап 6 — Build / Export Pipeline и профили сайта

- [ ] Реализовать воспроизводимую сборку из опубликованного snapshot и закреплённых версий модулей.
- [ ] Поддержать Static, Hybrid и Server profiles.
- [ ] Сформировать и валидировать Build Manifest.
- [ ] В Hybrid подключать версионируемый клиентский Runtime по immutable URL с integrity metadata.
- [ ] Исключить секреты, server handlers и приватные данные из client bundle.
- [ ] Проверять HTML/CSS/JS isolation, CSP и разрешённые browser capabilities.
- [ ] Проверять dependency graph, минимальный требуемый профиль и совместимость всех включённых модулей.
- [ ] Сделать сборку воспроизводимой по snapshot, конфигурации и закреплённым версиям зависимостей.

**Критерий приёмки:** одинаковые входные данные дают воспроизводимый артефакт; Publish Gate блокирует несовместимый профиль; анализ артефакта подтверждает отсутствие секретов и серверного кода в browser bundle.

**Зависит от:** этапа 1 и готовности Module Host/config/event contracts (этапы 3–5).

**Связанные решения:** ADR-003, ADR-004, ADR-007.

## Этап 7 — Runtime, домены, атомарная публикация и rollback

- [ ] Реализовать hostname → Project Registry → activeRelease resolution.
- [ ] Проверять Build Manifest и runtime/build compatibility до выдачи страницы.
- [ ] Активировать релиз атомарно через transaction или compare-and-swap с revision/generation fencing.
- [ ] Оставить DNS/Cloudflare routing стабильным; переключать release pointer, а не DNS при каждом релизе.
- [ ] Определить cache keys с hostname, release/build ID и path.
- [ ] Настроить короткий TTL/revalidation для HTML/manifest/routes и immutable caching для hash-assets/runtime bundles.
- [ ] Реализовать edge/reverse-proxy cache purge при активации и rollback.
- [ ] Сохранять предыдущие совместимые артефакты и их assets на период rollback.
- [ ] Обеспечить безопасный ответ для неизвестного hostname, отсутствующего релиза и несовместимого артефакта.

**Критерий приёмки:** конкурентные публикации не перезаписывают более новый релиз; после rollback origin и edge согласованно отдают предыдущую версию; hash-assets старого релиза доступны для закэшированного HTML; несовместимый build не исполняется.

**Зависит от:** Control Plane, Event/operations и Build Pipeline (этапы 2, 5, 6).

**Связанные решения:** ADR-003, ADR-005, ADR-007.

## Этап 8 — Интеграция Studio и доставка платформы

- [ ] Подключить Studio к серверным Project Registry, Content API, permissions и audit.
- [ ] Реализовать управление несколькими проектами, сайтами, окружениями и доменами.
- [ ] Разделить deployment Studio и deployment пользовательских сайтов.
- [ ] Реализовать односторонний поток исходников Google AI Studio → GitHub → Server.
- [ ] Поддержать Proxy Mode и Server Mode без создания конкурирующих источников истины.
- [ ] Реализовать health checks, rollout, rollback и фиксацию commit SHA/build ID для Studio deployment.

**Критерий приёмки:** Studio управляет серверными проектами через Control Plane; обновление Studio не меняет опубликованные сайты; deployment привязан к конкретному commit и может быть безопасно отменён.

**Зависит от:** этапов 2 и 7.

**Связанные решения:** ADR-005, ADR-007.

## Этап 9 — Независимые тестовые интеграции

- [ ] Подключить минимум два независимых тестовых компонента с разными моделями размещения.
- [ ] Проверить PQnet-hosted OCI service и externally hosted API/SaaS/VPS agent.
- [ ] Проверить webhook HMAC/anti-replay, OAuth 2.0/OIDC или mTLS в выбранных сценариях.
- [ ] Проверить межмодульные и межпроектные вызовы, ProjectScope, quotas, timeouts, idempotency и audit.
- [ ] Проверить установку, обновление, отключение и миграции.
- [ ] Подтвердить, что новые интеграции не требуют специальных бизнес-ветвей в Core.

**Критерий приёмки:** два независимых компонента проходят contract/security tests и подключаются только через опубликованные интерфейсы; один из компонентов исполняется вне инфраструктуры PQnet.

**Зависит от:** этапов 3–8.

**Связанные решения:** ADR-001, ADR-002, ADR-006, ADR-007, ADR-008.

## Этап 10 — Первые бизнес-модули

- [ ] Создать E-commerce module: каталог, товары, корзина, заказы, платежи, склад и доставка.
- [ ] Создать AI Integration module: внешние AI API, локальные модели/серверы, провайдеры и безопасное управление ключами.
- [ ] Проверить владение доменными данными, миграции, permissions и event contracts.
- [ ] Проверить, что оба модуля не требуют специальных изменений Core для реализации предметной логики.

**Критерий приёмки:** бизнес-модули используют существующие Core/Module API, проходят контрактные тесты и не нарушают scope/security boundaries.

**Зависит от:** успешного этапа 9.

**Связанные решения:** ADR-004, ADR-006, ADR-008.

## Этап 11 — Каталог и экосистема модулей

- [ ] Развить private/public module catalog.
- [ ] Добавить publisher identity, provenance, подписи и policy checks.
- [ ] Реализовать безопасные обновления, совместимость, rollback и deprecation lifecycle.
- [ ] Развить интеграции с внешними платформами и межпроектную композицию через API/events.

**Критерий приёмки:** сторонние модули могут публиковаться и подключаться без нарушения tenant isolation, security policy и обратной совместимости.

**Зависит от:** устойчивой реализации и эксплуатации этапов 3–10.

**Связанные решения:** ADR-002, ADR-006, ADR-007, ADR-008.

---

## Нормативные документы

- [ADR Register](./architecture-decisions.md) — обязательные архитектурные решения ADR-001–ADR-008.
- [Core Architecture](./architecture.md) — границы и внутренние подсистемы ядра.
- [PQnet Module Standard](./module-system-specification.md) — контракты и критерии совместимости модулей.
- [Deployment Architecture](./vision-and-deployment-architecture.md) — Control Plane, Runtime, домены и публикация.
- [Implementation Status](./implementation-status.md) — фактическое состояние и доказательства реализации.
- [Project Overview](./project-overview.md) — краткая картина проекта.

## Правило изменения Roadmap

Изменение зависимостей или критериев приёмки фиксируется здесь. Если изменение затрагивает принятое архитектурное решение, сначала оформляется ADR; если затрагивает контракт модуля, обновляется Module Standard; если меняется фактический статус, обновляется Implementation Status с commit и доказательствами.

Не создавать параллельные списки этапов в других документах.
