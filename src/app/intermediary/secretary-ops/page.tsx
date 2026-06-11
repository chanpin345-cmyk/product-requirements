'use client';

import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { CalendarClock, ClipboardList, FileText, LineChart, Users, Building2 } from 'lucide-react';
import { toast } from 'sonner';
import { getStoredProducts, saveStoredProducts, type Product } from '@/lib/product-utils';
import {
  getStoredIssuerTaskAssignments,
  type IssuerTaskAssignment,
  updateIssuerTaskAssignmentById,
} from '@/lib/intermediary-task-assignments';
import { buildRwaAssetView } from '@/lib/rwa-asset-view';
import { getRwaWorkflowState, upsertRwaWorkflowState } from '@/lib/rwa-workflow-state';
import { appendTaskOperationLog } from '@/lib/task-operation-log';
import { INTERMEDIARY_UPLOAD_HELPER_TEXT } from '@/lib/intermediary-upload-rules';

type SecretaryTaskStatus = '待处理' | '进行中' | '已完成' | '需补正';
type SecretaryTaskCategory = 'nav' | 'annual-yield' | 'dividend';

interface SecretaryTask {
  id: string;
  title: string;
  dueDate: string;
  status: SecretaryTaskStatus;
  sourceNode: string;
}

interface SecretaryProject {
  id: string;
  name: string;
  code: string;
  issuer: string;
  status: string;
  nav: string;
  annualYield: string;
  investorCount: number;
  nextFiling: string;
  latestBoardMeeting: string;
  investors: Array<{ name: string; type: string; amount: string; status: string }>;
  filings: Array<{ item: string; deadline: string; owner: string; status: string }>;
  tasks: SecretaryTask[];
}

function toSecretaryTaskStatus(status: 'assigned' | 'in_progress' | 'completed' | 'blocked'): SecretaryTaskStatus {
  if (status === 'completed') return '已完成';
  if (status === 'in_progress') return '进行中';
  if (status === 'blocked') return '需补正';
  return '待处理';
}

function toLifecycleLabel(status: Product['status']) {
  if (status === 'approved') return '已上线/已通过';
  if (status === 'pending_review') return '审核中';
  if (status === 'rejected') return '已驳回';
  if (status === 'suspended') return '已暂停';
  return '草稿';
}

function buildSecretaryProjects(products: Product[]): SecretaryProject[] {
  const assignments = getStoredIssuerTaskAssignments().filter((item) => item.intermediaryType === 'fund_secretary');
  const groupedByAsset = assignments.reduce<Record<string, typeof assignments>>((acc, assignment) => {
    if (!acc[assignment.assetId]) acc[assignment.assetId] = [];
    acc[assignment.assetId].push(assignment);
    return acc;
  }, {});

  const projects: SecretaryProject[] = [];

  Object.entries(groupedByAsset).forEach(([assetId, assetAssignments]) => {
    const product = products.find((item) => item.id === assetId);
    if (!product) return;
    const assetView = buildRwaAssetView(product);
    const sortedByDueDate = [...assetAssignments].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const nextDue = sortedByDueDate.find((item) => item.status !== 'completed') || sortedByDueDate[0];
    const latestTask = assetAssignments.find((item) => item.status === 'in_progress') || assetAssignments[0];

    const nextProject: SecretaryProject = {
        id: product.id,
        name: product.name,
        code: product.code,
        issuer: product.issuerName,
        status: toLifecycleLabel(product.status),
        nav: (product.initialNav || assetView.nav || 1).toFixed(4),
        annualYield: `${product.expectedReturn.toFixed(1)}%`,
        investorCount: assetView.investorCount,
        nextFiling: `${nextDue.dueDate} ${nextDue.taskType}`,
        latestBoardMeeting: `${latestTask.dueDate} ${latestTask.taskType}`,
        investors: [
          { name: 'Harbor Family Office', type: '机构', amount: `${product.currency || 'USD'} 3,200,000`, status: '已签署认购协议' },
          { name: 'Liu Yifan', type: '合格个人', amount: `${product.currency || 'USD'} 420,000`, status: '待份额确认' },
        ],
        filings: assetAssignments.map((assignment) => ({
          item: assignment.taskType,
          deadline: assignment.dueDate,
          owner: '基金秘书',
          status: toSecretaryTaskStatus(assignment.status),
        })),
        tasks: assetAssignments.map((assignment) => ({
          id: assignment.id,
          title: assignment.taskType,
          dueDate: assignment.dueDate,
          status: toSecretaryTaskStatus(assignment.status),
          sourceNode: assignment.sourceNode,
        })),
      };

    projects.push(nextProject);
  });

  return projects.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
}

function buildSecretaryDemoFallback(products: Product[]): SecretaryProject[] {
  return products
    .slice(0, 4)
    .map((product, index) => {
      const assetView = buildRwaAssetView(product);
      const nowDate = new Date();
      nowDate.setDate(nowDate.getDate() + 7 + index * 2);
      const dueDate = nowDate.toISOString().slice(0, 10);
      const navValue = (product.initialNav || assetView.nav || 1).toFixed(4);
      return {
        id: product.id,
        name: product.name,
        code: product.code,
        issuer: product.issuerName,
        status: toLifecycleLabel(product.status),
        nav: navValue,
        annualYield: `${product.expectedReturn.toFixed(1)}%`,
        investorCount: assetView.investorCount || 2 + index,
        nextFiling: `${dueDate} 基金治理文件更新`,
        latestBoardMeeting: `${dueDate} 净值与分红披露会议`,
        investors: [
          { name: 'Harbor Family Office', type: '机构', amount: `${product.currency || 'USD'} 3,200,000`, status: '已签署认购协议' },
          { name: 'Liu Yifan', type: '合格个人', amount: `${product.currency || 'USD'} 420,000`, status: '待份额确认' },
        ],
        filings: [
          { item: '更新净值披露说明', deadline: dueDate, owner: '基金秘书', status: '待处理' as SecretaryTaskStatus },
          { item: '维护预估年化收益口径', deadline: dueDate, owner: '基金秘书', status: '进行中' as SecretaryTaskStatus },
          { item: '上传分红方案与董事会纪要', deadline: dueDate, owner: '基金秘书', status: '待处理' as SecretaryTaskStatus },
        ],
        tasks: [
          { id: `fallback_${product.id}_1`, title: '维护净值与分红披露', dueDate, status: '待处理' as SecretaryTaskStatus, sourceNode: '发行方协作 · 基金秘书补件' },
          { id: `fallback_${product.id}_2`, title: '上传基金治理文件', dueDate, status: '进行中' as SecretaryTaskStatus, sourceNode: '发行方协作 · 治理归档' },
        ],
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
}

function resolveTaskCategory(taskType: string): SecretaryTaskCategory | null {
  const text = taskType.toLowerCase();
  if (text.includes('nav') || text.includes('净值')) return 'nav';
  if (text.includes('年化') || text.includes('收益')) return 'annual-yield';
  if (text.includes('分红')) return 'dividend';
  return null;
}

function findTaskByCategory(tasks: SecretaryTask[], category: SecretaryTaskCategory) {
  return tasks.find((task) => resolveTaskCategory(task.title) === category) || null;
}

export default function IntermediarySecretaryOpsPage() {
  const [projects, setProjects] = useState<SecretaryProject[]>(() => {
    const productStore = getStoredProducts();
    const fromAssignments = buildSecretaryProjects(productStore);
    if (fromAssignments.length >= 3) return fromAssignments;
    const existingIds = new Set(fromAssignments.map((item) => item.id));
    const fallback = buildSecretaryDemoFallback(productStore).filter((item) => !existingIds.has(item.id));
    return [...fromAssignments, ...fallback].slice(0, 4);
  });

  const [selectedId, setSelectedId] = useState(projects[0]?.id || '');
  const selectedProject = useMemo(
    () => projects.find((item) => item.id === selectedId) || projects[0] || null,
    [projects, selectedId],
  );
  const [activeTab, setActiveTab] = useState('overview');

  const [navDraft, setNavDraft] = useState(selectedProject?.nav || '1.0000');
  const [yieldDraft, setYieldDraft] = useState(selectedProject?.annualYield || '0.0%');
  const [dividendDraft, setDividendDraft] = useState('季度分红 4.2%');
  const [noteDraft, setNoteDraft] = useState('根据董事会审议结果更新净值与收益披露口径。');
  const [documentDraft, setDocumentDraft] = useState('基金秘书_净值与分红维护说明.pdf');

  const refreshProjects = (projectId?: string) => {
    const latestProducts = getStoredProducts();
    const refreshedFromAssignments = buildSecretaryProjects(latestProducts);
    const refreshed =
      refreshedFromAssignments.length >= 3
        ? refreshedFromAssignments
        : [
            ...refreshedFromAssignments,
            ...buildSecretaryDemoFallback(latestProducts).filter(
              (item) => !new Set(refreshedFromAssignments.map((row) => row.id)).has(item.id),
            ),
          ].slice(0, 4);
    setProjects(refreshed);
    const targetProject = refreshed.find((item) => item.id === (projectId || selectedProject?.id)) || refreshed[0];
    if (!targetProject) return;
    setSelectedId(targetProject.id);
    setNavDraft(targetProject.nav);
    setYieldDraft(targetProject.annualYield);
    const workflow = getRwaWorkflowState(targetProject.id);
    setDividendDraft(workflow.secretaryMaintenance?.dividendRate || '季度分红 4.2%');
    setDocumentDraft(workflow.secretaryMaintenance?.documentNames?.join('；') || '基金秘书_净值与分红维护说明.pdf');
  };

  const getTaskAssignmentById = (taskId: string): IssuerTaskAssignment | null => {
    const assignment = getStoredIssuerTaskAssignments().find((item) => item.id === taskId);
    return assignment || null;
  };

  const getCurrentTask = (category: SecretaryTaskCategory) => {
    if (!selectedProject) return null;
    return findTaskByCategory(selectedProject.tasks, category);
  };

  const handleStartTask = (category: SecretaryTaskCategory) => {
    if (!selectedProject) return;
    const task = getCurrentTask(category);
    if (!task) {
      toast.error('当前项目暂无该类别任务', {
        description: '请先让发行方在任务指派台给基金秘书下发对应任务。',
      });
      return;
    }
    const assignment = getTaskAssignmentById(task.id);
    if (!assignment) {
      toast.warning('当前为演示默认任务，暂不可回传状态');
      return;
    }
    if (assignment.status === 'completed') {
      toast.info('该任务已完成');
      return;
    }
    updateIssuerTaskAssignmentById(assignment.id, {
      status: 'in_progress',
    });
    appendTaskOperationLog({
      assignmentId: assignment.id,
      assetId: assignment.assetId,
      assetName: assignment.assetName,
      intermediaryId: assignment.intermediaryId,
      intermediaryName: assignment.intermediaryName,
      intermediaryType: assignment.intermediaryType,
      taskType: assignment.taskType,
      operation: 'started',
      operator: '基金秘书',
      detail: `基金秘书已开始处理「${assignment.taskType}」。`,
      dueDate: assignment.dueDate,
    });
    refreshProjects(selectedProject.id);
    toast.success('任务已标记为进行中');
  };

  const handleProjectChange = (projectId: string) => {
    const next = projects.find((item) => item.id === projectId) || null;
    if (!next) return;
    setSelectedId(next.id);
    setNavDraft(next.nav);
    setYieldDraft(next.annualYield);
    const workflow = getRwaWorkflowState(next.id);
    setDividendDraft(workflow.secretaryMaintenance?.dividendRate || '季度分红 4.2%');
    setDocumentDraft(workflow.secretaryMaintenance?.documentNames?.join('；') || '基金秘书_净值与分红维护说明.pdf');
    setNoteDraft('根据最新会议决议与项目披露要求更新。');
  };

  const handleSave = (category: SecretaryTaskCategory) => {
    if (!selectedProject) return;
    const navValue = Number.parseFloat(navDraft);
    const normalizedYield = Number.parseFloat(yieldDraft.replace('%', ''));
    if (category === 'nav' && (Number.isNaN(navValue) || navValue <= 0)) {
      toast.error('请填写有效 NAV 数值');
      return;
    }
    if (category === 'annual-yield' && Number.isNaN(normalizedYield)) {
      toast.error('请填写有效年化收益');
      return;
    }
    const fallbackNav = Number.parseFloat(selectedProject.nav);
    const fallbackYield = Number.parseFloat(selectedProject.annualYield.replace('%', ''));
    const finalNav = Number.isNaN(navValue) || navValue <= 0 ? fallbackNav : navValue;
    const finalYield = Number.isNaN(normalizedYield) ? fallbackYield : normalizedYield;

    const products = getStoredProducts();
    const index = products.findIndex((item) => item.id === selectedProject.id);
    if (index >= 0) {
      products[index] = {
        ...products[index],
        initialNav: finalNav,
        expectedReturn: finalYield,
        updatedAt: new Date().toISOString(),
      };
      saveStoredProducts(products);
    }

    upsertRwaWorkflowState(
      selectedProject.id,
      {
        lastUpdatedBy: '基金秘书',
        latestStatusNote: '基金秘书已更新净值、预估年化、分红安排并上传相关说明文件。',
        secretaryMaintenance: {
          nav: finalNav,
          annualYield: finalYield,
          dividendRate: dividendDraft,
          notes: noteDraft,
          documentNames: documentDraft
            .split(/[；;\n]/)
            .map((item) => item.trim())
            .filter(Boolean),
          updatedAt: new Date().toISOString(),
          updatedBy: '基金秘书',
        },
      },
      products[index] || undefined,
    );

    const task = getCurrentTask(category);
    const assignment = task ? getTaskAssignmentById(task.id) : null;
    if (assignment) {
      updateIssuerTaskAssignmentById(assignment.id, {
        status: 'completed',
      });
      appendTaskOperationLog({
        assignmentId: assignment.id,
        assetId: assignment.assetId,
        assetName: assignment.assetName,
        intermediaryId: assignment.intermediaryId,
        intermediaryName: assignment.intermediaryName,
        intermediaryType: assignment.intermediaryType,
        taskType: assignment.taskType,
        operation: 'submitted',
        operator: '基金秘书',
        detail: `基金秘书已完成并提交「${assignment.taskType}」处理结果。`,
        dueDate: assignment.dueDate,
      });
    }

    refreshProjects(selectedProject.id);
    const savedLabel = category === 'nav'
      ? 'NAV净值'
      : category === 'annual-yield'
        ? '预估年化收益'
        : '分红维护';
    toast.success('基金秘书维护结果已保存', {
      description: `${selectedProject.name} 的${savedLabel}内容已同步共享数据，并更新任务状态。`,
    });
  };

  if (!selectedProject) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-gray-900">基金秘书总览</h1>
        <Card>
          <CardContent className="p-8 text-center text-sm text-gray-500">
            暂无已指派给基金秘书的项目。请先在发行方门户为资产指定基金秘书并下发任务。
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">基金秘书总览</h1>
          <p className="mt-1 text-gray-500">查看参与的 RWA 项目全量资料、投资者摘要、法定申报事项，并维护 NAV 与年化收益。</p>
        </div>
        <Badge className="bg-cyan-100 text-cyan-700">基金秘书专属演示后台</Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Building2 className="h-5 w-5 text-cyan-600" />
              参与项目
            </CardTitle>
            <CardDescription>基金秘书可查看其参与的 RWA 项目全量信息与治理事项。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {projects.map((project) => (
              <button
                key={project.id}
                type="button"
                onClick={() => handleProjectChange(project.id)}
                className={`w-full rounded-lg border p-4 text-left transition ${selectedId === project.id ? 'border-cyan-400 bg-cyan-50' : 'border-slate-200 bg-white hover:border-slate-300'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium text-gray-900">{project.name}</p>
                  <Badge variant="outline">{project.status}</Badge>
                </div>
                <p className="mt-1 text-xs text-gray-500">{project.code} · {project.issuer}</p>
                <p className="mt-2 text-xs text-gray-600">下个申报：{project.nextFiling}</p>
              </button>
            ))}
          </CardContent>
        </Card>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList>
            <TabsTrigger value="overview">项目总览</TabsTrigger>
            <TabsTrigger value="investors">投资者摘要</TabsTrigger>
            <TabsTrigger value="filings">法定申报</TabsTrigger>
            <TabsTrigger value="nav">NAV净值维护</TabsTrigger>
            <TabsTrigger value="annual-yield">预估年化收益</TabsTrigger>
            <TabsTrigger value="dividend">分红维护</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <div className="grid gap-4 md:grid-cols-4">
              <Card><CardContent className="p-4"><p className="text-sm text-gray-500">当前 NAV</p><p className="mt-2 text-2xl font-bold">{selectedProject.nav}</p></CardContent></Card>
              <Card><CardContent className="p-4"><p className="text-sm text-gray-500">年化收益</p><p className="mt-2 text-2xl font-bold">{selectedProject.annualYield}</p></CardContent></Card>
              <Card><CardContent className="p-4"><p className="text-sm text-gray-500">投资者数量</p><p className="mt-2 text-2xl font-bold">{selectedProject.investorCount}</p></CardContent></Card>
              <Card><CardContent className="p-4"><p className="text-sm text-gray-500">最近治理任务</p><p className="mt-2 text-sm font-medium text-gray-900">{selectedProject.latestBoardMeeting}</p></CardContent></Card>
            </div>
            <Card className="mt-4 border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ClipboardList className="h-5 w-5 text-cyan-600" />
                  基金秘书职责边界
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 text-sm text-gray-600 md:grid-cols-3">
                <div className="rounded-lg border bg-slate-50 p-4">法定申报与年审：NAR1、BR 续期、SCR、董事/股东/注册地址变更。</div>
                <div className="rounded-lg border bg-slate-50 p-4">基金治理与会议事务：董事会、股东会、投决会决议与纪要归档。</div>
                <div className="rounded-lg border bg-slate-50 p-4">运营支持：维护 NAV、年化收益、披露节奏，协同律师/审计/托管机构。</div>
              </CardContent>
            </Card>

            <Card className="mt-4 border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="text-lg">发行方指派任务（共享数据）</CardTitle>
                <CardDescription>以下任务来自发行方门户的服务机构指派，和「项目协作」页保持同源。</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {selectedProject.tasks.map((task) => (
                  <div key={task.id} className="rounded-lg border bg-white p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium text-gray-900">{task.title}</p>
                      <Badge variant="outline">{task.status}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-gray-500">来源节点：{task.sourceNode} · 截止：{task.dueDate}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="investors">
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Users className="h-5 w-5 text-cyan-600" />
                  投资者摘要（只读）
                </CardTitle>
                <CardDescription>基金秘书仅查看参与项目的投资者信息摘要，不直接操作认购与白名单。</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {selectedProject.investors.map((investor) => (
                  <div key={`${selectedProject.id}-${investor.name}`} className="rounded-lg border bg-white p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium text-gray-900">{investor.name}</p>
                      <Badge variant="outline">{investor.type}</Badge>
                    </div>
                    <p className="mt-2 text-sm text-gray-600">认购金额：{investor.amount}</p>
                    <p className="mt-1 text-xs text-gray-500">状态：{investor.status}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="filings">
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <CalendarClock className="h-5 w-5 text-cyan-600" />
                  法定申报与会议档案
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {selectedProject.filings.map((item) => (
                  <div key={`${selectedProject.id}-${item.item}`} className="rounded-lg border bg-white p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-medium text-gray-900">{item.item}</p>
                        <p className="mt-1 text-xs text-gray-500">责任人：{item.owner}</p>
                      </div>
                      <Badge variant="outline">{item.status}</Badge>
                    </div>
                    <p className="mt-2 text-sm text-gray-600">截止时间：{item.deadline}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="nav">
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <LineChart className="h-5 w-5 text-cyan-600" />
                  NAV净值维护
                </CardTitle>
                <CardDescription>维护项目当前 NAV，并上传相关说明文件，同步到共享项目数据。</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-3">
                  {(() => {
                    const task = getCurrentTask('nav');
                    return task ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-cyan-900">
                        <div>
                          <p className="font-semibold">关联任务：{task.title}</p>
                          <p className="mt-1">状态：{task.status} · 截止：{task.dueDate}</p>
                        </div>
                        <Button size="sm" variant="outline" className="border-cyan-300 bg-white text-cyan-700" onClick={() => handleStartTask('nav')}>
                          开始处理
                        </Button>
                      </div>
                    ) : (
                      <p className="text-xs text-cyan-900">当前资产暂无 NAV 维护任务，请先在发行方门户下发任务。</p>
                    );
                  })()}
                </div>
                <div className="space-y-2">
                  <Label>当前 NAV</Label>
                  <Input value={navDraft} onChange={(e) => setNavDraft(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>相关文件</Label>
                  <Input value={documentDraft} onChange={(e) => setDocumentDraft(e.target.value)} placeholder="示例：基金秘书_净值与分红维护说明.pdf；董事会决议.pdf" />
                  <p className="text-xs text-muted-foreground">多个文件可用分号分隔，{INTERMEDIARY_UPLOAD_HELPER_TEXT}。</p>
                </div>
                <div className="space-y-2">
                  <Label>维护说明</Label>
                  <Textarea value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} />
                </div>
                <div className="rounded-lg border bg-slate-50 p-4 text-sm text-gray-600">
                  当前维护结果会同步到基金秘书后台摘要、发行方协作状态、管理后台审核详情与投资者披露数据，用于演示基金秘书在治理协同中的职责闭环。
                </div>
                <Button onClick={() => handleSave('nav')} className="bg-cyan-600 hover:bg-cyan-700">
                  <FileText className="mr-2 h-4 w-4" />
                  保存并提交 NAV 维护结果
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="annual-yield">
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <LineChart className="h-5 w-5 text-cyan-600" />
                  预估年化收益维护
                </CardTitle>
                <CardDescription>维护项目预估年化收益口径，并同步相关说明文件。</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-3">
                  {(() => {
                    const task = getCurrentTask('annual-yield');
                    return task ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-cyan-900">
                        <div>
                          <p className="font-semibold">关联任务：{task.title}</p>
                          <p className="mt-1">状态：{task.status} · 截止：{task.dueDate}</p>
                        </div>
                        <Button size="sm" variant="outline" className="border-cyan-300 bg-white text-cyan-700" onClick={() => handleStartTask('annual-yield')}>
                          开始处理
                        </Button>
                      </div>
                    ) : (
                      <p className="text-xs text-cyan-900">当前资产暂无预估年化收益任务，请先在发行方门户下发任务。</p>
                    );
                  })()}
                </div>
                <div className="space-y-2">
                  <Label>年化收益</Label>
                  <Input value={yieldDraft} onChange={(e) => setYieldDraft(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>相关文件</Label>
                  <Input value={documentDraft} onChange={(e) => setDocumentDraft(e.target.value)} placeholder="示例：基金秘书_年化收益口径说明.pdf；董事会决议.pdf" />
                  <p className="text-xs text-muted-foreground">多个文件可用分号分隔，{INTERMEDIARY_UPLOAD_HELPER_TEXT}。</p>
                </div>
                <div className="space-y-2">
                  <Label>维护说明</Label>
                  <Textarea value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} />
                </div>
                <div className="rounded-lg border bg-slate-50 p-4 text-sm text-gray-600">
                  当前维护结果会同步到基金秘书后台摘要、发行方协作状态、管理后台审核详情与投资者披露数据，用于演示基金秘书在治理协同中的职责闭环。
                </div>
                <Button onClick={() => handleSave('annual-yield')} className="bg-cyan-600 hover:bg-cyan-700">
                  <FileText className="mr-2 h-4 w-4" />
                  保存并提交年化收益维护结果
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="dividend">
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <LineChart className="h-5 w-5 text-cyan-600" />
                  分红维护
                </CardTitle>
                <CardDescription>维护项目分红安排，并上传相关说明文件。</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-3">
                  {(() => {
                    const task = getCurrentTask('dividend');
                    return task ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-cyan-900">
                        <div>
                          <p className="font-semibold">关联任务：{task.title}</p>
                          <p className="mt-1">状态：{task.status} · 截止：{task.dueDate}</p>
                        </div>
                        <Button size="sm" variant="outline" className="border-cyan-300 bg-white text-cyan-700" onClick={() => handleStartTask('dividend')}>
                          开始处理
                        </Button>
                      </div>
                    ) : (
                      <p className="text-xs text-cyan-900">当前资产暂无分红维护任务，请先在发行方门户下发任务。</p>
                    );
                  })()}
                </div>
                <div className="space-y-2">
                  <Label>分红安排</Label>
                  <Input value={dividendDraft} onChange={(e) => setDividendDraft(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>相关文件</Label>
                  <Input value={documentDraft} onChange={(e) => setDocumentDraft(e.target.value)} placeholder="示例：基金秘书_分红方案说明.pdf；董事会决议.pdf" />
                  <p className="text-xs text-muted-foreground">多个文件可用分号分隔，{INTERMEDIARY_UPLOAD_HELPER_TEXT}。</p>
                </div>
                <div className="space-y-2">
                  <Label>维护说明</Label>
                  <Textarea value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} />
                </div>
                <div className="rounded-lg border bg-slate-50 p-4 text-sm text-gray-600">
                  当前维护结果会同步到基金秘书后台摘要、发行方协作状态、管理后台审核详情与投资者披露数据，用于演示基金秘书在治理协同中的职责闭环。
                </div>
                <Button onClick={() => handleSave('dividend')} className="bg-cyan-600 hover:bg-cyan-700">
                  <FileText className="mr-2 h-4 w-4" />
                  保存并提交分红维护结果
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
