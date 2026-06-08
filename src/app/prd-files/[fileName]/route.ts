import { promises as fs } from 'node:fs';
import path from 'node:path';

import { NextRequest } from 'next/server';

const ALLOWED_FILES = new Set([
  'platform-summary-prd.md',
  'investor-prd.md',
  'issuer-prd.md',
  'intermediary-prd.md',
  'admin-prd.md',
]);

export async function GET(
  _request: NextRequest,
  {
    params,
  }: {
    params: Promise<{ fileName: string }>;
  },
) {
  const { fileName } = await params;

  if (!ALLOWED_FILES.has(fileName)) {
    return new Response('Not Found', { status: 404 });
  }

  const filePath = path.join(process.cwd(), 'public', 'prd', fileName);

  try {
    const content = await fs.readFile(filePath, 'utf8');

    return new Response(content, {
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Content-Disposition': `inline; filename="${fileName}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new Response('Not Found', { status: 404 });
  }
}
