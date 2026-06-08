'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  GitBranch,
  Plus,
  UserCheck,
  ArrowRight,
  Clock,
  Settings,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { toast } from 'sonner';

interface ApprovalLevel {
  level: number;
  name: string;
  approvers: string[];
  autoApproveBelow?: number;
}

interface ApprovalFlow {
  id: string;
  name: string;
  category: 'asset_issuance' | 'qualified_investor_review' | 'large_transaction' | 'intermediary';
  levels: ApprovalLevel[];
  enabled: boolean;
}

const MOCK_FLOWS: ApprovalFlow[] = [
  {
    id: '1',
    name: '资产首发审批',
    category: 'asset_issuance',
    enabled: true,
    levels: [
      { level: 1, name: '初审', approvers: ['运营专员 A', '运营专员 B'], autoApproveBelow: 100000 },
      { level: 2, name: '复审', approvers: ['合规经理'] },
      { level: 3, name: '终审', approvers: ['首席合规官', 'CEO'] },
    ],
  },
  {
    id: '2',
    name: '合格投资者审批',
    category: 'qualified_investor_review',
    enabled: true,
    levels: [
      { level: 1, name: '资料审核', approvers: ['KYC专员'] },
      { level: 2, name: '合规审核', approvers: ['合规经理', '法务经理'] },
    ],
  },
  {
    id: '3',
    name: '大额交易审批',
    category: 'large_transaction',
    enabled: false,
    levels: [
      { level: 1, name: '风控审核', approvers: ['风控专员'], autoApproveBelow: 50000 },
      { level: 2, name: '管理层审核', approvers: ['COO'] },
    ],
  },
];

const CATEGORY_LABELS = {
  asset_issuance: '资产首发',
  qualified_investor_review: '合格投资者审核',
  large_transaction: '大额交易',
  intermediary: '中介机构',
};

export default function ApprovalFlowPage() {
  const [flows] = useState<ApprovalFlow[]>(MOCK_FLOWS);
  const [expandedFlow, setExpandedFlow] = useState<string>('1');

  const toggleExpand = (id: string) => {
    setExpandedFlow(prev => prev === id ? '' : id);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <GitBranch className="h-6 w-6 text-purple-600" />
            多级审批流
          </h1>
          <p className="text-gray-500 mt-1">配置高风险操作的多级审批流程（初审→复审→终审）</p>
        </div>
        <Button className="gap-2">
          <Plus className="h-4 w-4" /> 新建审批流
        </Button>
      </div>

      {/* Active Approval Cases */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-500" />
            当前待审批事项
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              { name: '全球AI算力ETF', type: '资产首发', level: '2/3 复审中', approver: '合规经理' },
              { name: 'XYZ Capital Ltd.', type: '合格机构投资者', level: '1/2 资料审核', approver: 'KYC专员' },
              { name: '申购 $500,000', type: '大额交易', level: '2/2 管理层审核', approver: 'COO' },
            ].map((item, idx) => (
              <div key={idx} className="flex items-center justify-between p-3 bg-amber-50 border border-amber-200 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-gray-900">{item.name}</p>
                  <p className="text-xs text-gray-500">{item.type} · {item.level}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="gap-1"><UserCheck className="h-3 w-3" /> {item.approver}</Badge>
                  <Button size="sm">审批</Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Approval Flow Configuration */}
      <div className="space-y-4">
        {flows.map(flow => (
          <Card key={flow.id}>
            <CardHeader className="pb-2 cursor-pointer" onClick={() => toggleExpand(flow.id)}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <CardTitle className="text-base">{flow.name}</CardTitle>
                  <Badge variant="outline">{CATEGORY_LABELS[flow.category]}</Badge>
                  <Badge variant={flow.enabled ? 'default' : 'secondary'} className={flow.enabled ? 'bg-emerald-100 text-emerald-700' : ''}>
                    {flow.enabled ? '已启用' : '已禁用'}
                  </Badge>
                </div>
                {expandedFlow === flow.id ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
              </div>
            </CardHeader>
            {expandedFlow === flow.id && (
              <CardContent>
                <div className="space-y-4">
                  {/* Flow Visualization */}
                  <div className="flex items-center gap-2 flex-wrap p-4 bg-gray-50 rounded-lg">
                    {flow.levels.map((level, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <div className="flex flex-col items-center p-3 bg-white border rounded-lg min-w-[120px]">
                          <div className="flex items-center gap-1 mb-1">
                            <span className="text-xs font-medium text-gray-500">第{level.level}级</span>
                            <Badge variant="secondary" className="text-xs">{level.name}</Badge>
                          </div>
                          <div className="flex flex-col items-center gap-1">
                            {level.approvers.map((approver, aIdx) => (
                              <span key={aIdx} className="text-xs text-gray-700 flex items-center gap-1">
                                <UserCheck className="h-3 w-3" /> {approver}
                              </span>
                            ))}
                          </div>
                          {level.autoApproveBelow && (
                            <span className="text-xs text-emerald-600 mt-1">≤${level.autoApproveBelow.toLocaleString()} 自动通过</span>
                          )}
                        </div>
                        {idx < flow.levels.length - 1 && <ArrowRight className="h-4 w-4 text-gray-400" />}
                      </div>
                    ))}
                  </div>

                  {/* Level Details */}
                  {flow.levels.map((level, idx) => (
                    <div key={idx} className="flex items-center gap-4 p-3 border rounded-lg">
                      <div className="flex items-center gap-2 min-w-[100px]">
                        <span className="text-sm font-medium">第{level.level}级: {level.name}</span>
                      </div>
                      <div className="flex-1">
                        <p className="text-xs text-gray-500">审批人: {level.approvers.join(', ')}</p>
                        {level.autoApproveBelow && <p className="text-xs text-emerald-600">自动通过阈值: ≤${level.autoApproveBelow.toLocaleString()}</p>}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1"
                        onClick={() => {
                          toast.success('已进入审批流配置模式', {
                            description: `${flow.name} 的演示配置入口已触发，可继续扩展为规则编辑器。`,
                          });
                        }}
                      ><Settings className="h-3 w-3" /> 配置</Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
