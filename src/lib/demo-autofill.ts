/**
 * V9.110：仓单交互原型演示预填共享工具——为各门户表单/弹窗/上传位一键填入拟真演示数据，
 * 方便快速操作演示原型（无需准备本地文件 / 手敲验证码 / 逐项勾选）。
 * 仅填充当前表单状态，不落存档；数据均为拟真样例。
 */

import type { MintMaterialFile, MintMaterials, PledgeExtraMaterialFile } from '@/lib/warehouse-tokenization';
import type { PledgeExtraMaterialFile as ExtraFile } from '@/lib/warehouse-tokenization';

/** 拟真演示文件（无 dataUrl → 预览走模拟文档，与种子材料同口径） */
export function demoFile(name: string, sizeKb = 480): { name: string; size: number; dataUrl?: string; uploadedAt: string; uploadedBy: string } {
  return { name, size: sizeKb * 1024, uploadedAt: new Date().toISOString(), uploadedBy: '演示预填' };
}

/** 铸币五类材料演示全套（上传列表一键填满） */
export function demoMintMaterials(): MintMaterials {
  const files: Record<string, MintMaterialFile> = {
    purchase_contract: { ...demoFile('采购合同_无锡德汇-港联贸易_HK-2026-088.pdf'), uploadedBy: '南通仓商户' },
    shipment_order: { ...demoFile('发货单_SH-2026-1024.pdf'), uploadedBy: '南通仓商户' },
    logistics_doc: { ...demoFile('物流单据_德邦物流_苏K8866.pdf'), uploadedBy: '南通仓商户' },
    customs_declaration: { ...demoFile('报关单_海关编号3126202600088.pdf'), uploadedBy: '南通仓商户' },
    warehouse_receipt: { ...demoFile('入库单_金融机构南通仓_WH-RK-2026-045.pdf'), uploadedBy: '南通仓商户' },
  };
  return files as unknown as MintMaterials;
}

/** 质押补充材料演示两份 */
export function demoPledgeExtraMaterials(): ExtraFile[] {
  return [
    { id: `ext_demo_${Date.now()}_1`, ...demoFile('担保补充协议_无锡德汇-金融机构金融.pdf'), uploadedBy: '南通仓商户' },
    { id: `ext_demo_${Date.now()}_2`, ...demoFile('第三方检测报告_数控刀柄批次.pdf'), uploadedBy: '南通仓商户' },
  ];
}

/** SCF 审批合同演示四槽（借款/质押必传，担保/其他选传） */
export function demoPledgeContracts() {
  return {
    loan: { ...demoFile('借款合同_HY-PL-2026-0088.pdf'), uploadedBy: '金融机构业务专员' },
    pledge: { ...demoFile('质押合同_HY-PL-2026-0088.pdf'), uploadedBy: '金融机构业务专员' },
    guarantee: { ...demoFile('担保合同_无锡德汇连带责任.pdf'), uploadedBy: '金融机构业务专员' },
    others: [{ ...demoFile('其他附件_仓储保险单.pdf'), uploadedBy: '金融机构业务专员' }],
  };
}

/** WMS 凭证演示文件（锁仓/解锁共用） */
export function demoWmsVoucher(kind: 'lock' | 'unlock', seq = '0001') {
  const name = kind === 'lock'
    ? `WMS-LOCK-2026-${seq}_锁仓凭证_封存照片.pdf`
    : `WMS-UNLOCK-2026-${seq}_出库放行单.pdf`;
  return { ...demoFile(name), uploadedBy: '金融机构南通仓 · 仓库管理员' };
}

/** 演示 TOTP 动态码（演示后门口径，与 isValidTwoFaCode 一致） */
export const DEMO_TOTP_FILL_CODE = '123456';

/** 拟真合约地址 / TxHash（0x + 40 位十六进制演示样式） */
export function demoAddress(seed = 'A1'): string {
  let h = '';
  let x = 0;
  for (let i = 0; i < 40; i++) {
    x = (x * 31 + seed.charCodeAt(i % seed.length) + i * 11) % 16;
    h += '0123456789abcdef'[x];
  }
  return '0x' + h;
}

export function demoTxHash(seed = 'B2'): string {
  let h = '';
  let x = 0;
  for (let i = 0; i < 64; i++) {
    x = (x * 31 + seed.charCodeAt(i % seed.length) + i * 7) % 16;
    h += '0123456789abcdef'[x];
  }
  return '0x' + h;
}
