'use client';

import { VoucherRecordsPage } from '@/components/wms/voucher-workspace';

/** 已交解锁仓凭证记录页（V9.32）：搜索 + 分页 + 预览/下载 */
export default function WmsUnlockVouchersSubmittedPage() {
  return <VoucherRecordsPage mode="unlock" />;
}
