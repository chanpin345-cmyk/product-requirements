'use client';

import { useMemo, useState } from 'react';
import {
  Briefcase,
  FileText,
  CheckCircle2,
  Clock,
  Eye,
  ExternalLink,
  Building2,
  Scale,
  Calculator,
  Shield,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useDemoMode } from '@/contexts/demo-mode-context';
import { DataPagination } from '@/components/common/data-pagination';

const MOCK_PROJECTS = [
  { id: 'p1', name: '华泰货币市场基金 I', type: '货币市场基金', status: 'active', chain: 'Ethereum', date: '2024-12-15', myRole: '法律意见书' },
  { id: 'p2', name: '中诚信固定收益基金 A', type: '固定收益基金', status: 'active', chain: 'Polygon', date: '2024-11-20', myRole: '审计报告' },
  { id: 'p3', name: '招商地产股权通证', type: '公司股权', status: 'reviewing', chain: 'Ethereum', date: '2025-01-10', myRole: '法律意见书' },
  { id: 'p4', name: '平安融资租赁通证', type: '融资租赁资产', status: 'completed', chain: 'Arbitrum', date: '2024-08-05', myRole: '审计报告' },
];

const MOCK_DOCUMENTS = [
  { id: 'd1', name: '华泰货币基金法律意见书', type: '法律意见书', project: '华泰货币市场基金 I', status: 'submitted', date: '2024-12-10' },
  { id: 'd2', name: '中诚信固收基金审计报告', type: '审计报告', project: '中诚信固定收益基金 A', status: 'approved', date: '2024-11-15' },
  { id: 'd3', name: '招商地产股权法律意见书', type: '法律意见书', project: '招商地产股权通证', status: 'draft', date: '2025-01-08' },
  { id: 'd4', name: '平安租赁通证审计报告', type: '审计报告', project: '平安融资租赁通证', status: 'approved', date: '2024-07-28' },
];

export default function IntermediaryBusinessPage() {
  const { currentRole } = useDemoMode();
  const [activeTab, setActiveTab] = useState('projects');
  const [projectsPage, setProjectsPage] = useState(1);
  const [documentsPage, setDocumentsPage] = useState(1);
  const PAGE_SIZE = 6;

  const paginatedProjects = useMemo(
    () => MOCK_PROJECTS.slice((projectsPage - 1) * PAGE_SIZE, projectsPage * PAGE_SIZE),
    [projectsPage]
  );

  const paginatedDocuments = useMemo(
    () => MOCK_DOCUMENTS.slice((documentsPage - 1) * PAGE_SIZE, documentsPage * PAGE_SIZE),
    [documentsPage]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">我的业务</h1>
        <p className="text-muted-foreground mt-1">查看服务过的 RWA 项目和出具的专业文件</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Briefcase className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">服务项目</p>
                <p className="text-xl font-bold">{MOCK_PROJECTS.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">进行中</p>
                <p className="text-xl font-bold">{MOCK_PROJECTS.filter(p => p.status === 'active').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                <FileText className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">出具文件</p>
                <p className="text-xl font-bold">{MOCK_DOCUMENTS.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <Clock className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">待审核文件</p>
                <p className="text-xl font-bold">{MOCK_DOCUMENTS.filter(d => d.status === 'draft').length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={(value) => {
        setActiveTab(value);
        if (value === 'projects') setProjectsPage(1);
        if (value === 'documents') setDocumentsPage(1);
      }}>
        <TabsList>
          <TabsTrigger value="projects">服务项目</TabsTrigger>
          <TabsTrigger value="documents">出具文件</TabsTrigger>
        </TabsList>

        <TabsContent value="projects" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">参与的 RWA 项目</CardTitle>
              <CardDescription>本机构提供服务的不动产通证化项目</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>项目名称</TableHead>
                    <TableHead>资产类型</TableHead>
                    <TableHead>我的角色</TableHead>
                    <TableHead>部署链</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead>日期</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedProjects.map((project) => (
                    <TableRow key={project.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="h-8 w-8 rounded bg-primary/10 flex items-center justify-center">
                            <Building2 className="h-4 w-4 text-primary" />
                          </div>
                          <span className="font-medium">{project.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{project.type}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{project.myRole}</Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{project.chain}</TableCell>
                      <TableCell>
                        <Badge className={
                          project.status === 'active' ? 'bg-green-100 text-green-700' :
                          project.status === 'reviewing' ? 'bg-amber-100 text-amber-700' :
                          'bg-gray-100 text-gray-700'
                        }>
                          {project.status === 'active' ? '进行中' : project.status === 'reviewing' ? '审核中' : '已完成'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">{project.date}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" className="gap-1">
                          <Eye className="h-3.5 w-3.5" /> 查看
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <DataPagination
                currentPage={projectsPage}
                pageSize={PAGE_SIZE}
                totalItems={MOCK_PROJECTS.length}
                onPageChange={setProjectsPage}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">出具的专业文件</CardTitle>
              <CardDescription>本机构为 RWA 项目出具的法律意见书、审计报告等</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>文件名称</TableHead>
                    <TableHead>文件类型</TableHead>
                    <TableHead>关联项目</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead>日期</TableHead>
                    <TableHead className="text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedDocuments.map((doc) => (
                    <TableRow key={doc.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {doc.type === '法律意见书' ? <Scale className="h-4 w-4 text-primary" /> : <Calculator className="h-4 w-4 text-primary" />}
                          <span className="font-medium">{doc.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{doc.type}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{doc.project}</TableCell>
                      <TableCell>
                        <Badge className={
                          doc.status === 'approved' ? 'bg-green-100 text-green-700' :
                          doc.status === 'submitted' ? 'bg-blue-100 text-blue-700' :
                          'bg-gray-100 text-gray-700'
                        }>
                          {doc.status === 'approved' ? '已通过' : doc.status === 'submitted' ? '已提交' : '草稿'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">{doc.date}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="sm" className="gap-1">
                            <Eye className="h-3.5 w-3.5" /> 查看
                          </Button>
                          <Button variant="ghost" size="sm" className="gap-1">
                            <ExternalLink className="h-3.5 w-3.5" /> 下载
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <DataPagination
                currentPage={documentsPage}
                pageSize={PAGE_SIZE}
                totalItems={MOCK_DOCUMENTS.length}
                onPageChange={setDocumentsPage}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
