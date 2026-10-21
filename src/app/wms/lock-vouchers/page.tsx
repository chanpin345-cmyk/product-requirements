'use client';

import { VoucherWorkspace } from '@/components/wms/voucher-workspace';

/** 锁仓凭证页（V9.30）：待锁仓的质押申请清单 + 上传锁仓凭证 / 回执锁仓失败 + 已交锁仓凭证记录 */
export default function WmsLockVouchersPage() {
  return <VoucherWorkspace mode="lock" />;
}
