import { promises as fs } from 'node:fs';
import path from 'node:path';

import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ArrowLeft, ExternalLink, FileText, Workflow } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PrdDocumentRenderer } from '@/components/common/prd-document-renderer';
import { PrdTocNav } from '@/components/common/prd-toc-nav';
import { getPrdDocMeta, PRD_DOCS, type PrdDocSlug } from '@/lib/prd-docs';
import { extractPrdToc } from '@/lib/prd-rendering';
import { cn } from '@/lib/utils';

const accentStyles = {
  slate: {
    hero: 'from-slate-900 via-slate-800 to-slate-700',
    badge: 'border-slate-300/80 bg-white/90 text-slate-700',
    tabActive: 'border-slate-800 bg-slate-900 text-white',
    tabIdle: 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900',
  },
  blue: {
    hero: 'from-blue-900 via-blue-700 to-cyan-600',
    badge: 'border-blue-200/90 bg-white/90 text-blue-700',
    tabActive: 'border-blue-700 bg-blue-700 text-white',
    tabIdle: 'border-blue-200 bg-white text-blue-700 hover:border-blue-300 hover:text-blue-800',
  },
  indigo: {
    hero: 'from-indigo-900 via-indigo-700 to-violet-600',
    badge: 'border-indigo-200/90 bg-white/90 text-indigo-700',
    tabActive: 'border-indigo-700 bg-indigo-700 text-white',
    tabIdle: 'border-indigo-200 bg-white text-indigo-700 hover:border-indigo-300 hover:text-indigo-800',
  },
  amber: {
    hero: 'from-amber-900 via-amber-700 to-orange-500',
    badge: 'border-amber-200/90 bg-white/90 text-amber-700',
    tabActive: 'border-amber-500 bg-amber-500 text-white',
    tabIdle: 'border-amber-200 bg-white text-amber-700 hover:border-amber-300 hover:text-amber-800',
  },
  emerald: {
    hero: 'from-emerald-900 via-emerald-700 to-teal-500',
    badge: 'border-emerald-200/90 bg-white/90 text-emerald-700',
    tabActive: 'border-emerald-600 bg-emerald-600 text-white',
    tabIdle: 'border-emerald-200 bg-white text-emerald-700 hover:border-emerald-300 hover:text-emerald-800',
  },
} as const;

async function readPrdMarkdown(fileName: string) {
  const fullPath = path.join(process.cwd(), 'public', 'prd', fileName);
  return fs.readFile(fullPath, 'utf8');
}

export function getPrdDocumentMetadata(slug: PrdDocSlug): Metadata {
  const doc = getPrdDocMeta(slug);

  if (!doc) {
    return {
      title: 'PRD 文档',
    };
  }

  return {
    title: `${doc.shortTitle} | Starrysea`,
    description: doc.summary,
  };
}

export async function PrdDocumentPage({
  slug,
}: {
  slug: PrdDocSlug;
}) {
  const doc = getPrdDocMeta(slug);

  if (!doc) {
    notFound();
  }

  const markdown = await readPrdMarkdown(doc.fileName);
  const toc = extractPrdToc(markdown);
  const accent = accentStyles[doc.accent];

  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#f8fafc_0%,#eef2ff_24%,#ffffff_100%)] pb-16">
      <section className={cn('relative overflow-hidden bg-gradient-to-br text-white', accent.hero)}>
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/">
              <Button variant="secondary" className="gap-2 rounded-full bg-white/12 text-white hover:bg-white/18">
                <ArrowLeft className="h-4 w-4" />
                返回首页
              </Button>
            </Link>
            <Badge variant="outline" className={accent.badge}>
              <FileText className="mr-1 h-3.5 w-3.5" />
              PRD 文档中心
            </Badge>
            <Badge variant="outline" className={accent.badge}>
              <Workflow className="mr-1 h-3.5 w-3.5" />
              核心旅程流程图视图
            </Badge>
          </div>
          <div className="mt-8 max-w-4xl">
            <p className="text-sm text-white/75">Starrysea</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight">{doc.title}</h1>
            <p className="mt-4 text-base leading-7 text-white/82">{doc.summary}</p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            {PRD_DOCS.map((item) => {
              const isActive = item.slug === doc.slug;
              return (
                <Link
                  key={item.slug}
                  href={`/prd/${item.slug}`}
                  className={cn(
                    'rounded-full border px-4 py-2 text-sm font-medium transition-colors',
                    isActive ? accent.tabActive : accent.tabIdle,
                  )}
                >
                  {item.shortTitle}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto -mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
        <Card className="rounded-3xl border border-white/80 bg-white/80 shadow-[0_20px_60px_rgba(15,23,42,0.08)] backdrop-blur">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 py-5">
            <div>
              <p className="text-sm font-medium text-slate-900">文档展示已升级</p>
              <p className="mt-1 text-sm text-slate-600">
                当前文档中的核心用户旅程与详细流程章节已切换为可视化流程图样式，正文结构继续保持 PRD 原始内容。
              </p>
            </div>
            <a
              href={`/prd-files/${doc.fileName}`}
              target="_blank"
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:text-slate-900"
            >
              查看原始 Markdown
            </a>
          </CardContent>
        </Card>
      </section>

      {doc.prototypeLinks && doc.prototypeLinks.length > 0 && (
        <section className="mx-auto mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
          <Card className="rounded-3xl border border-slate-200 bg-white/88 shadow-sm backdrop-blur">
            <CardContent className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">相关原型入口</p>
                  <p className="mt-1 text-sm text-slate-600">PRD 章节与当前可演示页面保持互链，便于评审时直接跳转核对流程。</p>
                </div>
                <Badge variant="outline" className="bg-slate-50 text-slate-600">
                  {doc.prototypeLinks.length} 个入口
                </Badge>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {doc.prototypeLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                        {item.description && <p className="mt-1 text-xs leading-5 text-slate-500">{item.description}</p>}
                      </div>
                      <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
                    </div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </section>
      )}

      <section className="mx-auto mt-6 max-w-7xl px-4 sm:px-6 lg:px-8">
        <Card className="mb-6 rounded-3xl border border-slate-200 bg-white/88 shadow-sm backdrop-blur xl:hidden">
          <CardContent className="p-5">
            <div className="mb-4">
              <p className="text-sm font-semibold text-slate-900">章节导航</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                先跳到核心旅程或第十二章流程图，再细看正文。
              </p>
            </div>
            <PrdTocNav items={toc} mobile />
          </CardContent>
        </Card>

        <div className="grid gap-6 xl:grid-cols-[280px_minmax(0,1fr)]">
          <aside className="hidden xl:block">
            <Card className="sticky top-6 max-h-[calc(100vh-48px)] overflow-hidden rounded-3xl border border-slate-200 bg-white/88 shadow-sm backdrop-blur">
              <CardContent className="flex max-h-[calc(100vh-48px)] flex-col p-5">
                <div className="mb-4 shrink-0">
                  <p className="text-sm font-semibold text-slate-900">章节导航</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    目录可独立滚动，快速跳转到核心旅程、详细流程图和验收章节。
                  </p>
                </div>
                <PrdTocNav items={toc} />
              </CardContent>
            </Card>
          </aside>

          <div className="min-w-0">
            <PrdDocumentRenderer markdown={markdown} diagrams={doc.diagrams} accent={doc.accent} />
          </div>
        </div>
      </section>
    </main>
  );
}
