'use client';

import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ClipboardList, Download, FileText, CheckSquare, Square, Plus } from 'lucide-react';
import { toast } from 'sonner';

interface Template {
  id: string;
  name: string;
  category: 'kyc_kyb' | 'legal' | 'audit' | 'compliance' | 'technical';
  sections: { title: string; items: number; completed: number }[];
  totalItems: number;
  completedItems: number;
  lastUsed: string;
  usageCount: number;
}

const MOCK_TEMPLATES: Template[] = [
  { id: 't1', name: 'RWA资产发行尽调清单', category: 'legal', sections: [{ title: '发行方资质', items: 8, completed: 8 }, { title: '资产合规', items: 12, completed: 10 }, { title: '链上技术', items: 6, completed: 4 }, { title: '风险评估', items: 5, completed: 5 }], totalItems: 31, completedItems: 27, lastUsed: '2026-04-15', usageCount: 12 },
  { id: 't2', name: 'KYC/KYB标准审核清单', category: 'kyc_kyb', sections: [{ title: '身份验证', items: 5, completed: 5 }, { title: '地址验证', items: 3, completed: 3 }, { title: '财务资质', items: 4, completed: 2 }], totalItems: 12, completedItems: 10, lastUsed: '2026-05-01', usageCount: 28 },
  { id: 't3', name: '年度合规审计清单', category: 'audit', sections: [{ title: '财务审计', items: 15, completed: 12 }, { title: '合规审计', items: 10, completed: 8 }, { title: '技术审计', items: 8, completed: 6 }], totalItems: 33, completedItems: 26, lastUsed: '2026-03-20', usageCount: 5 },
  { id: 't4', name: '反洗钱(AML)尽调清单', category: 'compliance', sections: [{ title: '客户识别', items: 6, completed: 6 }, { title: '交易监控', items: 8, completed: 5 }, { title: '可疑报告', items: 4, completed: 2 }], totalItems: 18, completedItems: 13, lastUsed: '2026-04-28', usageCount: 9 },
  { id: 't5', name: '智能合约安全审计清单', category: 'technical', sections: [{ title: '代码审计', items: 10, completed: 8 }, { title: '安全测试', items: 7, completed: 4 }, { title: '部署验证', items: 5, completed: 2 }], totalItems: 22, completedItems: 14, lastUsed: '2026-05-05', usageCount: 3 },
];

const categoryLabels: Record<string, string> = { kyc_kyb: 'KYC/KYB', legal: '法律', audit: '审计', compliance: '合规', technical: '技术' };

export default function DueDiligencePage() {
  const [templates] = useState(MOCK_TEMPLATES);
  const [showDetail, setShowDetail] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><ClipboardList className="h-6 w-6 text-primary" />尽职调查模板库</h1>
          <p className="text-muted-foreground mt-1">标准化尽调清单和报告模板</p>
        </div>
        <Button
          className="gap-1"
          onClick={() => toast.success('模板创建入口已触发', { description: '可继续扩展为尽调模板编辑器。' })}
        ><Plus className="h-4 w-4" />创建模板</Button>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><FileText className="h-5 w-5 text-primary" /><div><p className="text-xs text-muted-foreground">模板总数</p><p className="font-bold">{templates.length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><ClipboardList className="h-5 w-5 text-blue-500" /><div><p className="text-xs text-muted-foreground">总检查项</p><p className="font-bold">{templates.reduce((s, t) => s + t.totalItems, 0)}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><Download className="h-5 w-5 text-green-500" /><div><p className="text-xs text-muted-foreground">总使用次数</p><p className="font-bold">{templates.reduce((s, t) => s + t.usageCount, 0)}</p></div></div></CardContent></Card>
      </div>

      <div className="grid gap-4">
        {templates.map(t => (
          <Card key={t.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => { setSelectedTemplate(t); setShowDetail(true); }}>
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{t.name}</h3>
                    <Badge variant="outline" className="text-xs">{categoryLabels[t.category]}</Badge>
                  </div>
                  <div className="mt-2 flex items-center gap-4 text-sm text-muted-foreground">
                    <span>{t.sections.length} 个章节</span>
                    <span>{t.totalItems} 个检查项</span>
                    <span>使用 {t.usageCount} 次</span>
                    <span>最近: {t.lastUsed}</span>
                  </div>
                  <div className="mt-2 w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-primary h-2 rounded-full" style={{ width: `${(t.completedItems / t.totalItems * 100).toFixed(0)}%` }} />
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">完成进度: {t.completedItems}/{t.totalItems} ({(t.completedItems / t.totalItems * 100).toFixed(0)}%)</p>
                </div>
                <div className="flex gap-2 ml-4">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      toast.success('模板下载已开始', { description: t.name });
                    }}
                  ><Download className="h-3 w-3 mr-1" />下载</Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      toast.success('已应用尽调模板', { description: `${t.name} 可用于创建新项目。` });
                    }}
                  >使用</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{selectedTemplate?.name}</DialogTitle></DialogHeader>
          {selectedTemplate && (
            <div className="space-y-4">
              {selectedTemplate.sections.map((s, i) => (
                <div key={i} className="border rounded-lg p-3">
                  <h4 className="font-medium mb-2">{s.title}</h4>
                  <div className="space-y-1">
                    {Array.from({ length: s.items }).map((_, j) => (
                      <div key={j} className="flex items-center gap-2 text-sm">
                        {j < s.completed ? <CheckSquare className="h-4 w-4 text-green-500" /> : <Square className="h-4 w-4 text-gray-400" />}
                        <span className={j < s.completed ? 'text-muted-foreground line-through' : ''}>检查项 {j + 1}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">{s.completed}/{s.items} 已完成</p>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
