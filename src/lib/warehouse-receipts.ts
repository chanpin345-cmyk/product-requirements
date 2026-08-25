'use client';

/**
 * 仓单（Warehouse Receipt）数据层
 * 《异类资产发行（仓单代币化）实施方案》—— 汇银无锡仓联合登录 + 整仓代币化（1 仓单 = 1 代币）
 * 仓单由汇银线下打包核定（允许质押的货品及数量），发行方线上仅选择仓单 + 填写钱包地址。
 */

export interface WarehouseReceiptItem {
  /** 项目目录（商品名称） */
  itemName: string;
  /** 规格型号 */
  spec: string;
  /** 效期（到期日） */
  expiryDate: string;
  /** 数量 */
  quantity: number;
  /** 单位 */
  unit: string;
  /** 报关单价（元） */
  unitPrice: number;
  /** 小计（数量 × 单价） */
  subtotal: number;
  /**
   * 价值占比（%·仓单总价值 = 100%）。铸币时按报关价核定，整个仓单生命周期内保持不变；
   * 指定品类的数量 → 价值占比 → 代币数量均以此映射。
   * 例：A 占 30%（100 件）→ 单件占比 0.3%/件。
   */
  valueShare: number;
}

export type WarehouseReceiptStatus =
  | 'available' // 可代币化（未铸币）
  | 'pending_deployment' // 已提交铸币申请 · 待合约技术机构部署
  | 'deploying' // 合约部署中（铸币环节不锁仓）
  | 'minted' // 已铸币（代币已生成）
  | 'delivered_to_issuer' // 代币已交付发行方
  | 'pledged' // 质押中（锁仓仅发生在质押期间）
  | 'redeemed' // 已解质押（赎回，货权已释放）
  | 'burned' // 已销毁
  | 'held_by_huiyin'; // 到期未赎回 · 货权归汇银

export interface WarehouseReceipt {
  id: string;
  /** 仓单编号 */
  receiptNo: string;
  /** 仓单名称 */
  name: string;
  /** 所属仓库（汇银无锡仓） */
  warehouse: string;
  /** 归属商户（联合登录的发行方） */
  ownerCompany: string;
  /** 仓单明细（汇银线下打包核定） */
  items: WarehouseReceiptItem[];
  /** 仓单总价值（报关价合计，元） */
  totalValue: number;
  /** 打包日期（汇银线下打包） */
  packagedAt: string;
  /** 状态 */
  status: WarehouseReceiptStatus;
}

export const WAREHOUSE_RECEIPT_STATUS_LABELS: Record<WarehouseReceiptStatus, string> = {
  available: '可代币化',
  pending_deployment: '待部署',
  deploying: '部署中',
  minted: '已铸币',
  delivered_to_issuer: '已交付',
  pledged: '质押中',
  redeemed: '已解质押',
  burned: '已销毁',
  held_by_huiyin: '货权归汇银',
};

/** 演示仓单（汇银无锡仓 · 无锡仓商户） */
export const WAREHOUSE_RECEIPTS: WarehouseReceipt[] = [
  {
    id: 'whr_001',
    receiptNo: 'WHX-WHR-2026-001',
    name: '服装类存货仓单（第一批）',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '男式羽绒服', spec: '黑色 L 码', expiryDate: '2028-06-30', quantity: 60, unit: '件', unitPrice: 500, subtotal: 30000, valueShare: 83.33 },
      { itemName: '运动鞋', spec: '白色 42 码', expiryDate: '2028-03-31', quantity: 20, unit: '双', unitPrice: 300, subtotal: 6000, valueShare: 16.67 },
    ],
    totalValue: 36000,
    packagedAt: '2026-08-10',
    status: 'available',
  },
  {
    id: 'whr_002',
    receiptNo: 'WHX-WHR-2026-002',
    name: '日用百货仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '洗衣液', spec: '2kg 装', expiryDate: '2027-12-31', quantity: 800, unit: '瓶', unitPrice: 25, subtotal: 20000, valueShare: 52.63 },
      { itemName: '纸巾', spec: '家庭装 20 卷', expiryDate: '2028-01-31', quantity: 600, unit: '提', unitPrice: 30, subtotal: 18000, valueShare: 47.37 },
    ],
    totalValue: 38000,
    packagedAt: '2026-08-12',
    status: 'available',
  },
  {
    id: 'whr_003',
    receiptNo: 'WHX-WHR-2026-003',
    name: '小家电仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '电风扇', spec: '落地式 3 档', expiryDate: '2029-05-31', quantity: 150, unit: '台', unitPrice: 180, subtotal: 27000, valueShare: 60 },
      { itemName: '电水壶', spec: '1.5L 不锈钢', expiryDate: '2029-05-31', quantity: 200, unit: '个', unitPrice: 90, subtotal: 18000, valueShare: 40 },
    ],
    totalValue: 45000,
    packagedAt: '2026-08-15',
    status: 'available',
  },
  {
    id: 'whr_004',
    receiptNo: 'WHX-WHR-2026-004',
    name: '食品类仓单（到期处置演示）',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '进口橄榄油', spec: '750ml 礼盒', expiryDate: '2027-09-30', quantity: 120, unit: '瓶', unitPrice: 150, subtotal: 18000, valueShare: 56.25 },
      { itemName: '坚果礼盒', spec: '1.5kg 混装', expiryDate: '2027-06-30', quantity: 140, unit: '盒', unitPrice: 100, subtotal: 14000, valueShare: 43.75 },
    ],
    totalValue: 32000,
    packagedAt: '2026-02-01',
    status: 'available',
  },
  {
    id: 'whr_005',
    receiptNo: 'WHX-WHR-2026-005',
    name: '纺织面料仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '精梳棉面料', spec: '120g/㎡ 卷装', expiryDate: '2030-12-31', quantity: 300, unit: '卷', unitPrice: 200, subtotal: 60000, valueShare: 66.67 },
      { itemName: '涤纶里布', spec: '68D 卷装', expiryDate: '2030-12-31', quantity: 400, unit: '卷', unitPrice: 75, subtotal: 30000, valueShare: 33.33 },
    ],
    totalValue: 90000,
    packagedAt: '2026-08-18',
    status: 'available',
  },
  {
    id: 'whr_006',
    receiptNo: 'WHX-WHR-2026-006',
    name: '五金工具仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '电动扳手', spec: '20V 锂电套装', expiryDate: '2031-03-31', quantity: 80, unit: '套', unitPrice: 450, subtotal: 36000, valueShare: 60 },
      { itemName: '手动工具组套', spec: '58 件家用', expiryDate: '2031-03-31', quantity: 120, unit: '套', unitPrice: 200, subtotal: 24000, valueShare: 40 },
    ],
    totalValue: 60000,
    packagedAt: '2026-08-20',
    status: 'available',
  },
  {
    id: 'whr_007',
    receiptNo: 'WHX-WHR-2026-007',
    name: '服装辅料仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '定制纽扣', spec: '树脂 18mm', expiryDate: '2030-06-30', quantity: 2000, unit: '粒', unitPrice: 1.5, subtotal: 3000, valueShare: 50 },
      { itemName: '拉链', spec: '尼龙 60cm', expiryDate: '2030-06-30', quantity: 1000, unit: '条', unitPrice: 3, subtotal: 3000, valueShare: 50 },
    ],
    totalValue: 6000,
    packagedAt: '2026-08-22',
    status: 'available',
  },
];

export function getReceiptById(id: string): WarehouseReceipt | undefined {
  return WAREHOUSE_RECEIPTS.find((r) => r.id === id || r.receiptNo === id);
}

export function formatReceiptValue(value: number): string {
  return `¥${value.toLocaleString('zh-CN')}`;
}

/* ============ 价值占比 ↔ 代币数量映射（铸币时核定，生命周期内不变） ============ */

/** 单件价值占比（%/件）：品类 valueShare ÷ 品类数量。例：A 占 30% 共 100 件 → 0.3%/件 */
export function getUnitValueShare(item: WarehouseReceiptItem): number {
  if (item.quantity <= 0) return 0;
  return item.valueShare / item.quantity;
}

/** 指定品类+数量 → 价值占比合计（%）。例：A 品类 20 件 → 0.3×20 = 6% */
export function calcValueShareOfSelection(
  receipt: WarehouseReceipt,
  selections: { itemName: string; quantity: number }[],
): number {
  return selections.reduce((sum, sel) => {
    const item = receipt.items.find((i) => i.itemName === sel.itemName);
    if (!item || sel.quantity <= 0) return sum;
    return sum + getUnitValueShare(item) * sel.quantity;
  }, 0);
}

/**
 * 指定品类+数量 → 对应代币数量（价值占比 × 总代币数，1 仓单 = 1 代币）。
 * 例：A 品类 20 件（占比 6%）→ 0.06 个代币；B 品类 500 个（25%）+ C 1000 个（2%）→ 0.27 个代币。
 */
export function calcTokenAmountOfSelection(
  receipt: WarehouseReceipt,
  selections: { itemName: string; quantity: number }[],
): number {
  return calcValueShareOfSelection(receipt, selections) / 100;
}

/** 指定品类+数量 → 对应价值（元，按报关单价） */
export function calcValueOfSelection(
  selections: { itemName: string; quantity: number; unitPrice: number }[],
): number {
  return selections.reduce((sum, s) => sum + s.unitPrice * s.quantity, 0);
}

/** 格式化代币数量：保留 4 位小数（支持 0.23 个这类小数代币份额） */
export function formatTokenAmount(amount: number): string {
  return amount.toFixed(4).replace(/\.?0+$/, '') || '0';
}

