'use client';

import { useEffect, useState } from 'react';

/**
 * 仓单代币化 · 发行方企业信息数据层
 * 用户经汇银无锡仓第三方联合登录后，需先完善企业信息才能发起铸币申请 / 质押 / 解质押 / 销毁：
 * ① 企业名称 ② 企业编码（统一社会信用代码） ③ 企业证照上传。
 * 仿 pledge-pool-config 模式：localStorage 持久化 + 自定义事件跨页面广播。
 */

export interface WarehouseIssuerEnterpriseProfile {
  /** 企业名称 */
  companyName: string;
  /** 企业编码（统一社会信用代码，18 位） */
  companyCode: string;
  /** 企业证照（模拟上传：文件名 + 大小） */
  certificate: {
    fileName: string;
    size?: number;
    uploadedAt: string;
  };
  /** 提交完善的时间 */
  completedAt: string;
}

const STORAGE_KEY = 'starrysea_warehouse_issuer_profile';
const EVENT = 'starrysea-warehouse-issuer-profile-changed';

/** 统一社会信用代码格式：18 位（数字 + 大写字母，不含 I/O/Z/S/V） */
const USCC_REGEX = /^[0-9A-HJ-NPQRTUWXY]{18}$/;

/** 读取当前企业信息（未完善返回 null） */
export function getWarehouseIssuerProfile(): WarehouseIssuerEnterpriseProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WarehouseIssuerEnterpriseProfile;
    return parsed && typeof parsed.companyName === 'string' ? parsed : null;
  } catch {
    return null;
  }
}

/** 是否已完成企业信息完善（三项齐全） */
export function hasWarehouseIssuerProfile(): boolean {
  const p = getWarehouseIssuerProfile();
  return Boolean(p && p.companyName.trim() && p.companyCode.trim() && p.certificate?.fileName?.trim());
}

/** 保存企业信息（三项校验通过后调用） */
export function saveWarehouseIssuerProfile(input: Omit<WarehouseIssuerEnterpriseProfile, 'completedAt'>): WarehouseIssuerEnterpriseProfile {
  const record: WarehouseIssuerEnterpriseProfile = {
    ...input,
    certificate: { ...input.certificate, uploadedAt: new Date().toISOString() },
    completedAt: new Date().toISOString(),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { updatedAt: record.completedAt } }));
  return record;
}

/** 清除企业信息（演示重置用） */
export function resetWarehouseIssuerProfile() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { updatedAt: new Date().toISOString() } }));
}

/** 统一社会信用代码格式校验（18 位 + 校验位规则简化版） */
export function isValidCompanyCode(code: string): boolean {
  return USCC_REGEX.test(code.trim().toUpperCase());
}

/** 跨页面信号 hook：企业信息变化时触发重渲染 */
export function useWarehouseIssuerProfileSignal(): number {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const handle = () => setVersion((v) => v + 1);
    window.addEventListener(EVENT, handle);
    window.addEventListener('storage', handle);
    return () => {
      window.removeEventListener(EVENT, handle);
      window.removeEventListener('storage', handle);
    };
  }, []);
  return version;
}
