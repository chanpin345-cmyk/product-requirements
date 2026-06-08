'use client';

import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Vote, Users, Clock, CheckCircle, AlertTriangle, Gavel, ThumbsUp, ThumbsDown } from 'lucide-react';
import { toast } from 'sonner';

interface Proposal {
  id: string;
  title: string;
  description: string;
  type: 'freeze' | 'unfreeze' | 'parameter_change' | 'upgrade';
  status: 'active' | 'passed' | 'rejected' | 'executed';
  proposer: string;
  forVotes: number;
  againstVotes: number;
  totalVoters: number;
  quorum: number;
  startTime: string;
  endTime: string;
  assetName: string;
}

const MOCK_PROPOSALS: Proposal[] = [
  { id: 'p1', title: '冻结：科技创新股权基金', description: '因发现该基金底层资产存在估值异常，提议暂时冻结该RWA资产的所有交易。冻结后持仓用户将无法赎回和转账。', type: 'freeze', status: 'active', proposer: '0x742d...3a1b', forVotes: 580000, againstVotes: 120000, totalVoters: 234, quorum: 500000, startTime: '2026-05-10', endTime: '2026-05-17', assetName: '科技创新股权基金' },
  { id: 'p2', title: '解冻：绿色能源基础设施基金', description: '审计报告已更新完成，风险因素已消除，提议恢复该RWA资产的正常交易。', type: 'unfreeze', status: 'passed', proposer: '0x9i0j...1k2l', forVotes: 720000, againstVotes: 80000, totalVoters: 312, quorum: 500000, startTime: '2026-05-01', endTime: '2026-05-08', assetName: '绿色能源基础设施基金' },
  { id: 'p3', title: '参数调整：亚太投资级债券基金最低申购额', description: '提议将该基金的最低申购金额从$1,000调整为$500，以降低投资门槛，吸引更多散户投资者。', type: 'parameter_change', status: 'executed', proposer: '0x5k3m...7n8o', forVotes: 650000, againstVotes: 150000, totalVoters: 278, quorum: 500000, startTime: '2026-04-20', endTime: '2026-04-27', assetName: '亚太投资级债券基金' },
  { id: 'p4', title: '合约升级：全球美元货币市场基金', description: '提议将合约升级至v2.1版本，新增自动再投资功能和批量分红能力。', type: 'upgrade', status: 'rejected', proposer: '0x2p4q...6r7s', forVotes: 280000, againstVotes: 450000, totalVoters: 189, quorum: 500000, startTime: '2026-04-10', endTime: '2026-04-17', assetName: '全球美元货币市场基金' },
];

const TYPE_LABELS = { freeze: { label: '冻结', color: 'bg-red-100 text-red-700' }, unfreeze: { label: '解冻', color: 'bg-green-100 text-green-700' }, parameter_change: { label: '参数调整', color: 'bg-blue-100 text-blue-700' }, upgrade: { label: '合约升级', color: 'bg-purple-100 text-purple-700' } };
const STATUS_LABELS = { active: { label: '投票中', color: 'bg-amber-100 text-amber-700' }, passed: { label: '已通过', color: 'bg-green-100 text-green-700' }, rejected: { label: '已拒绝', color: 'bg-red-100 text-red-700' }, executed: { label: '已执行', color: 'bg-blue-100 text-blue-700' } };

export default function DaoGovernancePage() {
  const [showVote, setShowVote] = useState(false);
  const [selectedProposal, setSelectedProposal] = useState<Proposal | null>(null);
  const [showNewProp, setShowNewProp] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Gavel className="h-6 w-6 text-primary" />DAO 治理</h1>
          <p className="text-muted-foreground mt-1">RWA产品重大决策的链上投票，冻结/解冻资产需先通过DAO提案</p>
        </div>
        <Button className="gap-1" onClick={() => setShowNewProp(true)}><Vote className="h-4 w-4" />创建提案</Button>
      </div>

      {/* Governance Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><Vote className="h-5 w-5 text-primary" /><div><p className="text-xs text-muted-foreground">总提案数</p><p className="font-bold">{MOCK_PROPOSALS.length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><Clock className="h-5 w-5 text-amber-500" /><div><p className="text-xs text-muted-foreground">进行中</p><p className="font-bold">{MOCK_PROPOSALS.filter(p => p.status === 'active').length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><CheckCircle className="h-5 w-5 text-green-500" /><div><p className="text-xs text-muted-foreground">已通过</p><p className="font-bold">{MOCK_PROPOSALS.filter(p => p.status === 'passed' || p.status === 'executed').length}</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><Users className="h-5 w-5 text-blue-500" /><div><p className="text-xs text-muted-foreground">参与率</p><p className="font-bold">68.5%</p></div></div></CardContent></Card>
      </div>

      {/* Proposals */}
      <div className="space-y-4">
        {MOCK_PROPOSALS.map(proposal => {
          const totalVotes = proposal.forVotes + proposal.againstVotes;
          const forPct = totalVotes > 0 ? (proposal.forVotes / totalVotes * 100) : 0;
          const quorumPct = totalVotes / proposal.quorum * 100;
          return (
            <Card key={proposal.id} className="hover:shadow-md transition-shadow">
              <CardContent className="pt-6">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold">{proposal.title}</h3>
                      <Badge className={TYPE_LABELS[proposal.type].color}>{TYPE_LABELS[proposal.type].label}</Badge>
                      <Badge className={STATUS_LABELS[proposal.status].color}>{STATUS_LABELS[proposal.status].label}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{proposal.description}</p>
                  </div>
                </div>
                <div className="space-y-2 mt-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-1"><ThumbsUp className="h-3 w-3 text-green-500" />赞成 {proposal.forVotes.toLocaleString()}</span>
                    <span>{forPct.toFixed(1)}%</span>
                    <span className="flex items-center gap-1"><ThumbsDown className="h-3 w-3 text-red-500" />反对 {proposal.againstVotes.toLocaleString()}</span>
                  </div>
                  <div className="h-3 bg-gray-100 rounded-full overflow-hidden flex">
                    <div className="bg-green-500 h-full rounded-l-full" style={{ width: `${forPct}%` }} />
                    <div className="bg-red-500 h-full rounded-r-full" style={{ width: `${100 - forPct}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>法定人数: {quorumPct.toFixed(0)}% ({totalVotes.toLocaleString()}/{proposal.quorum.toLocaleString()})</span>
                    <span>{proposal.startTime} ~ {proposal.endTime}</span>
                  </div>
                </div>
                {proposal.status === 'active' && (
                  <div className="flex gap-2 mt-3">
                    <Button size="sm" className="gap-1" onClick={() => { setSelectedProposal(proposal); setShowVote(true); }}><ThumbsUp className="h-3 w-3" />赞成</Button>
                    <Button size="sm" variant="outline" className="gap-1 text-red-600" onClick={() => { setSelectedProposal(proposal); setShowVote(true); }}><ThumbsDown className="h-3 w-3" />反对</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Vote Dialog */}
      <Dialog open={showVote} onOpenChange={setShowVote}>
        <DialogContent>
          <DialogHeader><DialogTitle>投票确认</DialogTitle><DialogDescription>{selectedProposal?.title}</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <Textarea placeholder="投票理由（可选）" />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowVote(false)}>取消</Button>
              <Button onClick={() => {
                setShowVote(false);
                toast.success('投票成功', {
                  description: selectedProposal ? `提案「${selectedProposal.title}」已记录您的投票。` : '您的投票已提交。',
                });
              }}>确认投票</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* New Proposal Dialog */}
      <Dialog open={showNewProp} onOpenChange={setShowNewProp}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>创建提案</DialogTitle><DialogDescription>创建新的DAO治理提案</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium">提案类型</label>
              <div className="flex gap-2 mt-1">
                {Object.entries(TYPE_LABELS).map(([key, val]) => <Button key={key} variant="outline" size="sm">{val.label}</Button>)}
              </div>
            </div>
            <input className="w-full border rounded-md px-3 py-2 text-sm" placeholder="提案标题" />
            <Textarea className="min-h-[100px]" placeholder="提案描述" />
            <div className="p-3 bg-amber-50 rounded-lg text-sm text-amber-700 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>冻结/解冻提案需通过DAO投票后才可执行。投票周期7天，需达到10%法定人数。</span>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowNewProp(false)}>取消</Button>
              <Button onClick={() => {
                setShowNewProp(false);
                toast.success('提案已提交', {
                  description: '新治理提案已进入待投票状态。',
                });
              }}>提交提案</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
