'use client';

import { getStoredProducts, saveStoredProducts, type Product } from '@/lib/product-utils';
import {
  INTERMEDIARY_TYPE_CONFIG,
  isAssignableIntermediaryType,
  type AssignableIntermediaryType,
  type Intermediary,
} from '@/lib/intermediary-utils';
import { createIssuerTaskAssignment, type IssuerTaskAssignment } from '@/lib/intermediary-task-assignments';

export interface ServiceProviderChangeLog {
  id: string;
  productId: string;
  providerId: string;
  providerName: string;
  providerType: IssuerTaskAssignment['intermediaryType'];
  providerRoleLabel?: string;
  action: 'added' | 'removed' | 'updated_primary';
  reason: string;
  changedBy: string;
  changedAt: string;
}

export interface IntermediaryNotification {
  id: string;
  intermediaryId: string;
  intermediaryType: IssuerTaskAssignment['intermediaryType'];
  assetId: string;
  assetName: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  kind: 'task' | 'provider_change';
}

const CHANGE_LOG_KEY = 'rwa_issuer_service_provider_change_logs';
const NOTIFICATION_KEY = 'rwa_intermediary_notifications';

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  const stored = localStorage.getItem(key);
  if (!stored) return fallback;
  try {
    return JSON.parse(stored) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(value));
}

export function getServiceProviderChangeLogs(productId?: string) {
  const logs = readJson<ServiceProviderChangeLog[]>(CHANGE_LOG_KEY, []);
  if (!productId) return logs;
  return logs.filter((log) => log.productId === productId);
}

export function getIntermediaryNotifications(intermediaryType?: IssuerTaskAssignment['intermediaryType']) {
  const items = readJson<IntermediaryNotification[]>(NOTIFICATION_KEY, []);
  if (!intermediaryType) return items;
  return items.filter((item) => item.intermediaryType === intermediaryType);
}

export function getAssetNotificationSummary(assetId: string) {
  const items = readJson<IntermediaryNotification[]>(NOTIFICATION_KEY, []);
  const related = items.filter((item) => item.assetId === assetId);
  return {
    total: related.length,
    unread: related.filter((item) => !item.read).length,
    taskCount: related.filter((item) => item.kind === 'task').length,
    providerChangeCount: related.filter((item) => item.kind === 'provider_change').length,
    latest: related.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
  };
}

export function markIntermediaryNotificationsRead(intermediaryType: IssuerTaskAssignment['intermediaryType']) {
  const items = readJson<IntermediaryNotification[]>(NOTIFICATION_KEY, []);
  const next = items.map((item) => (
    item.intermediaryType === intermediaryType
      ? { ...item, read: true }
      : item
  ));
  writeJson(NOTIFICATION_KEY, next);
  return next;
}

function appendNotification(notification: Omit<IntermediaryNotification, 'id' | 'createdAt' | 'read'>) {
  const items = readJson<IntermediaryNotification[]>(NOTIFICATION_KEY, []);
  const nextItem: IntermediaryNotification = {
    ...notification,
    id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    read: false,
  };
  writeJson(NOTIFICATION_KEY, [nextItem, ...items]);
  return nextItem;
}

export function pushIntermediaryNotification(
  notification: Omit<IntermediaryNotification, 'id' | 'createdAt' | 'read'>,
) {
  return appendNotification(notification);
}

function appendChangeLog(log: Omit<ServiceProviderChangeLog, 'id' | 'changedAt'>) {
  const logs = readJson<ServiceProviderChangeLog[]>(CHANGE_LOG_KEY, []);
  const nextLog: ServiceProviderChangeLog = {
    ...log,
    id: `sp_change_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    changedAt: new Date().toISOString(),
  };
  writeJson(CHANGE_LOG_KEY, [nextLog, ...logs]);
  return nextLog;
}

type ServiceProviderAgreementPayload = { name: string; size?: string | number };

function ensureProviderPayload(
  intermediary: Intermediary,
  isPrimary: boolean,
  agreement?: ServiceProviderAgreementPayload | null,
): NonNullable<Product['serviceProviders']>[number] {
  return {
    id: intermediary.id,
    name: intermediary.name,
    type: intermediary.type,
    licenseNumber: intermediary.licenseNumber,
    contactPerson: intermediary.contactPerson,
    contactEmail: intermediary.contactEmail,
    isPrimary,
    agreement: agreement ?? null,
  };
}

export function updateProductServiceProviders(params: {
  productId: string;
  providerGroups: Partial<Record<AssignableIntermediaryType, Array<{ intermediary: Intermediary; isPrimary: boolean }>>>;
  providerAgreementsById?: Record<string, ServiceProviderAgreementPayload>;
  changedBy: string;
  reason: string;
}) {
  const products = getStoredProducts();
  const index = products.findIndex((item) => item.id === params.productId);
  if (index < 0) return null;

  const product = products[index];
  const previousProviders = product.serviceProviders || [];
  const nextProviders = Object.entries(params.providerGroups).flatMap(([providerType, providers]) => (
    (providers || []).map(({ intermediary, isPrimary }) => {
      const previous = previousProviders.find((provider) => (
        provider.id === intermediary.id || (provider.type === providerType && provider.name === intermediary.name)
      ));
      return {
        ...ensureProviderPayload(
          intermediary,
          isPrimary,
          params.providerAgreementsById?.[intermediary.id] || previous?.agreement || null,
        ),
        type: providerType,
      };
    })
  ));
  const nextPrimaryIdsByType = Object.fromEntries(
    Object.entries(params.providerGroups).flatMap(([providerType, providers]) => {
      const primary = (providers || []).find((item) => item.isPrimary);
      return primary ? [[providerType, primary.intermediary.id]] : [];
    }),
  ) as Partial<Record<AssignableIntermediaryType, string>>;
  const nextEnabledTypes = Object.entries(params.providerGroups)
    .filter(([, providers]) => (providers || []).length > 0)
    .map(([providerType]) => providerType as AssignableIntermediaryType);

  const nextIds = new Set(nextProviders.map((provider) => provider.id));

  nextProviders.forEach((provider) => {
    const previous = previousProviders.find((item) => item.id === provider.id);
    if (!previous) {
      appendChangeLog({
        productId: product.id,
        providerId: provider.id,
        providerName: provider.name,
        providerType: provider.type as IssuerTaskAssignment['intermediaryType'],
        providerRoleLabel: INTERMEDIARY_TYPE_CONFIG[provider.type as AssignableIntermediaryType]?.label,
        action: 'added',
        reason: params.reason,
        changedBy: params.changedBy,
      });
      appendNotification({
        intermediaryId: provider.id,
        intermediaryType: provider.type as IssuerTaskAssignment['intermediaryType'],
        assetId: product.id,
        assetName: product.name,
        title: '新增服务机构协作通知',
        message: `${params.changedBy} 已将您指定为 ${product.name} 的服务机构，请查看资料要求与执行任务。`,
        kind: 'provider_change',
      });
      return;
    }

    const previousPrimaryId = product.primaryServiceProviderIdsByType?.[provider.type as AssignableIntermediaryType]
      || (previous.isPrimary ? previous.id : undefined);
    const nextPrimaryId = nextPrimaryIdsByType[provider.type as AssignableIntermediaryType];
    if (previousPrimaryId !== nextPrimaryId && (provider.id === previousPrimaryId || provider.id === nextPrimaryId)) {
      appendChangeLog({
        productId: product.id,
        providerId: provider.id,
        providerName: provider.name,
        providerType: provider.type as IssuerTaskAssignment['intermediaryType'],
        providerRoleLabel: INTERMEDIARY_TYPE_CONFIG[provider.type as AssignableIntermediaryType]?.label,
        action: 'updated_primary',
        reason: params.reason,
        changedBy: params.changedBy,
      });
      appendNotification({
        intermediaryId: provider.id,
        intermediaryType: provider.type as IssuerTaskAssignment['intermediaryType'],
        assetId: product.id,
        assetName: product.name,
        title: provider.id === nextPrimaryId ? '已设为角色主服务机构' : '角色主服务机构身份已调整',
        message: provider.id === nextPrimaryId
          ? `${params.changedBy} 已将您设为 ${product.name} 的${INTERMEDIARY_TYPE_CONFIG[provider.type as AssignableIntermediaryType]?.label || '服务机构'}角色主服务机构。`
          : `${params.changedBy} 已调整 ${product.name} 的${INTERMEDIARY_TYPE_CONFIG[provider.type as AssignableIntermediaryType]?.label || '服务机构'}角色主服务机构配置。`,
        kind: 'provider_change',
      });
    }
  });

  previousProviders.forEach((provider) => {
    if (!nextIds.has(provider.id)) {
      appendChangeLog({
        productId: product.id,
        providerId: provider.id,
        providerName: provider.name,
        providerType: provider.type as IssuerTaskAssignment['intermediaryType'],
        providerRoleLabel: INTERMEDIARY_TYPE_CONFIG[provider.type as AssignableIntermediaryType]?.label,
        action: 'removed',
        reason: params.reason,
        changedBy: params.changedBy,
      });
      appendNotification({
        intermediaryId: provider.id,
        intermediaryType: provider.type as IssuerTaskAssignment['intermediaryType'],
        assetId: product.id,
        assetName: product.name,
        title: '服务机构协作已调整',
        message: `${params.changedBy} 已将您从 ${product.name} 的服务机构名单中移除。`,
        kind: 'provider_change',
      });
    }
  });

  products[index] = {
    ...product,
    primaryServiceProviderId: nextProviders.find((provider) => provider.type === 'licensed_entity' && provider.id === nextPrimaryIdsByType.licensed_entity)?.id
      || nextProviders.find((provider) => provider.isPrimary)?.id,
    primaryServiceProviderIdsByType: nextPrimaryIdsByType,
    enabledServiceProviderTypes: nextEnabledTypes,
    serviceProviders: nextProviders,
    updatedAt: new Date().toISOString(),
  };
  saveStoredProducts(products);
  return products[index];
}

export function assignTaskAndNotify(params: {
  productId: string;
  intermediary: Intermediary;
  taskType: string;
  description: string;
  dueDate: string;
  assignedBy: string;
  deliverables: string[];
}) {
  if (!isAssignableIntermediaryType(params.intermediary.type)) {
    return null;
  }
  const assignment = createIssuerTaskAssignment({
    assetId: params.productId,
    intermediaryId: params.intermediary.id,
    intermediaryName: params.intermediary.name,
    intermediaryType: params.intermediary.type,
    taskType: params.taskType,
    sourceNode: '持牌券商运营任务指派',
    description: params.description,
    dueDate: params.dueDate,
    assignedBy: params.assignedBy,
    status: 'assigned',
    deliverables: params.deliverables,
  });

  appendNotification({
    intermediaryId: params.intermediary.id,
    intermediaryType: params.intermediary.type,
    assetId: assignment.assetId,
    assetName: assignment.assetName,
    title: `新运营任务：${params.taskType}`,
    message: `${params.assignedBy} 已向您下发 ${assignment.assetName} 的运营任务，请前往中介机构任务中心处理。`,
    kind: 'task',
  });

  return assignment;
}
