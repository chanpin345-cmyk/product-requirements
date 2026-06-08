'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { CheckCircle2, Shield, BookOpen, AlertTriangle, PenTool, ArrowRight, ArrowLeft } from 'lucide-react';

const RISK_QUESTIONS = [
  { id: 'r1', question: '您的年龄段是？', options: ['18-30岁', '31-45岁', '46-60岁', '60岁以上'], scores: [1, 2, 3, 4] },
  { id: 'r2', question: '您的家庭年收入（税后）约为？', options: ['10万以下', '10-50万', '50-100万', '100万以上'], scores: [1, 2, 3, 4] },
  { id: 'r3', question: '您可用于投资的资产占家庭总资产的比例约为？', options: ['10%以下', '10%-30%', '30%-50%', '50%以上'], scores: [1, 2, 3, 4] },
  { id: 'r4', question: '您的投资期限预期是？', options: ['1年以内', '1-3年', '3-5年', '5年以上'], scores: [1, 2, 3, 4] },
  { id: 'r5', question: '如果您的投资在短期内下跌20%，您会？', options: ['立即全部卖出', '卖出部分以减少损失', '持有观望', '逢低加仓'], scores: [1, 2, 3, 4] },
  { id: 'r6', question: '您期望的年化收益率范围是？', options: ['3%-5%（低风险）', '5%-10%（中低风险）', '10%-20%（中高风险）', '20%以上（高风险）'], scores: [1, 2, 3, 4] },
  { id: 'r7', question: '您是否有稳定的非投资收入来源？', options: ['无稳定收入', '收入不稳定', '有稳定收入', '有多种稳定收入来源'], scores: [1, 2, 3, 4] },
  { id: 'r8', question: '您是否愿意承担本金损失的风险以换取更高收益？', options: ['完全不愿意', '不太愿意', '可以接受部分损失', '可以接受较大损失'], scores: [1, 2, 3, 4] },
];

const EXPERIENCE_QUESTIONS = [
  { id: 'e1', question: '您的投资经验年限是？', options: ['无经验', '1-3年', '3-5年', '5年以上'], scores: [1, 2, 3, 4] },
  { id: 'e2', question: '您投资过以下哪些资产类型？（多选可对应最高项）', options: ['银行存款/理财', '基金/债券', '股票/期货', '私募/风投/加密资产'], scores: [1, 2, 3, 4] },
  { id: 'e3', question: '您是否有过杠杆或保证金交易经验？', options: ['没有', '了解但未操作', '有过少量操作', '有丰富经验'], scores: [1, 2, 3, 4] },
  { id: 'e4', question: '您对投资组合分散化的理解程度？', options: ['不了解', '听说过但不理解', '理解基本概念', '能实际运用'], scores: [1, 2, 3, 4] },
];

const RWA_QUESTIONS = [
  { id: 'w1', question: 'RWA代币化是指什么？', options: ['将实物资产通过区块链技术转化为数字代币', '一种加密货币', '股票的另一种说法', '不确定'], scores: [4, 1, 1, 0] },
  { id: 'w2', question: 'RWA资产的主要风险包括哪些？', options: ['流动性风险、信用风险、智能合约风险、监管风险', '只有市场风险', '没有风险', '不确定'], scores: [4, 1, 0, 0] },
  { id: 'w3', question: '什么是ERC-3643合规框架？', options: ['基于ERC-20的合规代币标准，包含KYC/AML等链上合规规则', '一种交易所', '一种加密钱包', '不确定'], scores: [4, 1, 1, 0] },
  { id: 'w4', question: 'RWA资产的赎回机制通常是？', options: ['根据资产条款可能有锁仓期和赎回限制', '随时可全额赎回', '只能通过交易所卖出', '不确定'], scores: [4, 1, 1, 0] },
  { id: 'w5', question: '投资RWA资产前应关注哪些关键信息？', options: ['底层资产质量、发行方资质、合规状态、赎回条款、风险提示', '只需要看收益率', '看其他人的评价', '不确定'], scores: [4, 1, 1, 0] },
];

function getRiskLevel(score: number, max: number) {
  const pct = score / max;
  if (pct >= 0.75) return { level: '积极型', color: 'text-red-600', bg: 'bg-red-50', desc: '您风险承受能力较强，可投资中高风险产品' };
  if (pct >= 0.5) return { level: '稳健型', color: 'text-amber-600', bg: 'bg-amber-50', desc: '您风险承受能力适中，适合中低风险产品' };
  return { level: '保守型', color: 'text-green-600', bg: 'bg-green-50', desc: '您风险承受能力较低，建议投资低风险产品' };
}

export default function RiskAssessmentPage() {
  const [phase, setPhase] = useState(0); // 0=intro, 1=risk, 2=experience, 3=rwa, 4=summary, 5=sign
  const [riskAnswers, setRiskAnswers] = useState<Record<string, number>>({});
  const [expAnswers, setExpAnswers] = useState<Record<string, number>>({});
  const [rwaAnswers, setRwaAnswers] = useState<Record<string, number>>({});
  const [signed, setSigned] = useState(true);
  const [signatureName, setSignatureName] = useState('陈雨晴');
  const [completed, setCompleted] = useState(false);

  const phases = ['测评说明', '风险承受能力', '投资经验', 'RWA知识', '测评结果', '风险确认书'];
  const progress = ((phase) / (phases.length - 1)) * 100;

  const riskMaxScore = RISK_QUESTIONS.reduce((s, q) => s + Math.max(...q.scores), 0);
  const riskScore = Object.values(riskAnswers).reduce((s, v) => s + v, 0);
  const expMaxScore = EXPERIENCE_QUESTIONS.reduce((s, q) => s + Math.max(...q.scores), 0);
  const expScore = Object.values(expAnswers).reduce((s, v) => s + v, 0);
  const rwaMaxScore = RWA_QUESTIONS.reduce((s, q) => s + Math.max(...q.scores), 0);
  const rwaScore = Object.values(rwaAnswers).reduce((s, v) => s + v, 0);

  const riskResult = getRiskLevel(riskScore, riskMaxScore);
  const expResult = getRiskLevel(expScore, expMaxScore);
  const rwaPass = rwaScore >= rwaMaxScore * 0.6;

  const handleAnswer = (type: 'risk' | 'exp' | 'rwa', qid: string, scoreIdx: number) => {
    const questions = type === 'risk' ? RISK_QUESTIONS : type === 'exp' ? EXPERIENCE_QUESTIONS : RWA_QUESTIONS;
    const setter = type === 'risk' ? setRiskAnswers : type === 'exp' ? setExpAnswers : setRwaAnswers;
    const answers = type === 'risk' ? riskAnswers : type === 'exp' ? expAnswers : rwaAnswers;
    setter({ ...answers, [qid]: questions.find(q => q.id === qid)!.scores[scoreIdx] });
  };

  const canProceed = () => {
    if (phase === 1) return Object.keys(riskAnswers).length === RISK_QUESTIONS.length;
    if (phase === 2) return Object.keys(expAnswers).length === EXPERIENCE_QUESTIONS.length;
    if (phase === 3) return Object.keys(rwaAnswers).length === RWA_QUESTIONS.length;
    if (phase === 5) return signed && signatureName.length >= 2;
    return true;
  };

  const handleComplete = () => {
    setCompleted(true);
  };

  if (completed) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="max-w-lg w-full">
          <CardContent className="p-8 text-center">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="h-10 w-10 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">风险测评完成</h2>
            <p className="text-gray-500 mb-4">您已完成全部风险评估流程并签署风险确认书</p>
            <div className="bg-gray-50 rounded-lg p-4 mb-4 text-left space-y-2">
              <div className="flex justify-between"><span className="text-sm text-gray-500">风险承受能力</span><Badge className={riskResult.bg + ' ' + riskResult.color}>{riskResult.level}</Badge></div>
              <div className="flex justify-between"><span className="text-sm text-gray-500">投资经验等级</span><Badge className={expResult.bg + ' ' + expResult.color}>{expResult.level}</Badge></div>
              <div className="flex justify-between"><span className="text-sm text-gray-500">RWA知识评估</span><Badge className={rwaPass ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}>{rwaPass ? '通过' : '未通过'}</Badge></div>
              <div className="flex justify-between"><span className="text-sm text-gray-500">有效期</span><span className="text-sm font-medium">1年（至{new Date(Date.now() + 365*24*60*60*1000).toLocaleDateString()}）</span></div>
            </div>
            <p className="text-sm text-amber-600 mb-4">注意：风险测评有效期为1年，到期后需重新评估</p>
            <Button className="w-full" onClick={() => window.location.href = '/investor/assets'}>进入投资广场</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Progress */}
        <div className="mb-8">
          <div className="flex justify-between text-sm text-gray-500 mb-2">
            <span>风险评估流程</span>
            <span>{phase + 1} / {phases.length}</span>
          </div>
          <Progress value={progress} className="h-2" />
          <div className="flex justify-between mt-2">
            {phases.map((p, i) => (
              <span key={i} className={`text-xs ${i <= phase ? 'text-blue-600 font-medium' : 'text-gray-400'}`}>{p}</span>
            ))}
          </div>
        </div>

        {/* Phase 0: Intro */}
        {phase === 0 && (
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Shield className="h-5 w-5 text-blue-600" />投资者风险评估</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <p className="text-gray-600">根据监管要求，投资者在完成KYC/KYB认证后，需进行风险评估方可参与RWA资产申购。评估包括以下三个部分：</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="border rounded-lg p-4 text-center">
                  <Shield className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                  <h3 className="font-semibold text-sm">风险承受能力评估</h3>
                  <p className="text-xs text-gray-500 mt-1">评估您的风险偏好和承受能力</p>
                  <Badge className="mt-2">{RISK_QUESTIONS.length}题</Badge>
                </div>
                <div className="border rounded-lg p-4 text-center">
                  <BookOpen className="h-8 w-8 text-amber-600 mx-auto mb-2" />
                  <h3 className="font-semibold text-sm">投资经验测评</h3>
                  <p className="text-xs text-gray-500 mt-1">评估您的投资经验水平</p>
                  <Badge className="mt-2">{EXPERIENCE_QUESTIONS.length}题</Badge>
                </div>
                <div className="border rounded-lg p-4 text-center">
                  <AlertTriangle className="h-8 w-8 text-orange-600 mx-auto mb-2" />
                  <h3 className="font-semibold text-sm">RWA知识评估</h3>
                  <p className="text-xs text-gray-500 mt-1">评估您对RWA产品的认知</p>
                  <Badge className="mt-2">{RWA_QUESTIONS.length}题</Badge>
                </div>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <h4 className="font-semibold text-amber-800 text-sm flex items-center gap-1"><AlertTriangle className="h-4 w-4" />重要提示</h4>
                <ul className="text-xs text-amber-700 mt-2 space-y-1 list-disc ml-4">
                  <li>评估结果将决定您可投资的RWA产品范围</li>
                  <li>评估有效期为1年，到期后需重新评估</li>
                  <li>请如实作答，虚假申报可能导致投资损失</li>
                  <li>完成评估后需签署风险确认书方可申购</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Phase 1: Risk Tolerance */}
        {phase === 1 && (
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Shield className="h-5 w-5 text-blue-600" />风险承受能力评估</CardTitle></CardHeader>
            <CardContent className="space-y-6">
              {RISK_QUESTIONS.map((q, qi) => (
                <div key={q.id} className="space-y-2">
                  <p className="text-sm font-medium">{qi + 1}. {q.question}</p>
                  <div className="grid grid-cols-1 gap-2">
                    {q.options.map((opt, oi) => (
                      <button key={oi} onClick={() => handleAnswer('risk', q.id, oi)}
                        className={`text-left p-3 rounded-lg border text-sm transition-colors ${riskAnswers[q.id] === q.scores[oi] ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 hover:border-gray-300'}`}>
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Phase 2: Investment Experience */}
        {phase === 2 && (
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-amber-600" />投资经验测评</CardTitle></CardHeader>
            <CardContent className="space-y-6">
              {EXPERIENCE_QUESTIONS.map((q, qi) => (
                <div key={q.id} className="space-y-2">
                  <p className="text-sm font-medium">{qi + 1}. {q.question}</p>
                  <div className="grid grid-cols-1 gap-2">
                    {q.options.map((opt, oi) => (
                      <button key={oi} onClick={() => handleAnswer('exp', q.id, oi)}
                        className={`text-left p-3 rounded-lg border text-sm transition-colors ${expAnswers[q.id] === q.scores[oi] ? 'border-amber-500 bg-amber-50 text-amber-700' : 'border-gray-200 hover:border-gray-300'}`}>
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Phase 3: RWA Knowledge */}
        {phase === 3 && (
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-orange-600" />RWA知识评估</CardTitle></CardHeader>
            <CardContent className="space-y-6">
              {RWA_QUESTIONS.map((q, qi) => (
                <div key={q.id} className="space-y-2">
                  <p className="text-sm font-medium">{qi + 1}. {q.question}</p>
                  <div className="grid grid-cols-1 gap-2">
                    {q.options.map((opt, oi) => (
                      <button key={oi} onClick={() => handleAnswer('rwa', q.id, oi)}
                        className={`text-left p-3 rounded-lg border text-sm transition-colors ${rwaAnswers[q.id] === q.scores[oi] ? 'border-orange-500 bg-orange-50 text-orange-700' : 'border-gray-200 hover:border-gray-300'}`}>
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Phase 4: Summary */}
        {phase === 4 && (
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-green-600" />测评结果</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className={`rounded-lg p-4 text-center ${riskResult.bg}`}>
                  <Shield className="h-6 w-6 mx-auto mb-1 text-blue-600" />
                  <p className="text-xs text-gray-500">风险承受能力</p>
                  <p className={`text-lg font-bold ${riskResult.color}`}>{riskResult.level}</p>
                  <p className="text-xs text-gray-500">{riskScore}/{riskMaxScore}分</p>
                </div>
                <div className={`rounded-lg p-4 text-center ${expResult.bg}`}>
                  <BookOpen className="h-6 w-6 mx-auto mb-1 text-amber-600" />
                  <p className="text-xs text-gray-500">投资经验</p>
                  <p className={`text-lg font-bold ${expResult.color}`}>{expResult.level}</p>
                  <p className="text-xs text-gray-500">{expScore}/{expMaxScore}分</p>
                </div>
                <div className={`rounded-lg p-4 text-center ${rwaPass ? 'bg-green-50' : 'bg-red-50'}`}>
                  <AlertTriangle className="h-6 w-6 mx-auto mb-1 text-orange-600" />
                  <p className="text-xs text-gray-500">RWA知识</p>
                  <p className={`text-lg font-bold ${rwaPass ? 'text-green-600' : 'text-red-600'}`}>{rwaPass ? '通过' : '未通过'}</p>
                  <p className="text-xs text-gray-500">{rwaScore}/{rwaMaxScore}分（需≥60%）</p>
                </div>
              </div>
              <div className="bg-blue-50 rounded-lg p-4">
                <h4 className="font-semibold text-blue-800 text-sm">投资范围</h4>
                <p className="text-xs text-blue-700 mt-1">{riskResult.desc}</p>
                {riskResult.level === '保守型' && <p className="text-xs text-blue-700">可投资产品：货币市场基金、固定收益基金</p>}
                {riskResult.level === '稳健型' && <p className="text-xs text-blue-700">可投资产品：货币市场基金、固定收益基金、股票基金/ETF</p>}
                {riskResult.level === '积极型' && <p className="text-xs text-blue-700">可投资产品：全部RWA资产类型</p>}
              </div>
              {!rwaPass && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <p className="text-sm text-red-700 font-medium">RWA知识评估未通过</p>
                  <p className="text-xs text-red-600 mt-1">您需要重新进行RWA知识评估并达到60%以上才能继续</p>
                  <Button variant="outline" size="sm" className="mt-2" onClick={() => { setRwaAnswers({}); setPhase(3); }}>重新评估RWA知识</Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Phase 5: Risk Confirmation */}
        {phase === 5 && (
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><PenTool className="h-5 w-5 text-purple-600" />风险确认书签署</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-gray-50 border rounded-lg p-4 max-h-64 overflow-y-auto text-sm text-gray-700 space-y-3">
                <h3 className="font-bold text-center">RWA资产投资风险确认书</h3>
                <p>本人已充分阅读并理解以下内容，确认自愿投资RWA代币化资产：</p>
                <p><strong>一、特殊风险揭示</strong></p>
                <ol className="list-decimal ml-4 space-y-1">
                  <li>RWA资产底层为实物资产，其价值可能因市场变化而波动，存在投资本金损失的风险。</li>
                  <li>RWA代币可能存在流动性不足的风险，在市场低迷时可能无法及时赎回或转让。</li>
                  <li>区块链技术存在智能合约漏洞、网络攻击等技术风险，可能导致资产损失。</li>
                  <li>监管政策变化可能影响RWA资产的合法性和交易方式。</li>
                  <li>跨境投资涉及汇率风险、法律适用风险和司法管辖风险。</li>
                  <li>锁仓期内无法赎回或转让，存在流动性锁定风险。</li>
                </ol>
                <p><strong>二、投资者声明</strong></p>
                <ol className="list-decimal ml-4 space-y-1">
                  <li>本人已完成风险承受能力评估，评估结果为「{riskResult.level}」，与本人实际情况相符。</li>
                  <li>本人已完成投资经验测评，了解自身投资经验水平。</li>
                  <li>本人已通过RWA知识评估，充分理解RWA代币化资产的运作机制和风险特征。</li>
                  <li>本人的投资决策基于独立判断，未受任何不当诱导或胁迫。</li>
                  <li>本人确认承担因投资RWA资产可能产生的全部投资风险和损失。</li>
                </ol>
                <p><strong>三、有效期</strong></p>
                <p>本确认书自签署之日起生效，有效期与风险评估有效期一致（1年）。到期后需重新评估并签署。</p>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <p className="text-xs text-amber-700">请仔细阅读上述风险确认书。签署前请确保您已充分理解所有风险条款。</p>
              </div>
              <div className="space-y-3">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input type="checkbox" checked={signed} onChange={(e) => setSigned(e.target.checked)} className="mt-1" />
                  <span className="text-sm">本人已仔细阅读并充分理解上述风险确认书的所有内容，确认本人自愿承担投资RWA资产的相关风险。</span>
                </label>
                <div>
                  <label className="text-sm font-medium">请输入您的姓名以确认签署</label>
                  <input type="text" value={signatureName} onChange={(e) => setSignatureName(e.target.value)}
                    placeholder="请输入与KYC认证一致的姓名" className="mt-1 w-full border rounded-lg px-3 py-2 text-sm" />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Navigation */}
        <div className="flex justify-between mt-6">
          <Button variant="outline" onClick={() => setPhase(Math.max(0, phase - 1))} disabled={phase === 0}>
            <ArrowLeft className="h-4 w-4 mr-1" />上一步
          </Button>
          <Button onClick={() => { if (phase === 5) handleComplete(); else setPhase(phase + 1); }} disabled={false}>
            {phase === 5 ? '确认签署并完成' : '下一步'}<ArrowRight className="h-4 w-4 ml-1" />
          </Button>
        </div>
      </div>
    </div>
  );
}
