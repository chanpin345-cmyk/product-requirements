import type { Metadata } from 'next';
import { PRD_DOCS, type PrdDocSlug } from '@/lib/prd-docs';
import { getPrdDocumentMetadata, PrdDocumentPage as PrdDocumentPageShell } from '@/components/common/prd-document-page';

export function generateStaticParams() {
  return PRD_DOCS.map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return getPrdDocumentMetadata(slug as PrdDocSlug);
}

export default async function PrdDocumentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <PrdDocumentPageShell slug={slug as PrdDocSlug} />;
}
