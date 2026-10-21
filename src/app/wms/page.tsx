import { redirect } from 'next/navigation';

/** /wms 根路径重定向至锁仓凭证页（V9.30 菜单拆分：锁仓凭证 / 解锁仓凭证两页） */
export default function WmsRootPage() {
  redirect('/wms/lock-vouchers');
}
