'use client';

import { VoucherWorkspace } from '@/components/wms/voucher-workspace';

/** 解锁仓凭证页（V9.30）：待解锁的解押申请清单 + 上传解锁仓凭证 + 已交解锁仓凭证记录 */
export default function WmsUnlockVouchersPage() {
  return <VoucherWorkspace mode="unlock" />;
}
