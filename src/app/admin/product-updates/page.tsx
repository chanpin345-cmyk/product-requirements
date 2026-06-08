import { redirect } from 'next/navigation';

export default function AdminProductUpdatesRedirectPage() {
  redirect('/admin/assets?tab=updates');
}
