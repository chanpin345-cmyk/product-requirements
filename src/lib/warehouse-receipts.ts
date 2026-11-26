'use client';

/**
 * 仓单（Warehouse Receipt）数据层
 * 《异类资产发行（仓单凭证数字化）实施方案》—— 金融机构南通仓联合登录 + 整仓数字化（1 仓单 = 1 数字凭证）
 * 仓单由金融机构线下打包核定（允许质押的货品及数量），发行方线上仅选择仓单 + 填写钱包地址。
 */

export interface WarehouseReceiptItem {
  /** 项目目录（商品名称） */
  itemName: string;
  /** 规格型号 */
  spec: string;
  /** 生产批次号（仓库 WMS 出库/锁仓按批次管理） */
  batchNo?: string;
  /** 效期（到期日） */
  expiryDate: string;
  /** 数量 */
  quantity: number;
  /** 单位 */
  unit: string;
  /** 报关单价（USDC 计价） */
  unitPrice: number;
  /** 报关价总估值（数量 × 报关单价） */
  subtotal: number;
  /**
   * 价值占比（%·仓单总价值 = 100%）。创建时按报关价核定，整个仓单生命周期内保持不变；
   * 指定品类的数量 → 价值占比 → 数字凭证数量均以此映射。
   * 例：A 占 30%（100 件）→ 单件占比 0.3%/件。
   */
  valueShare: number;
}

export type WarehouseReceiptStatus =
  | 'available' // 可数字化（未创建）
  | 'pending_deployment' // 已提交数字凭证创建申请 · 待合约技术机构部署
  | 'deploying' // 合约部署中（创建环节不锁仓）
  | 'minted' // 已创建（数字凭证已生成）
  | 'mint_failed' // 创建失败（任务关闭，仓单随时可用）
  | 'delivered_to_issuer' // 数字凭证已交付发行方
  | 'pledged' // 质押中（锁仓仅发生在质押期间）
  | 'redeemed' // 已解质押（赎回，货权已释放）
  | 'burned' // 已销毁
  | 'held_by_huiyin'; // 到期未赎回 · 货权归金融机构

export interface WarehouseReceipt {
  id: string;
  /** 仓单编号 */
  receiptNo: string;
  /** 仓单名称 */
  name: string;
  /** 所属保税仓（金融机构南通仓） */
  warehouse: string;
  /** 归属商户（联合登录的发行方） */
  ownerCompany: string;
  /** 仓单明细（金融机构线下打包核定） */
  items: WarehouseReceiptItem[];
  /** 仓单总价值（报关价合计，元） */
  totalValue: number;
  /** 打包日期（金融机构线下打包） */
  packagedAt: string;
  /** 状态 */
  status: WarehouseReceiptStatus;
}

export const WAREHOUSE_RECEIPT_STATUS_LABELS: Record<WarehouseReceiptStatus, string> = {
  available: '可数字化',
  pending_deployment: '待部署',
  deploying: '部署中',
  minted: '已创建',
  mint_failed: '创建失败（可重新申请）',
  delivered_to_issuer: '已交付',
  pledged: '质押中',
  redeemed: '已解质押',
  burned: '已销毁',
  held_by_huiyin: '货权归金融机构',
};

/** 演示仓单（金融机构南通仓 · 南通仓商户） */
export const WAREHOUSE_RECEIPTS: WarehouseReceipt[] = [
  {
    id: 'whr_007',
    receiptNo: 'WHX-WHR-2026-007',
    name: '服装辅料仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '定制纽扣', spec: '树脂 18mm', batchNo: 'B2026-34-1', expiryDate: '2030-06-30', quantity: 2000, unit: '粒', unitPrice: 1.5, subtotal: 3000, valueShare: 50 },
      { itemName: '拉链', spec: '尼龙 60cm', batchNo: 'B2026-34-2', expiryDate: '2030-06-30', quantity: 1000, unit: '条', unitPrice: 3, subtotal: 3000, valueShare: 50 },
    ],
    totalValue: 6000,
    packagedAt: '2026-08-22',
    status: 'available',
  },
  {
    id: 'whr_001',
    receiptNo: 'WHX-WHR-2026-001',
    name: '服装类存货仓单（第一批）',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '男式羽绒服', spec: '黑色 L 码', batchNo: 'B2026-34-3', expiryDate: '2028-06-30', quantity: 60, unit: '件', unitPrice: 500, subtotal: 30000, valueShare: 83.33 },
      { itemName: '运动鞋', spec: '白色 42 码', batchNo: 'B2026-34-4', expiryDate: '2028-03-31', quantity: 20, unit: '双', unitPrice: 300, subtotal: 6000, valueShare: 16.67 },
    ],
    totalValue: 36000,
    packagedAt: '2026-08-10',
    status: 'available',
  },
  {
    id: 'whr_002',
    receiptNo: 'WHX-WHR-2026-002',
    name: '日用百货仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '洗衣液', spec: '2kg 装', batchNo: 'B2026-34-5', expiryDate: '2027-12-31', quantity: 800, unit: '瓶', unitPrice: 25, subtotal: 20000, valueShare: 52.63 },
      { itemName: '纸巾', spec: '家庭装 20 卷', batchNo: 'B2026-34-6', expiryDate: '2028-01-31', quantity: 600, unit: '提', unitPrice: 30, subtotal: 18000, valueShare: 47.37 },
    ],
    totalValue: 38000,
    packagedAt: '2026-08-12',
    status: 'available',
  },
  {
    id: 'whr_004',
    receiptNo: 'WHX-WHR-2026-004',
    name: '食品类仓单（到期处置演示）',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '进口橄榄油', spec: '750ml 礼盒', batchNo: 'B2026-34-7', expiryDate: '2027-09-30', quantity: 120, unit: '瓶', unitPrice: 150, subtotal: 18000, valueShare: 56.25 },
      { itemName: '坚果礼盒', spec: '1.5kg 混装', batchNo: 'B2026-34-8', expiryDate: '2027-06-30', quantity: 140, unit: '盒', unitPrice: 100, subtotal: 14000, valueShare: 43.75 },
    ],
    totalValue: 32000,
    packagedAt: '2026-02-01',
    status: 'available',
  },
  {
    id: 'whr_005',
    receiptNo: 'WHX-WHR-2026-005',
    name: '纺织面料仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '精梳棉面料', spec: '120g/㎡ 卷装', batchNo: 'B2026-34-9', expiryDate: '2030-12-31', quantity: 300, unit: '卷', unitPrice: 200, subtotal: 60000, valueShare: 66.67 },
      { itemName: '涤纶里布', spec: '68D 卷装', batchNo: 'B2026-34-10', expiryDate: '2030-12-31', quantity: 400, unit: '卷', unitPrice: 75, subtotal: 30000, valueShare: 33.33 },
    ],
    totalValue: 90000,
    packagedAt: '2026-08-18',
    status: 'available',
  },
  {
    id: 'whr_008',
    receiptNo: 'WHX-WHR-2026-008',
    name: '家纺床品仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '全棉四件套', spec: '1.8m 床单件套', batchNo: 'B2026-34-11', expiryDate: '2028-09-30', quantity: 200, unit: '套', unitPrice: 260, subtotal: 52000, valueShare: 52 },
      { itemName: '蚕丝被', spec: '2.0m 冬被', batchNo: 'B2026-34-12', expiryDate: '2028-09-30', quantity: 100, unit: '床', unitPrice: 480, subtotal: 48000, valueShare: 48 },
    ],
    totalValue: 100000,
    packagedAt: '2026-08-24',
    status: 'pledged',
  },
  {
    id: 'whr_010',
    receiptNo: 'WHX-WHR-2026-010',
    name: '电工五金仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '交流接触器', spec: '380V 40A', batchNo: 'B2026-34-13', expiryDate: '2028-11-30', quantity: 300, unit: '台', unitPrice: 86, subtotal: 25800, valueShare: 52 },
      { itemName: '小型断路器', spec: '2P 32A', batchNo: 'B2026-34-14', expiryDate: '2028-11-30', quantity: 500, unit: '台', unitPrice: 48, subtotal: 24000, valueShare: 48 },
    ],
    totalValue: 49800,
    packagedAt: '2026-08-18',
    status: 'deploying',
  },
  {
    id: 'whr_011',
    receiptNo: 'WHX-WHR-2026-011',
    name: '数码配件仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '移动电源', spec: '20000mAh', batchNo: 'B2026-34-15', expiryDate: '2028-12-31', quantity: 200, unit: '个', unitPrice: 129, subtotal: 25800, valueShare: 52 },
      { itemName: '快充数据线', spec: 'USB-C 60W', batchNo: 'B2026-34-16', expiryDate: '2028-12-31', quantity: 1000, unit: '条', unitPrice: 12, subtotal: 12000, valueShare: 48 },
    ],
    totalValue: 37800,
    packagedAt: '2026-08-15',
    status: 'minted',
  },
  {
    id: 'whr_012',
    receiptNo: 'WHX-WHR-2026-012',
    name: '陶瓷餐具仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '骨瓷碗具', spec: '6 件套', batchNo: 'B2026-34-17', expiryDate: '2030-06-30', quantity: 150, unit: '套', unitPrice: 96, subtotal: 14400, valueShare: 60 },
      { itemName: '陶瓷马克杯', spec: '400ml', batchNo: 'B2026-34-18', expiryDate: '2030-06-30', quantity: 500, unit: '只', unitPrice: 12, subtotal: 6000, valueShare: 40 },
    ],
    totalValue: 20400,
    packagedAt: '2026-08-20',
    status: 'available',
  },
  {
    id: 'whr_013',
    receiptNo: 'WHX-WHR-2026-013',
    name: '文具办公仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: 'A4 复印纸', spec: '80g 500 张', batchNo: 'B2026-34-19', expiryDate: '2028-10-31', quantity: 400, unit: '箱', unitPrice: 46, subtotal: 18400, valueShare: 46 },
      { itemName: '中性笔', spec: '0.5mm 12 支装', batchNo: 'B2026-34-20', expiryDate: '2028-10-31', quantity: 1200, unit: '盒', unitPrice: 18, subtotal: 21600, valueShare: 54 },
    ],
    totalValue: 40000,
    packagedAt: '2026-08-08',
    status: 'redeemed',
  },
  {
    id: 'whr_014',
    receiptNo: 'WHX-WHR-2026-014',
    name: '清洁日化仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '洗衣液', spec: '5L 深层洁净', batchNo: 'B2026-34-21', expiryDate: '2028-09-30', quantity: 400, unit: '桶', unitPrice: 26, subtotal: 10400, valueShare: 52 },
      { itemName: '洗洁精', spec: '1.5kg 柠檬', batchNo: 'B2026-34-22', expiryDate: '2028-09-30', quantity: 600, unit: '瓶', unitPrice: 16, subtotal: 9600, valueShare: 48 },
    ],
    totalValue: 20000,
    packagedAt: '2026-08-12',
    status: 'burned',
  },
  {
    id: 'whr_015',
    receiptNo: 'WHX-WHR-2026-015',
    name: '户外运动仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '野营帐篷', spec: '双人自动速开', batchNo: 'B2026-34-23', expiryDate: '2028-08-31', quantity: 150, unit: '套', unitPrice: 180, subtotal: 27000, valueShare: 54 },
      { itemName: '折叠椅', spec: '户外便携', batchNo: 'B2026-34-24', expiryDate: '2028-08-31', quantity: 500, unit: '把', unitPrice: 46, subtotal: 23000, valueShare: 46 },
    ],
    totalValue: 50000,
    packagedAt: '2026-08-05',
    status: 'pledged',
  },
  {
    id: 'whr_016',
    receiptNo: 'WHX-WHR-2026-016',
    name: '个人护理仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '电动牙刷', spec: '声波 智能款', batchNo: 'B2026-34-25', expiryDate: '2028-10-31', quantity: 400, unit: '支', unitPrice: 65, subtotal: 26000, valueShare: 52 },
      { itemName: '洁面乳', spec: '氨基酸 150ml', batchNo: 'B2026-34-26', expiryDate: '2028-10-31', quantity: 800, unit: '瓶', unitPrice: 30, subtotal: 24000, valueShare: 48 },
    ],
    totalValue: 50000,
    packagedAt: '2026-08-22',
    status: 'pledged',
  },
  {
    id: 'whr_018',
    receiptNo: 'WHX-WHR-2026-018',
    name: '干货粮油仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '五常大米', spec: '5kg 真空装', batchNo: 'B2026-34-27', expiryDate: '2028-04-30', quantity: 400, unit: '袋', unitPrice: 38, subtotal: 15200, valueShare: 49 },
      { itemName: '花生调和油', spec: '5L 桶装', batchNo: 'B2026-34-28', expiryDate: '2028-04-30', quantity: 250, unit: '桶', unitPrice: 64, subtotal: 16000, valueShare: 51 },
    ],
    totalValue: 31200,
    packagedAt: '2026-07-30',
    status: 'held_by_huiyin',
  },
  {
    id: 'whr_019',
    receiptNo: 'WHX-WHR-2026-019',
    name: '调味品仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '生抽酱油', spec: '1.9L 瓶装', batchNo: 'B2026-34-29', expiryDate: '2028-02-28', quantity: 400, unit: '瓶', unitPrice: 18, subtotal: 7200, valueShare: 60 },
      { itemName: '蚝油', spec: '700g 瓶装', batchNo: 'B2026-34-30', expiryDate: '2028-02-28', quantity: 300, unit: '瓶', unitPrice: 16, subtotal: 4800, valueShare: 40 },
    ],
    totalValue: 12000,
    packagedAt: '2026-08-01',
    status: 'held_by_huiyin',
  },
  {
    id: 'whr_020',
    receiptNo: 'WHX-WHR-2026-020',
    name: '母婴用品仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '婴儿纸尿裤', spec: 'XL 码 52 片', batchNo: 'B2026-34-31', expiryDate: '2028-01-31', quantity: 400, unit: '包', unitPrice: 45, subtotal: 18000, valueShare: 60 },
      { itemName: '婴儿湿巾', spec: '80 抽 手口可用', batchNo: 'B2026-34-32', expiryDate: '2028-01-31', quantity: 800, unit: '提', unitPrice: 10, subtotal: 8000, valueShare: 40 },
    ],
    totalValue: 26000,
    packagedAt: '2026-08-20',
    status: 'pledged',
  },
  {
    id: 'whr_021',
    receiptNo: 'WHX-WHR-2026-021',
    name: '酒水饮料仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '精酿啤酒', spec: '500ml×24 箱', batchNo: 'B2026-34-33', expiryDate: '2028-03-31', quantity: 300, unit: '箱', unitPrice: 82, subtotal: 24600, valueShare: 60 },
      { itemName: '矿泉水', spec: '550ml×24 箱', batchNo: 'B2026-34-34', expiryDate: '2028-03-31', quantity: 600, unit: '箱', unitPrice: 27, subtotal: 16200, valueShare: 40 },
    ],
    totalValue: 40800,
    packagedAt: '2026-08-19',
    status: 'pledged',
  },
  // ── 质押/解质押演示扩充批（6 张干净可质押 + 6 张已放款计息中可直接解押）──
  {
    id: 'whr_101',
    receiptNo: 'WHX-WHR-2026-101',
    name: '新能源材料仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '磷酸铁锂正极片', spec: 'A 品 卷装', batchNo: 'B2026-34-35', expiryDate: '2029-06-30', quantity: 260, unit: '卷', unitPrice: 320, subtotal: 83200, valueShare: 62 },
      { itemName: '电解铜箔', spec: '8μm', batchNo: 'B2026-34-36', expiryDate: '2029-06-30', quantity: 300, unit: '卷', unitPrice: 120, subtotal: 36000, valueShare: 38 },
    ],
    totalValue: 119200,
    packagedAt: '2026-08-21',
    status: 'available',
  },
  {
    id: 'whr_102',
    receiptNo: 'WHX-WHR-2026-102',
    name: '汽车零部件仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '铝合金轮毂', spec: '17 寸 五辐', batchNo: 'B2026-34-37', expiryDate: '2031-05-31', quantity: 220, unit: '只', unitPrice: 380, subtotal: 83600, valueShare: 55 },
      { itemName: '制动卡钳总成', spec: '前双活塞', batchNo: 'B2026-34-38', expiryDate: '2031-05-31', quantity: 180, unit: '套', unitPrice: 260, subtotal: 46800, valueShare: 45 },
    ],
    totalValue: 130400,
    packagedAt: '2026-08-19',
    status: 'available',
  },
  {
    id: 'whr_103',
    receiptNo: 'WHX-WHR-2026-103',
    name: '医疗器械仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '全自动生化分析仪', spec: '台式 220V', batchNo: 'B2026-34-39', expiryDate: '2032-01-31', quantity: 40, unit: '台', unitPrice: 1600, subtotal: 64000, valueShare: 64 },
      { itemName: '一次性检测试剂', spec: '盒装 50T', batchNo: 'B2026-34-40', expiryDate: '2028-12-31', quantity: 400, unit: '盒', unitPrice: 55, subtotal: 22000, valueShare: 36 },
    ],
    totalValue: 86000,
    packagedAt: '2026-08-23',
    status: 'available',
  },
  {
    id: 'whr_104',
    receiptNo: 'WHX-WHR-2026-104',
    name: '光伏组件仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '单晶硅组件', spec: '550W 双玻', batchNo: 'B2026-34-41', expiryDate: '2032-06-30', quantity: 350, unit: '块', unitPrice: 480, subtotal: 168000, valueShare: 70 },
      { itemName: '光伏逆变器', spec: '组串式 110kW', batchNo: 'B2026-34-42', expiryDate: '2032-06-30', quantity: 60, unit: '台', unitPrice: 3200, subtotal: 192000, valueShare: 30 },
    ],
    totalValue: 360000,
    packagedAt: '2026-08-25',
    status: 'available',
  },
  {
    id: 'whr_105',
    receiptNo: 'WHX-WHR-2026-105',
    name: '进口红酒仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '波尔多干红', spec: '750ml 木箱装', batchNo: 'B2026-34-43', expiryDate: '2030-12-31', quantity: 500, unit: '瓶', unitPrice: 210, subtotal: 105000, valueShare: 70 },
      { itemName: '勃艮第白', spec: '750ml 礼盒', batchNo: 'B2026-34-44', expiryDate: '2030-12-31', quantity: 240, unit: '瓶', unitPrice: 180, subtotal: 43200, valueShare: 30 },
    ],
    totalValue: 148200,
    packagedAt: '2026-08-16',
    status: 'available',
  },
  {
    id: 'whr_106',
    receiptNo: 'WHX-WHR-2026-106',
    name: '橡胶原料仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '天然乳胶', spec: '60% 浓缩 桶装', batchNo: 'B2026-34-45', expiryDate: '2029-09-30', quantity: 600, unit: '桶', unitPrice: 240, subtotal: 144000, valueShare: 75 },
      { itemName: '顺丁橡胶', spec: 'BR9000 25kg 袋', batchNo: 'B2026-34-46', expiryDate: '2029-09-30', quantity: 320, unit: '袋', unitPrice: 160, subtotal: 51200, valueShare: 25 },
    ],
    totalValue: 195200,
    packagedAt: '2026-08-14',
    status: 'available',
  },
  {
    id: 'whr_107',
    receiptNo: 'WHX-WHR-2026-107',
    name: '健身器材仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '商用跑步机', spec: '旗舰触屏款', batchNo: 'B2026-34-47', expiryDate: '2030-03-31', quantity: 120, unit: '台', unitPrice: 850, subtotal: 102000, valueShare: 60 },
      { itemName: '哑铃组套', spec: '橡胶包铁 20kg', batchNo: 'B2026-34-48', expiryDate: '2030-03-31', quantity: 420, unit: '组', unitPrice: 170, subtotal: 71400, valueShare: 40 },
    ],
    totalValue: 173400,
    packagedAt: '2026-08-09',
    status: 'pledged',
  },
  {
    id: 'whr_108',
    receiptNo: 'WHX-WHR-2026-108',
    name: '宠物食品仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '全价猫粮', spec: '10kg 保鲜装', batchNo: 'B2026-34-49', expiryDate: '2028-08-31', quantity: 900, unit: '袋', unitPrice: 160, subtotal: 144000, valueShare: 72 },
      { itemName: '冻干零食', spec: '鸡肉 500g', batchNo: 'B2026-34-50', expiryDate: '2028-08-31', quantity: 500, unit: '袋', unitPrice: 45, subtotal: 22500, valueShare: 28 },
    ],
    totalValue: 166500,
    packagedAt: '2026-08-13',
    status: 'pledged',
  },
  {
    id: 'whr_109',
    receiptNo: 'WHX-WHR-2026-109',
    name: '半导体元器件仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: 'MCU 主控芯片', spec: '车规级 32 位', batchNo: 'B2026-34-51', expiryDate: '2031-12-31', quantity: 8000, unit: '颗', unitPrice: 22, subtotal: 176000, valueShare: 66 },
      { itemName: '功率模块', spec: 'IGBT 650V', batchNo: 'B2026-34-52', expiryDate: '2031-12-31', quantity: 1200, unit: '颗', unitPrice: 75, subtotal: 90000, valueShare: 34 },
    ],
    totalValue: 266000,
    packagedAt: '2026-08-22',
    status: 'pledged',
  },
  {
    id: 'whr_110',
    receiptNo: 'WHX-WHR-2026-110',
    name: '冷冻海产仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '厄瓜多尔白虾', spec: '30/40 冷冻 2kg', batchNo: 'B2026-34-53', expiryDate: '2027-11-30', quantity: 1500, unit: '箱', unitPrice: 130, subtotal: 195000, valueShare: 78 },
      { itemName: '北极甜虾', spec: 'CPO 刺身级', batchNo: 'B2026-34-54', expiryDate: '2027-11-30', quantity: 600, unit: '箱', unitPrice: 110, subtotal: 66000, valueShare: 22 },
    ],
    totalValue: 261000,
    packagedAt: '2026-08-06',
    status: 'pledged',
  },
  {
    id: 'whr_111',
    receiptNo: 'WHX-WHR-2026-111',
    name: '办公家具仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '人体工学椅', spec: '网布 头枕款', batchNo: 'B2026-34-55', expiryDate: '2031-08-31', quantity: 600, unit: '把', unitPrice: 320, subtotal: 192000, valueShare: 64 },
      { itemName: '升降桌架', spec: '双电机 1.6m', batchNo: 'B2026-34-56', expiryDate: '2031-08-31', quantity: 300, unit: '套', unitPrice: 280, subtotal: 84000, valueShare: 36 },
    ],
    totalValue: 276000,
    packagedAt: '2026-08-11',
    status: 'pledged',
  },
  {
    id: 'whr_112',
    receiptNo: 'WHX-WHR-2026-112',
    name: '烘焙原料仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '新西兰黄油', spec: '发酵 25kg 箱', batchNo: 'B2026-34-57', expiryDate: '2028-05-31', quantity: 700, unit: '箱', unitPrice: 290, subtotal: 203000, valueShare: 70 },
      { itemName: '低筋面粉', spec: '25kg 袋', batchNo: 'B2026-34-58', expiryDate: '2028-05-31', quantity: 500, unit: '袋', unitPrice: 88, subtotal: 44000, valueShare: 30 },
    ],
    totalValue: 247000,
    packagedAt: '2026-08-03',
    status: 'pledged',
  },
  // ── 创建流程演示批：5 张可数字化（从未申请创建，工作台「申请创建」起点）──
  {
    id: 'whr_113',
    receiptNo: 'WHX-WHR-2026-113',
    name: '厨卫电器仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '集成灶', spec: '蒸烤一体', batchNo: 'B2026-34-59', expiryDate: '2031-06-30', quantity: 90, unit: '台', unitPrice: 1250, subtotal: 112500, valueShare: 62 },
      { itemName: '智能马桶', spec: '即热式 遥控', batchNo: 'B2026-34-60', expiryDate: '2031-06-30', quantity: 130, unit: '台', unitPrice: 520, subtotal: 67600, valueShare: 38 },
    ],
    totalValue: 180100,
    packagedAt: '2026-08-24',
    status: 'available',
  },
  {
    id: 'whr_114',
    receiptNo: 'WHX-WHR-2026-114',
    name: '箱包皮革仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '头层牛皮', spec: 'A 级 整张', batchNo: 'B2026-34-61', expiryDate: '2030-10-31', quantity: 800, unit: '张', unitPrice: 190, subtotal: 152000, valueShare: 57 },
      { itemName: '铝框拉杆箱', spec: '24 寸 TSA 锁', batchNo: 'B2026-34-62', expiryDate: '2030-10-31', quantity: 400, unit: '只', unitPrice: 180, subtotal: 72000, valueShare: 43 },
    ],
    totalValue: 224000,
    packagedAt: '2026-08-20',
    status: 'available',
  },
  {
    id: 'whr_115',
    receiptNo: 'WHX-WHR-2026-115',
    name: '茶叶仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '明前龙井', spec: '特级 500g 锡罐', batchNo: 'B2026-34-63', expiryDate: '2028-04-30', quantity: 600, unit: '罐', unitPrice: 480, subtotal: 288000, valueShare: 68 },
      { itemName: '武夷岩茶', spec: '大红袍 250g', batchNo: 'B2026-34-64', expiryDate: '2028-04-30', quantity: 400, unit: '盒', unitPrice: 190, subtotal: 76000, valueShare: 32 },
    ],
    totalValue: 364000,
    packagedAt: '2026-08-17',
    status: 'available',
  },
  {
    id: 'whr_116',
    receiptNo: 'WHX-WHR-2026-116',
    name: '照明电工仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: 'LED 面板灯', spec: '600×600 48W', batchNo: 'B2026-34-65', expiryDate: '2031-04-30', quantity: 1200, unit: '盏', unitPrice: 68, subtotal: 81600, valueShare: 50 },
      { itemName: '智能开关', spec: 'WiFi 单火 86 型', batchNo: 'B2026-34-66', expiryDate: '2031-04-30', quantity: 1100, unit: '个', unitPrice: 42, subtotal: 46200, valueShare: 50 },
    ],
    totalValue: 127800,
    packagedAt: '2026-08-26',
    status: 'available',
  },
  {
    id: 'whr_117',
    receiptNo: 'WHX-WHR-2026-117',
    name: '母婴玩具仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '电动摇马', spec: '音乐早教款', batchNo: 'B2026-34-67', expiryDate: '2030-09-30', quantity: 350, unit: '台', unitPrice: 260, subtotal: 91000, valueShare: 54 },
      { itemName: '积木桌', spec: '大颗粒 多功能', batchNo: 'B2026-34-68', expiryDate: '2030-09-30', quantity: 420, unit: '套', unitPrice: 150, subtotal: 63000, valueShare: 46 },
    ],
    totalValue: 154000,
    packagedAt: '2026-08-28',
    status: 'available',
  },
  // ── 部分质押/部分解质押演示批（6 张多数字凭证仓单 whr_118~123）──
  {
    id: 'whr_118',
    receiptNo: 'WHX-WHR-2026-118',
    name: '智能家居仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '智能门锁', spec: '指纹+面部识别', batchNo: 'B2026-34-69', expiryDate: '2030-06-30', quantity: 200, unit: '套', unitPrice: 620, subtotal: 124000, valueShare: 55 },
      { itemName: '智能窗帘电机', spec: '静音管状电机', batchNo: 'B2026-34-70', expiryDate: '2030-06-30', quantity: 300, unit: '套', unitPrice: 336, subtotal: 100800, valueShare: 45 },
    ],
    totalValue: 224800,
    packagedAt: '2026-08-30',
    status: 'available',
  },
  {
    id: 'whr_119',
    receiptNo: 'WHX-WHR-2026-119',
    name: '户外装备仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '冲锋衣', spec: '三防面料 男款', batchNo: 'B2026-34-71', expiryDate: '2031-03-31', quantity: 350, unit: '件', unitPrice: 320, subtotal: 112000, valueShare: 58 },
      { itemName: '登山杖', spec: '碳纤维三节', batchNo: 'B2026-34-72', expiryDate: '2031-03-31', quantity: 400, unit: '对', unitPrice: 128, subtotal: 51200, valueShare: 42 },
    ],
    totalValue: 163200,
    packagedAt: '2026-09-01',
    status: 'available',
  },
  {
    id: 'whr_120',
    receiptNo: 'WHX-WHR-2026-120',
    name: '精密仪器仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '便携光谱仪', spec: 'USB 连接', batchNo: 'B2026-34-73', expiryDate: '2032-03-31', quantity: 60, unit: '台', unitPrice: 2800, subtotal: 168000, valueShare: 64 },
      { itemName: '数显卡尺', spec: 'IP67 防水', batchNo: 'B2026-34-74', expiryDate: '2032-03-31', quantity: 240, unit: '把', unitPrice: 392, subtotal: 94080, valueShare: 36 },
    ],
    totalValue: 262080,
    packagedAt: '2026-09-02',
    status: 'available',
  },
  {
    id: 'whr_121',
    receiptNo: 'WHX-WHR-2026-121',
    name: '冷链食品仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '进口牛排', spec: 'M5 和牛 200g', batchNo: 'B2026-34-75', expiryDate: '2027-03-31', quantity: 800, unit: '份', unitPrice: 168, subtotal: 134400, valueShare: 70 },
      { itemName: '北极贝刺身', spec: '即食 100g', batchNo: 'B2026-34-76', expiryDate: '2027-03-31', quantity: 600, unit: '盒', unitPrice: 96, subtotal: 57600, valueShare: 30 },
    ],
    totalValue: 192000,
    packagedAt: '2026-09-03',
    status: 'available',
  },
  {
    id: 'whr_122',
    receiptNo: 'WHX-WHR-2026-122',
    name: '工业原料仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '工业铝锭', spec: 'A00 99.7%', batchNo: 'B2026-34-77', expiryDate: '2030-12-31', quantity: 2000, unit: '块', unitPrice: 98, subtotal: 196000, valueShare: 72 },
      { itemName: '铜板材', spec: 'T2 紫铜 5mm', batchNo: 'B2026-34-78', expiryDate: '2030-12-31', quantity: 800, unit: '张', unitPrice: 95, subtotal: 76000, valueShare: 28 },
    ],
    totalValue: 272000,
    packagedAt: '2026-09-04',
    status: 'available',
  },
  {
    id: 'whr_123',
    receiptNo: 'WHX-WHR-2026-123',
    name: '艺术品仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '限量版画', spec: '编号 99 帧', batchNo: 'B2026-34-79', expiryDate: '2040-12-31', quantity: 120, unit: '幅', unitPrice: 1200, subtotal: 144000, valueShare: 64 },
      { itemName: '铜雕摆件', spec: '手工锻造', batchNo: 'B2026-34-80', expiryDate: '2040-12-31', quantity: 160, unit: '件', unitPrice: 405, subtotal: 64800, valueShare: 36 },
    ],
    totalValue: 208800,
    packagedAt: '2026-09-05',
    status: 'available',
  },
  {
    id: 'whr_124',
    receiptNo: 'WHX-WHR-2026-124',
    name: '机床配件仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '数控刀柄', spec: 'BT40 系列', batchNo: 'B2026-34-81', expiryDate: '2035-06-30', quantity: 300, unit: '套', unitPrice: 460, subtotal: 138000, valueShare: 60 },
      { itemName: '精密主轴', spec: '高频淬火', batchNo: 'B2026-34-82', expiryDate: '2035-06-30', quantity: 80, unit: '支', unitPrice: 1150, subtotal: 92000, valueShare: 40 },
    ],
    totalValue: 230000,
    packagedAt: '2026-10-08',
    status: 'available',
  },
  {
    id: 'whr_125',
    receiptNo: 'WHX-WHR-2026-125',
    name: '进口奶酪仓单',
    warehouse: '金融机构南通仓',
    ownerCompany: '南通仓商户（无锡德汇贸易有限公司）',
    items: [
      { itemName: '车达奶酪', spec: '20kg 原箱', batchNo: 'B2026-34-83', expiryDate: '2027-05-20', quantity: 500, unit: '箱', unitPrice: 280, subtotal: 140000, valueShare: 56 },
      { itemName: '马苏里拉', spec: '10kg 冷冻', batchNo: 'B2026-34-84', expiryDate: '2027-08-15', quantity: 400, unit: '箱', unitPrice: 240, subtotal: 96000, valueShare: 44 },
    ],
    totalValue: 236000,
    packagedAt: '2026-09-28',
    status: 'available',
  },
];

export function getReceiptById(id: string): WarehouseReceipt | undefined {
  return WAREHOUSE_RECEIPTS.find((r) => r.id === id || r.receiptNo === id);
}

import { formatTokenAmountPrecise, formatUsdcAmount } from './decimal-rules';

/** 仓单系统统一计价单位：USDC（4 位小数上限 · 只入不舍 · 尾随 0 截去——V9.127 全局小数位规则） */
export function formatReceiptValue(value: number): string {
  return `USDC ${formatUsdcAmount(value)}`;
}

/* ============ 价值占比 ↔ 数字凭证数量映射（创建时核定，生命周期内不变） ============ */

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
 * 指定品类+数量 → 对应数字凭证数量（价值占比 × 总数字凭证数，1 仓单 = 1 数字凭证）。
 * 例：A 品类 20 件（占比 6%）→ 0.06 个数字凭证；B 品类 500 个（25%）+ C 1000 个（2%）→ 0.27 个数字凭证。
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

/** 格式化数字凭证数量：10 位小数上限 · 只入不舍进位 · 尾随 0 截去（V9.127 全局小数位规则） */
export function formatTokenAmount(amount: number): string {
  return formatTokenAmountPrecise(amount);
}

