import { redirect } from 'next/navigation';

export default async function AdminProductsRedirectPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = (await searchParams) || {};
  const status = Array.isArray(params.status) ? params.status[0] : params.status;

  if (status === 'pending') {
    redirect('/admin/assets?tab=initial-review&status=pending_launch');
  }

  redirect('/admin/assets?tab=registry');
}
