'use client';

import type { IssuerTaskAssignment } from '@/lib/intermediary-task-assignments';

export type TaskOperationType = 'assigned' | 'reminded' | 'updated_due_date' | 'withdrawn' | 'started' | 'submitted';

export interface TaskOperationLog {
  id: string;
  assignmentId: string;
  assetId: string;
  assetName: string;
  intermediaryId: string;
  intermediaryName: string;
  intermediaryType: IssuerTaskAssignment['intermediaryType'];
  taskType: string;
  operation: TaskOperationType;
  operator: string;
  detail: string;
  dueDate?: string;
  previousDueDate?: string;
  createdAt: string;
}

const STORAGE_KEY = 'rwa_platform_task_operation_logs';

function readLogs() {
  if (typeof window === 'undefined') return [] as TaskOperationLog[];
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return [];
  try {
    return JSON.parse(stored) as TaskOperationLog[];
  } catch {
    return [];
  }
}

function saveLogs(logs: TaskOperationLog[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
}

export function getTaskOperationLogs(filters?: {
  assetId?: string;
  intermediaryId?: string;
  intermediaryType?: IssuerTaskAssignment['intermediaryType'];
  assignmentId?: string;
}) {
  const logs = readLogs();
  if (!filters) return logs;
  return logs.filter((log) => {
    if (filters.assetId && log.assetId !== filters.assetId) return false;
    if (filters.intermediaryId && log.intermediaryId !== filters.intermediaryId) return false;
    if (filters.intermediaryType && log.intermediaryType !== filters.intermediaryType) return false;
    if (filters.assignmentId && log.assignmentId !== filters.assignmentId) return false;
    return true;
  });
}

export function appendTaskOperationLog(
  input: Omit<TaskOperationLog, 'id' | 'createdAt'>,
) {
  const logs = readLogs();
  const created: TaskOperationLog = {
    ...input,
    id: `task_op_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  };
  saveLogs([created, ...logs]);
  return created;
}

export function getTaskOperationLabel(operation: TaskOperationType) {
  return {
    assigned: '已指派',
    reminded: '已催办',
    updated_due_date: '已改期',
    withdrawn: '已撤回',
    started: '已开始',
    submitted: '已提交',
  }[operation];
}

export function getTaskOperationBadgeClass(operation: TaskOperationType) {
  return {
    assigned: 'bg-blue-100 text-blue-700',
    reminded: 'bg-amber-100 text-amber-700',
    updated_due_date: 'bg-violet-100 text-violet-700',
    withdrawn: 'bg-red-100 text-red-700',
    started: 'bg-cyan-100 text-cyan-700',
    submitted: 'bg-emerald-100 text-emerald-700',
  }[operation];
}
