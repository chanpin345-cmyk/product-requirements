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
  /** 报关价总估值（数量 × 报关单价） */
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
  | 'mint_failed' // 铸币失败（任务关闭，仓单随时可用）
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
  mint_failed: '铸币失败（可重新申请）',
  delivered_to_issuer: '已交付',
  pledged: '质押中',
  redeemed: '已解质押',
  burned: '已销毁',
  held_by_huiyin: '货权归汇银',
};

/** 演示仓单（汇银无锡仓 · 无锡仓商户） */
export const WAREHOUSE_RECEIPTS: WarehouseReceipt[] = [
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
    id: 'whr_008',
    receiptNo: 'WHX-WHR-2026-008',
    name: '家纺床品仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '全棉四件套', spec: '1.8m 床单件套', expiryDate: '2028-09-30', quantity: 200, unit: '套', unitPrice: 260, subtotal: 52000, valueShare: 52 },
      { itemName: '蚕丝被', spec: '2.0m 冬被', expiryDate: '2028-09-30', quantity: 100, unit: '床', unitPrice: 480, subtotal: 48000, valueShare: 48 },
    ],
    totalValue: 100000,
    packagedAt: '2026-08-24',
    status: 'pledged',
  },
  {
    id: 'whr_009',
    receiptNo: 'WHX-WHR-2026-009',
    name: '电子数码仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '智能手表', spec: '运动款 44mm', expiryDate: '2028-12-31', quantity: 300, unit: '只', unitPrice: 320, subtotal: 96000, valueShare: 60 },
      { itemName: '蓝牙耳机', spec: 'ANC 降噪款', expiryDate: '2028-12-31', quantity: 500, unit: '副', unitPrice: 80, subtotal: 40000, valueShare: 40 },
    ],
    totalValue: 136000,
    packagedAt: '2026-08-24',
    status: 'pledged',
  },
  {
    id: 'whr_010',
    receiptNo: 'WHX-WHR-2026-010',
    name: '电工五金仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '交流接触器', spec: '380V 40A', expiryDate: '2028-11-30', quantity: 300, unit: '台', unitPrice: 86, subtotal: 25800, valueShare: 52 },
      { itemName: '小型断路器', spec: '2P 32A', expiryDate: '2028-11-30', quantity: 500, unit: '台', unitPrice: 48, subtotal: 24000, valueShare: 48 },
    ],
    totalValue: 49800,
    packagedAt: '2026-08-18',
    status: 'deploying',
  },
  {
    id: 'whr_011',
    receiptNo: 'WHX-WHR-2026-011',
    name: '数码配件仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '移动电源', spec: '20000mAh', expiryDate: '2028-12-31', quantity: 200, unit: '个', unitPrice: 129, subtotal: 25800, valueShare: 52 },
      { itemName: '快充数据线', spec: 'USB-C 60W', expiryDate: '2028-12-31', quantity: 1000, unit: '条', unitPrice: 12, subtotal: 12000, valueShare: 48 },
    ],
    totalValue: 37800,
    packagedAt: '2026-08-15',
    status: 'minted',
  },
  {
    id: 'whr_012',
    receiptNo: 'WHX-WHR-2026-012',
    name: '陶瓷餐具仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '骨瓷碗具', spec: '6 件套', expiryDate: '2030-06-30', quantity: 150, unit: '套', unitPrice: 96, subtotal: 14400, valueShare: 60 },
      { itemName: '陶瓷马克杯', spec: '400ml', expiryDate: '2030-06-30', quantity: 500, unit: '只', unitPrice: 12, subtotal: 6000, valueShare: 40 },
    ],
    totalValue: 20400,
    packagedAt: '2026-08-20',
    status: 'available',
  },
  {
    id: 'whr_013',
    receiptNo: 'WHX-WHR-2026-013',
    name: '文具办公仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: 'A4 复印纸', spec: '80g 500 张', expiryDate: '2028-10-31', quantity: 400, unit: '箱', unitPrice: 46, subtotal: 18400, valueShare: 46 },
      { itemName: '中性笔', spec: '0.5mm 12 支装', expiryDate: '2028-10-31', quantity: 1200, unit: '盒', unitPrice: 18, subtotal: 21600, valueShare: 54 },
    ],
    totalValue: 40000,
    packagedAt: '2026-08-08',
    status: 'redeemed',
  },
  {
    id: 'whr_014',
    receiptNo: 'WHX-WHR-2026-014',
    name: '清洁日化仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '洗衣液', spec: '5L 深层洁净', expiryDate: '2028-09-30', quantity: 400, unit: '桶', unitPrice: 26, subtotal: 10400, valueShare: 52 },
      { itemName: '洗洁精', spec: '1.5kg 柠檬', expiryDate: '2028-09-30', quantity: 600, unit: '瓶', unitPrice: 16, subtotal: 9600, valueShare: 48 },
    ],
    totalValue: 20000,
    packagedAt: '2026-08-12',
    status: 'burned',
  },
  {
    id: 'whr_015',
    receiptNo: 'WHX-WHR-2026-015',
    name: '户外运动仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '野营帐篷', spec: '双人自动速开', expiryDate: '2028-08-31', quantity: 150, unit: '套', unitPrice: 180, subtotal: 27000, valueShare: 54 },
      { itemName: '折叠椅', spec: '户外便携', expiryDate: '2028-08-31', quantity: 500, unit: '把', unitPrice: 46, subtotal: 23000, valueShare: 46 },
    ],
    totalValue: 50000,
    packagedAt: '2026-08-05',
    status: 'pledged',
  },
  {
    id: 'whr_016',
    receiptNo: 'WHX-WHR-2026-016',
    name: '个人护理仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '电动牙刷', spec: '声波 智能款', expiryDate: '2028-10-31', quantity: 400, unit: '支', unitPrice: 65, subtotal: 26000, valueShare: 52 },
      { itemName: '洁面乳', spec: '氨基酸 150ml', expiryDate: '2028-10-31', quantity: 800, unit: '瓶', unitPrice: 30, subtotal: 24000, valueShare: 48 },
    ],
    totalValue: 50000,
    packagedAt: '2026-08-22',
    status: 'pledged',
  },
  {
    id: 'whr_017',
    receiptNo: 'WHX-WHR-2026-017',
    name: '家居用品仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '保温杯', spec: '316 不锈钢 500ml', expiryDate: '2028-11-30', quantity: 600, unit: '个', unitPrice: 49, subtotal: 29400, valueShare: 49 },
      { itemName: '纯棉四件套', spec: '1.8m 印花', expiryDate: '2028-11-30', quantity: 200, unit: '套', unitPrice: 255, subtotal: 51000, valueShare: 51 },
    ],
    totalValue: 80400,
    packagedAt: '2026-08-11',
    status: 'pledged',
  },
  {
    id: 'whr_018',
    receiptNo: 'WHX-WHR-2026-018',
    name: '干货粮油仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '五常大米', spec: '5kg 真空装', expiryDate: '2028-04-30', quantity: 400, unit: '袋', unitPrice: 38, subtotal: 15200, valueShare: 49 },
      { itemName: '花生调和油', spec: '5L 桶装', expiryDate: '2028-04-30', quantity: 250, unit: '桶', unitPrice: 64, subtotal: 16000, valueShare: 51 },
    ],
    totalValue: 31200,
    packagedAt: '2026-07-30',
    status: 'held_by_huiyin',
  },
  {
    id: 'whr_019',
    receiptNo: 'WHX-WHR-2026-019',
    name: '调味品仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '生抽酱油', spec: '1.9L 瓶装', expiryDate: '2028-02-28', quantity: 400, unit: '瓶', unitPrice: 18, subtotal: 7200, valueShare: 60 },
      { itemName: '蚝油', spec: '700g 瓶装', expiryDate: '2028-02-28', quantity: 300, unit: '瓶', unitPrice: 16, subtotal: 4800, valueShare: 40 },
    ],
    totalValue: 12000,
    packagedAt: '2026-08-01',
    status: 'held_by_huiyin',
  },
  {
    id: 'whr_020',
    receiptNo: 'WHX-WHR-2026-020',
    name: '母婴用品仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '婴儿纸尿裤', spec: 'XL 码 52 片', expiryDate: '2028-01-31', quantity: 400, unit: '包', unitPrice: 45, subtotal: 18000, valueShare: 60 },
      { itemName: '婴儿湿巾', spec: '80 抽 手口可用', expiryDate: '2028-01-31', quantity: 800, unit: '提', unitPrice: 10, subtotal: 8000, valueShare: 40 },
    ],
    totalValue: 26000,
    packagedAt: '2026-08-20',
    status: 'pledged',
  },
  {
    id: 'whr_021',
    receiptNo: 'WHX-WHR-2026-021',
    name: '酒水饮料仓单',
    warehouse: '汇银无锡仓',
    ownerCompany: '无锡仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '精酿啤酒', spec: '500ml×24 箱', expiryDate: '2028-03-31', quantity: 300, unit: '箱', unitPrice: 82, subtotal: 24600, valueShare: 60 },
      { itemName: '矿泉水', spec: '550ml×24 箱', expiryDate: '2028-03-31', quantity: 600, unit: '箱', unitPrice: 27, subtotal: 16200, valueShare: 40 },
    ],
    totalValue: 40800,
    packagedAt: '2026-08-19',
    status: 'pledged',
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

