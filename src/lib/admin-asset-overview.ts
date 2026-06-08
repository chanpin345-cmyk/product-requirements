import { SHARED_RWA_ASSETS } from '@/lib/rwa-demo-shared';

export type AdminAssetStatus = 'pending_launch' | 'active' | 'suspended' | 'closed';

export interface AdminAssetOverview {
  id: string;
  name: string;
  code: string;
  type: string;
  issuer: string;
  status: AdminAssetStatus;
  submittedAt: string;
}

export const ADMIN_ASSET_OVERVIEW: AdminAssetOverview[] = SHARED_RWA_ASSETS.map((asset) => ({
  id: asset.id,
  name: asset.name,
  code: asset.code,
  type: asset.type,
  issuer: asset.issuer,
  status: asset.adminStatus,
  submittedAt: asset.createdAt,
}));

export function getAdminAssetOverview(id: string) {
  return ADMIN_ASSET_OVERVIEW.find((asset) => asset.id === id);
}

export function getPendingAdminAssetReviewItems() {
  return ADMIN_ASSET_OVERVIEW
    .filter((asset) => asset.status === 'pending_launch')
    .map((asset) => ({
      id: asset.id,
      name: asset.name,
      type: asset.type,
      submitted: asset.submittedAt,
      status: 'pending' as const,
    }));
}
