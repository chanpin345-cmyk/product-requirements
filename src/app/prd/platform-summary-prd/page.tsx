import type { Metadata } from 'next';

import { getPrdDocumentMetadata, PrdDocumentPage } from '@/components/common/prd-document-page';
import type { PrdDocSlug } from '@/lib/prd-docs';

const slug: PrdDocSlug = 'platform-summary-prd';

export function generateMetadata(): Metadata {
  return getPrdDocumentMetadata(slug);
}

export default function Page() {
  return <PrdDocumentPage slug={slug} />;
}
