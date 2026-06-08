'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { BookOpen, FileText, ExternalLink, ThumbsUp, MessageCircle, Search, Clock, Tag } from 'lucide-react';

interface Article {
  id: string;
  title: string;
  category: 'regulation' | 'best_practice' | 'guide' | 'case_study';
  summary: string;
  author: string;
  date: string;
  readTime: string;
  likes: number;
  comments: number;
  tags: string[];
}

const MOCK_ARTICLES: Article[] = [
  { id: 'a1', title: 'SFC 2026年RWA代币化监管框架解读', category: 'regulation', summary: '详细解读香港证监会2026年发布的RWA代币化最新监管框架，包括许可证要求、投资者保护措施和合规要点。', author: '合规研究组', date: '2026-05-08', readTime: '15分钟', likes: 42, comments: 8, tags: ['SFC', '监管框架', 'RWA'] },
  { id: 'a2', title: 'ERC-3643合规代币标准实践指南', category: 'guide', summary: '深入解析ERC-3643标准在RWA代币化中的应用，包括身份验证、合规规则和链上治理的最佳实践。', author: '技术团队', date: '2026-04-25', readTime: '20分钟', likes: 35, comments: 12, tags: ['ERC-3643', '合规标准', '技术指南'] },
  { id: 'a3', title: 'RWA基金审计报告编制最佳实践', category: 'best_practice', summary: '分享RWA基金审计报告编制的关键步骤、常见问题和改进建议，帮助中介机构提升审计质量。', author: '审计委员会', date: '2026-04-10', readTime: '12分钟', likes: 28, comments: 5, tags: ['审计', '最佳实践', '报告'] },
  { id: 'a4', title: '绿色债券RWA化案例研究', category: 'case_study', summary: '分析某绿色能源基础设施基金RWA代币化的完整案例，从合规设计到链上发行的全程复盘。', author: '项目研究组', date: '2026-03-28', readTime: '18分钟', likes: 56, comments: 15, tags: ['案例研究', '绿色债券', '成功案例'] },
  { id: 'a5', title: '跨境RWA发行的法律合规要点', category: 'regulation', summary: '梳理RWA产品跨境发行涉及的多法域合规要求，包括数据隐私、投资者适当性和反洗钱规定。', author: '法律顾问团', date: '2026-03-15', readTime: '22分钟', likes: 38, comments: 9, tags: ['跨境发行', '法律合规', '多法域'] },
  { id: 'a6', title: '机构投资者KYB认证流程优化', category: 'best_practice', summary: '介绍如何通过数字化工具和自动化流程提升机构投资者KYB认证效率，减少审核时间和成本。', author: '运营团队', date: '2026-02-20', readTime: '10分钟', likes: 22, comments: 4, tags: ['KYB', '流程优化', '自动化'] },
];

const categoryLabels: Record<string, { label: string; color: string }> = {
  regulation: { label: '法规更新', color: 'bg-red-100 text-red-700' },
  best_practice: { label: '最佳实践', color: 'bg-blue-100 text-blue-700' },
  guide: { label: '操作指南', color: 'bg-green-100 text-green-700' },
  case_study: { label: '案例研究', color: 'bg-purple-100 text-purple-700' },
};

export default function KnowledgeBasePage() {
  const [articles] = useState(MOCK_ARTICLES);
  const [filter, setFilter] = useState<string>('all');

  const filtered = filter === 'all' ? articles : articles.filter(a => a.category === filter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><BookOpen className="h-6 w-6 text-primary" />行业知识库</h1>
        <p className="text-muted-foreground mt-1">RWA法规更新、最佳实践分享</p>
      </div>

      <div className="flex gap-2">
        {['all', 'regulation', 'best_practice', 'guide', 'case_study'].map(c => (
          <Button key={c} variant={filter === c ? 'default' : 'outline'} size="sm" onClick={() => setFilter(c)}>
            {c === 'all' ? '全部' : categoryLabels[c]?.label || c}
          </Button>
        ))}
      </div>

      <div className="grid gap-4">
        {filtered.map(a => (
          <Card key={a.id} className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="py-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge className={`${categoryLabels[a.category].color} text-xs`}>{categoryLabels[a.category].label}</Badge>
                    <span className="text-xs text-muted-foreground">{a.date}</span>
                  </div>
                  <h3 className="font-semibold text-lg">{a.title}</h3>
                  <p className="text-sm text-muted-foreground mt-1">{a.summary}</p>
                  <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{a.readTime}</span>
                    <span className="flex items-center gap-1"><ThumbsUp className="h-3 w-3" />{a.likes}</span>
                    <span className="flex items-center gap-1"><MessageCircle className="h-3 w-3" />{a.comments}</span>
                    <span>作者: {a.author}</span>
                  </div>
                  <div className="flex gap-1 mt-2">
                    {a.tags.map(t => <Badge key={t} variant="outline" className="text-xs gap-0.5"><Tag className="h-2.5 w-2.5" />{t}</Badge>)}
                  </div>
                </div>
                <Button size="sm" variant="outline" className="ml-4 shrink-0 gap-1"><ExternalLink className="h-3 w-3" />阅读</Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
