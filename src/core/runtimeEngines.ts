import { useExtensionRegistries, type DataAdapterDefinition } from './extensions';
import { checkPermission } from './permissions';
import {
  getActionHandler,
  getDataAdapterProvider,
  type ActionExecutionContext,
  type ActionExecutionResult,
  type DataRecord,
} from '../runtime/providers';

export type { DataRecord, ActionExecutionResult };

export function resolveDataAdapter(
  adapterId: string,
  runtimeSettings?: Record<string, unknown>,
): { adapter: DataAdapterDefinition | null; records: DataRecord[]; error?: string } {
  const { dataAdapters } = useExtensionRegistries.getState();
  const adapter = dataAdapters.find((item) => item.id === adapterId) ?? null;
  if (!adapter) {
    return { adapter: null, records: [], error: `Источник данных «${adapterId}» не найден` };
  }
  if (adapter.enabled === false) {
    return { adapter, records: [], error: `Источник данных «${adapter.title}» отключён` };
  }

  const provider = getDataAdapterProvider(adapter.sourceKind);
  if (!provider) {
    return {
      adapter,
      records: [],
      error: `Провайдер для источника «${adapter.sourceKind}» не подключён`,
    };
  }

  const records = provider(adapter, runtimeSettings);
  const rawLimit = runtimeSettings?.limit ?? adapter.defaultLimit ?? 20;
  const limit = Math.max(1, Math.min(100, Number(rawLimit) || 20));
  return { adapter, records: records.slice(0, limit) };
}

export function executePlatformAction(
  actionId: string,
  context?: ActionExecutionContext,
): ActionExecutionResult {
  const action = useExtensionRegistries.getState().actions.find((item) => item.id === actionId);
  if (!action) {
    return { ok: false, message: `Действие «${actionId}» не найдено в Action Registry` };
  }
  if (action.enabled === false) {
    const msg = `Действие «${action.title}» отключено`;
    context?.onNotify?.(msg);
    return { ok: false, message: msg };
  }

  for (const perm of action.permissions ?? []) {
    if (!checkPermission(perm, action.title, { entityId: context?.entityId })) {
      const msg = `Нет прав для выполнения действия «${action.title}»`;
      context?.onNotify?.(msg);
      return { ok: false, message: msg };
    }
  }

  const handler = getActionHandler(action.operation);
  if (!handler) {
    const msg = `Обработчик операции «${action.operation}» не зарегистрирован`;
    context?.onNotify?.(msg);
    return { ok: false, message: msg };
  }

  return handler(action, context);
}
