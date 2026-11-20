'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

// NAV 更新记录
export interface NAVRecord {
  id: string;
  productId: string;
  productCode: string;
  nav: number;
  previousNav: number;
  changeRate: number; // 涨跌幅百分比
  navDate: string; // 净值日期
  updateTime: string; // 实际更新时间
  updatedBy: string; // 更新人
  note: string; // 备注
  type: 'manual' | 'auto'; // 手动/自动更新
  auditReportName?: string; // 对应审计报告文件名
  auditReportSize?: string; // 审计报告文件大小
  auditReportUploadedAt?: string; // 审计报告上传时间
}

export interface AuditReportMeta {
  name: string;
  size?: string;
  uploadedAt?: string;
}

// 产品 NAV 汇总
export interface ProductNAVSummary {
  productId: string;
  currentNAV: number;
  previousNAV: number;
  change24h: number; // 24h 涨跌幅
  lastUpdateDate: string;
  lastUpdateTime: string;
  navHistory: NAVRecord[];
}

interface NAVDataContextType {
  // 获取指定产品的 NAV 汇总
  getProductNAV: (productId: string) => ProductNAVSummary | null;
  // 获取所有产品的 NAV 汇总
  getAllNAVSummaries: () => ProductNAVSummary[];
  // 获取指定产品的 NAV 历史记录
  getNAVHistory: (productId: string) => NAVRecord[];
  // 更新 NAV
  updateNAV: (productId: string, nav: number, navDate: string, note: string, auditReport: AuditReportMeta) => void;
  // 初始化产品的 mock NAV 数据
  initializeMockData: () => void;
}

const NAVDataContext = createContext<NAVDataContextType | undefined>(undefined);

const NAV_STORAGE_KEY = 'rwa_platform_nav_data';

// 初始 mock NAV 数据
const INITIAL_NAV_DATA: ProductNAVSummary[] = [
  {
    productId: '1',
    currentNAV: 1.0234,
    previousNAV: 1.0222,
    change24h: 0.12,
    lastUpdateDate: '2026-05-22',
    lastUpdateTime: '2026-05-22 18:00:00',
    navHistory: [
      { id: 'nav-1-6', productId: '1', productCode: 'MMF-Global-USD', nav: 1.0234, previousNav: 1.0222, changeRate: 0.12, navDate: '2026-05-22', updateTime: '2026-05-22 18:00:00', updatedBy: '发行方管理员', note: '每日净值更新', type: 'auto' },
      { id: 'nav-1-5', productId: '1', productCode: 'MMF-Global-USD', nav: 1.0222, previousNav: 1.0215, changeRate: 0.07, navDate: '2026-05-21', updateTime: '2026-05-21 18:00:00', updatedBy: '发行方管理员', note: '每日净值更新', type: 'auto' },
      { id: 'nav-1-4', productId: '1', productCode: 'MMF-Global-USD', nav: 1.0215, previousNav: 1.0208, changeRate: 0.07, navDate: '2026-05-20', updateTime: '2026-05-20 18:00:00', updatedBy: '发行方管理员', note: '每日净值更新', type: 'auto' },
      { id: 'nav-1-3', productId: '1', productCode: 'MMF-Global-USD', nav: 1.0208, previousNav: 1.0198, changeRate: 0.10, navDate: '2026-05-19', updateTime: '2026-05-19 18:00:00', updatedBy: '发行方管理员', note: '每日净值更新', type: 'auto' },
      { id: 'nav-1-2', productId: '1', productCode: 'MMF-Global-USD', nav: 1.0198, previousNav: 1.0185, changeRate: 0.13, navDate: '2026-05-18', updateTime: '2026-05-18 18:00:00', updatedBy: '发行方管理员', note: '每日净值更新', type: 'auto' },
      { id: 'nav-1-1', productId: '1', productCode: 'MMF-Global-USD', nav: 1.0185, previousNav: 1.0000, changeRate: 1.85, navDate: '2026-05-17', updateTime: '2026-05-17 18:00:00', updatedBy: '发行方管理员', note: '初始净值', type: 'manual' },
    ],
  },
  {
    productId: '2',
    currentNAV: 0.9985,
    previousNAV: 1.0012,
    change24h: -0.27,
    lastUpdateDate: '2026-05-22',
    lastUpdateTime: '2026-05-22 18:00:00',
    navHistory: [
      { id: 'nav-2-4', productId: '2', productCode: 'ASF-Asia-USD', nav: 0.9985, previousNav: 1.0012, changeRate: -0.27, navDate: '2026-05-22', updateTime: '2026-05-22 18:00:00', updatedBy: '发行方管理员', note: '每日净值更新', type: 'auto' },
      { id: 'nav-2-3', productId: '2', productCode: 'ASF-Asia-USD', nav: 1.0012, previousNav: 1.0035, changeRate: -0.23, navDate: '2026-05-21', updateTime: '2026-05-21 18:00:00', updatedBy: '发行方管理员', note: '每日净值更新', type: 'auto' },
      { id: 'nav-2-2', productId: '2', productCode: 'ASF-Asia-USD', nav: 1.0035, previousNav: 1.0050, changeRate: -0.15, navDate: '2026-05-20', updateTime: '2026-05-20 18:00:00', updatedBy: '发行方管理员', note: '每日净值更新', type: 'auto' },
      { id: 'nav-2-1', productId: '2', productCode: 'ASF-Asia-USD', nav: 1.0050, previousNav: 1.0000, changeRate: 0.50, navDate: '2026-05-19', updateTime: '2026-05-19 18:00:00', updatedBy: '发行方管理员', note: '初始净值', type: 'manual' },
    ],
  },
  {
    productId: '3',
    currentNAV: 1.0567,
    previousNAV: 1.0523,
    change24h: 0.42,
    lastUpdateDate: '2026-05-22',
    lastUpdateTime: '2026-05-22 18:00:00',
    navHistory: [
      { id: 'nav-3-4', productId: '3', productCode: 'APE-Tech-APAC', nav: 1.0567, previousNav: 1.0523, changeRate: 0.42, navDate: '2026-05-22', updateTime: '2026-05-22 18:00:00', updatedBy: '发行方管理员', note: '每日净值更新', type: 'auto' },
      { id: 'nav-3-3', productId: '3', productCode: 'APE-Tech-APAC', nav: 1.0523, previousNav: 1.0489, changeRate: 0.32, navDate: '2026-05-21', updateTime: '2026-05-21 18:00:00', updatedBy: '发行方管理员', note: '每日净值更新', type: 'auto' },
      { id: 'nav-3-2', productId: '3', productCode: 'APE-Tech-APAC', nav: 1.0489, previousNav: 1.0455, changeRate: 0.33, navDate: '2026-05-20', updateTime: '2026-05-20 18:00:00', updatedBy: '发行方管理员', note: '每日净值更新', type: 'auto' },
      { id: 'nav-3-1', productId: '3', productCode: 'APE-Tech-APAC', nav: 1.0455, previousNav: 1.0000, changeRate: 4.55, navDate: '2026-05-19', updateTime: '2026-05-19 18:00:00', updatedBy: '发行方管理员', note: '初始净值', type: 'manual' },
    ],
  },
  {
    productId: '4',
    currentNAV: 1.1200,
    previousNAV: 1.1155,
    change24h: 0.40,
    lastUpdateDate: '2026-05-22',
    lastUpdateTime: '2026-05-22 18:00:00',
    navHistory: [
      { id: 'nav-4-4', productId: '4', productCode: 'CE-Global-RE', nav: 1.1200, previousNav: 1.1155, changeRate: 0.40, navDate: '2026-05-22', updateTime: '2026-05-22 18:00:00', updatedBy: '发行方管理员', note: '每月净值更新', type: 'manual', auditReportName: '2026-05-22_NAV审计复核报告.pdf', auditReportSize: '2.4 MB', auditReportUploadedAt: '2026-05-22 17:30:00' },
      { id: 'nav-4-3', productId: '4', productCode: 'CE-Global-RE', nav: 1.1155, previousNav: 1.1080, changeRate: 0.68, navDate: '2026-04-22', updateTime: '2026-04-22 18:00:00', updatedBy: '发行方管理员', note: '每月净值更新', type: 'manual', auditReportName: '2026-04-22_NAV审计复核报告.pdf', auditReportSize: '2.1 MB', auditReportUploadedAt: '2026-04-22 16:40:00' },
      { id: 'nav-4-2', productId: '4', productCode: 'CE-Global-RE', nav: 1.1080, previousNav: 1.0990, changeRate: 0.82, navDate: '2026-03-22', updateTime: '2026-03-22 18:00:00', updatedBy: '发行方管理员', note: '每月净值更新', type: 'manual', auditReportName: '2026-03-22_NAV审计复核报告.pdf', auditReportSize: '1.9 MB', auditReportUploadedAt: '2026-03-22 15:20:00' },
      { id: 'nav-4-1', productId: '4', productCode: 'CE-Global-RE', nav: 1.0990, previousNav: 1.0000, changeRate: 9.90, navDate: '2026-02-22', updateTime: '2026-02-22 18:00:00', updatedBy: '发行方管理员', note: '初始净值', type: 'manual', auditReportName: '初始估值审计报告.pdf', auditReportSize: '3.2 MB', auditReportUploadedAt: '2026-02-22 11:10:00' },
    ],
  },
  {
    productId: '5',
    currentNAV: 1.0350,
    previousNAV: 1.0338,
    change24h: 0.12,
    lastUpdateDate: '2026-05-22',
    lastUpdateTime: '2026-05-22 18:00:00',
    navHistory: [
      { id: 'nav-5-4', productId: '5', productCode: 'AIE-ETF-Global', nav: 1.0350, previousNav: 1.0338, changeRate: 0.12, navDate: '2026-05-22', updateTime: '2026-05-22 18:00:00', updatedBy: '发行方管理员', note: '每日净值更新', type: 'auto' },
      { id: 'nav-5-3', productId: '5', productCode: 'AIE-ETF-Global', nav: 1.0338, previousNav: 1.0325, changeRate: 0.13, navDate: '2026-05-21', updateTime: '2026-05-21 18:00:00', updatedBy: '发行方管理员', note: '每日净值更新', type: 'auto' },
      { id: 'nav-5-2', productId: '5', productCode: 'AIE-ETF-Global', nav: 1.0325, previousNav: 1.0310, changeRate: 0.15, navDate: '2026-05-20', updateTime: '2026-05-20 18:00:00', updatedBy: '发行方管理员', note: '每日净值更新', type: 'auto' },
      { id: 'nav-5-1', productId: '5', productCode: 'AIE-ETF-Global', nav: 1.0310, previousNav: 1.0000, changeRate: 3.10, navDate: '2026-05-19', updateTime: '2026-05-19 18:00:00', updatedBy: '发行方管理员', note: '初始净值', type: 'manual' },
    ],
  },
  {
    productId: '6',
    currentNAV: 0.9850,
    previousNAV: 0.9875,
    change24h: -0.25,
    lastUpdateDate: '2026-05-22',
    lastUpdateTime: '2026-05-22 18:00:00',
    navHistory: [
      { id: 'nav-6-4', productId: '6', productCode: 'FL-Auto-Asia', nav: 0.9850, previousNav: 0.9875, changeRate: -0.25, navDate: '2026-05-22', updateTime: '2026-05-22 18:00:00', updatedBy: '发行方管理员', note: '每周净值更新', type: 'manual', auditReportName: '2026W21_融资租赁资产审计复核.pdf', auditReportSize: '1.6 MB', auditReportUploadedAt: '2026-05-22 17:10:00' },
      { id: 'nav-6-3', productId: '6', productCode: 'FL-Auto-Asia', nav: 0.9875, previousNav: 0.9900, changeRate: -0.25, navDate: '2026-05-15', updateTime: '2026-05-15 18:00:00', updatedBy: '发行方管理员', note: '每周净值更新', type: 'manual', auditReportName: '2026W20_融资租赁资产审计复核.pdf', auditReportSize: '1.6 MB', auditReportUploadedAt: '2026-05-15 16:55:00' },
      { id: 'nav-6-2', productId: '6', productCode: 'FL-Auto-Asia', nav: 0.9900, previousNav: 0.9920, changeRate: -0.20, navDate: '2026-05-08', updateTime: '2026-05-08 18:00:00', updatedBy: '发行方管理员', note: '每周净值更新', type: 'manual', auditReportName: '2026W19_融资租赁资产审计复核.pdf', auditReportSize: '1.5 MB', auditReportUploadedAt: '2026-05-08 16:40:00' },
      { id: 'nav-6-1', productId: '6', productCode: 'FL-Auto-Asia', nav: 0.9920, previousNav: 1.0000, changeRate: -0.80, navDate: '2026-05-01', updateTime: '2026-05-01 18:00:00', updatedBy: '发行方管理员', note: '初始净值', type: 'manual', auditReportName: '初始估值审计报告.pdf', auditReportSize: '2.8 MB', auditReportUploadedAt: '2026-05-01 15:30:00' },
    ],
  },
  {
    productId: '7',
    currentNAV: 1.2500,
    previousNAV: 1.2300,
    change24h: 1.63,
    lastUpdateDate: '2026-05-22',
    lastUpdateTime: '2026-05-22 18:00:00',
    navHistory: [
      { id: 'nav-7-3', productId: '7', productCode: 'PCE-StarsTech', nav: 1.2500, previousNav: 1.2300, changeRate: 1.63, navDate: '2026-05-22', updateTime: '2026-05-22 18:00:00', updatedBy: '发行方管理员', note: '季度估值更新', type: 'manual', auditReportName: '2026Q2_私募股权估值审计报告.pdf', auditReportSize: '4.6 MB', auditReportUploadedAt: '2026-05-22 14:20:00' },
      { id: 'nav-7-2', productId: '7', productCode: 'PCE-StarsTech', nav: 1.2300, previousNav: 1.2000, changeRate: 2.50, navDate: '2026-02-22', updateTime: '2026-02-22 18:00:00', updatedBy: '发行方管理员', note: '季度估值更新', type: 'manual', auditReportName: '2026Q1_私募股权估值审计报告.pdf', auditReportSize: '4.3 MB', auditReportUploadedAt: '2026-02-22 13:35:00' },
      { id: 'nav-7-1', productId: '7', productCode: 'PCE-StarsTech', nav: 1.2000, previousNav: 1.0000, changeRate: 20.00, navDate: '2025-11-22', updateTime: '2025-11-22 18:00:00', updatedBy: '发行方管理员', note: '初始净值', type: 'manual', auditReportName: '初始估值审计报告.pdf', auditReportSize: '5.1 MB', auditReportUploadedAt: '2025-11-22 12:10:00' },
    ],
  },
  {
    productId: '8',
    currentNAV: 1.0800,
    previousNAV: 1.0750,
    change24h: 0.47,
    lastUpdateDate: '2026-05-22',
    lastUpdateTime: '2026-05-22 18:00:00',
    navHistory: [
      { id: 'nav-8-3', productId: '8', productCode: 'PFE-Dingsheng', nav: 1.0800, previousNav: 1.0750, changeRate: 0.47, navDate: '2026-05-22', updateTime: '2026-05-22 18:00:00', updatedBy: '发行方管理员', note: '每月净值更新', type: 'manual', auditReportName: '2026-05_固定收益资产审计报告.pdf', auditReportSize: '2.7 MB', auditReportUploadedAt: '2026-05-22 15:10:00' },
      { id: 'nav-8-2', productId: '8', productCode: 'PFE-Dingsheng', nav: 1.0750, previousNav: 1.0680, changeRate: 0.66, navDate: '2026-04-22', updateTime: '2026-04-22 18:00:00', updatedBy: '发行方管理员', note: '每月净值更新', type: 'manual', auditReportName: '2026-04_固定收益资产审计报告.pdf', auditReportSize: '2.5 MB', auditReportUploadedAt: '2026-04-22 14:40:00' },
      { id: 'nav-8-1', productId: '8', productCode: 'PFE-Dingsheng', nav: 1.0680, previousNav: 1.0000, changeRate: 6.80, navDate: '2026-03-22', updateTime: '2026-03-22 18:00:00', updatedBy: '发行方管理员', note: '初始净值', type: 'manual', auditReportName: '初始估值审计报告.pdf', auditReportSize: '2.9 MB', auditReportUploadedAt: '2026-03-22 11:50:00' },
    ],
  },
];

export function NAVDataProvider({ children }: { children: React.ReactNode }) {
  const [navData, setNavData] = useState<Map<string, ProductNAVSummary>>(new Map());
  const [initialized, setInitialized] = useState(false);

  // 持久化到 localStorage
  const saveToStorage = useCallback((map: Map<string, ProductNAVSummary>) => {
    if (typeof window === 'undefined') return;
    const arr = Array.from(map.values());
    localStorage.setItem(NAV_STORAGE_KEY, JSON.stringify(arr));
  }, []);

  const initializeFromMock = useCallback(() => {
    const map = new Map(INITIAL_NAV_DATA.map(s => [s.productId, s]));
    setNavData(map);
    saveToStorage(map);
  }, [saveToStorage]);

  // 初始化：从 localStorage 读取，没有则用 mock 数据
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = localStorage.getItem(NAV_STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as ProductNAVSummary[];
        const map = new Map(parsed.map(s => [s.productId, s]));
        setNavData(map);
      } catch {
        initializeFromMock();
      }
    } else {
      initializeFromMock();
    }
    setInitialized(true);
  }, [initializeFromMock]);

  const getProductNAV = useCallback((productId: string): ProductNAVSummary | null => {
    return navData.get(productId) || null;
  }, [navData]);

  const getAllNAVSummaries = useCallback((): ProductNAVSummary[] => {
    return Array.from(navData.values());
  }, [navData]);

  const getNAVHistory = useCallback((productId: string): NAVRecord[] => {
    return navData.get(productId)?.navHistory || [];
  }, [navData]);

  const updateNAV = useCallback((productId: string, nav: number, navDate: string, note: string, auditReport: AuditReportMeta) => {
    setNavData(prev => {
      const newMap = new Map(prev);
      const existing = newMap.get(productId);
      const now = new Date().toISOString().replace('T', ' ').substring(0, 19);
      const previousNav = existing?.currentNAV || 1.0;
      const changeRate = ((nav - previousNav) / previousNav) * 100;
      const productCode = existing?.navHistory?.[0]?.productCode || `RWA-${productId}`;

      const newRecord: NAVRecord = {
        id: `nav-${productId}-${Date.now()}`,
        productId,
        productCode,
        nav,
        previousNav,
        changeRate: Math.round(changeRate * 100) / 100,
        navDate,
        updateTime: now,
        updatedBy: '当前发行方管理员',
        note,
        type: 'manual',
        auditReportName: auditReport.name,
        auditReportSize: auditReport.size,
        auditReportUploadedAt: auditReport.uploadedAt || now,
      };

      const summary: ProductNAVSummary = {
        productId,
        currentNAV: nav,
        previousNAV: previousNav,
        change24h: Math.round(changeRate * 100) / 100,
        lastUpdateDate: navDate,
        lastUpdateTime: now,
        navHistory: [newRecord, ...(existing?.navHistory || [])],
      };

      newMap.set(productId, summary);
      saveToStorage(newMap);
      return newMap;
    });
  }, [saveToStorage]);

  const initializeMockData = useCallback(() => {
    initializeFromMock();
  }, [initializeFromMock]);

  // 注意：不能在 SSR 阶段因未初始化而 return null——useEffect 不在服务端执行，
  // 这会让整棵应用树的服务端渲染输出为空（所有页面 404/白屏）。
  // SSR 时 navData 为空 Map，消费方已做 null 兜底回落到自身数据；客户端挂载后由上方 effect 填充。
  return (
    <NAVDataContext.Provider value={{ getProductNAV, getAllNAVSummaries, getNAVHistory, updateNAV, initializeMockData }}>
      {children}
    </NAVDataContext.Provider>
  );
}

export function useNAVData() {
  const context = useContext(NAVDataContext);
  if (context === undefined) {
    throw new Error('useNAVData must be used within a NAVDataProvider');
  }
  return context;
}
