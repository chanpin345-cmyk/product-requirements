'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Save,
  Shield,
  Users,
  Key,
  Globe,
  Lock,
  Mail,
  Database,
  Cloud,
  AlertTriangle,
  Check,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useAuth } from '@/contexts/auth-context';

export default function AdminSettingsPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('general');
  const [saving, setSaving] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  
  // General settings
  const [platformName, setPlatformName] = useState('RWA数字资产平台');
  const [platformUrl, setPlatformUrl] = useState('https://rwa-platform.com');
  const [supportEmail, setSupportEmail] = useState('support@rwa-platform.com');
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  // Security settings
  const [twoFactorRequired, setTwoFactorRequired] = useState(true);
  const [sessionTimeout, setSessionTimeout] = useState('24');
  const [passwordMinLength, setPasswordMinLength] = useState('8');
  const [loginAttemptsLimit, setLoginAttemptsLimit] = useState('5');

  // Notification settings
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [auditAlerts, setAuditAlerts] = useState(true);
  const [userRegistrationAlerts, setUserRegistrationAlerts] = useState(true);
  const [dailyReport, setDailyReport] = useState(false);

  // Compliance settings
  const [kycRequired, setKycRequired] = useState(true);
  const [kybRequired, setKybRequired] = useState(true);
  const [sfcIntegrationEnabled, setSfcIntegrationEnabled] = useState(true);
  const [autoComplianceCheck, setAutoComplianceCheck] = useState(true);

  const handleSave = () => {
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      setShowSaveDialog(true);
    }, 1000);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/admin">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">系统设置</h1>
            <p className="text-gray-500">管理平台配置和安全设置</p>
          </div>
        </div>
        <Button onClick={handleSave} disabled={saving}>
          <Save className="h-4 w-4 mr-2" />
          {saving ? '保存中...' : '保存更改'}
        </Button>
      </div>

      {/* Maintenance Mode Warning */}
      {maintenanceMode && (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <div>
                <p className="font-medium text-amber-900">维护模式已开启</p>
                <p className="text-sm text-amber-700">
                  用户将无法访问平台。请确保在完成维护后关闭此功能。
                </p>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                className="ml-auto border-amber-300 text-amber-700 hover:bg-amber-100"
                onClick={() => setMaintenanceMode(false)}
              >
                关闭维护模式
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Settings Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="general">通用设置</TabsTrigger>
          <TabsTrigger value="security">安全设置</TabsTrigger>
          <TabsTrigger value="notifications">通知设置</TabsTrigger>
          <TabsTrigger value="compliance">合规设置</TabsTrigger>
        </TabsList>

        {/* General Settings */}
        <TabsContent value="general" className="space-y-4">
          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle>平台信息</CardTitle>
              <CardDescription>配置平台的基本信息</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="platformName">平台名称</Label>
                <Input
                  id="platformName"
                  value={platformName}
                  onChange={(e) => setPlatformName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="platformUrl">平台网址</Label>
                <Input
                  id="platformUrl"
                  value={platformUrl}
                  onChange={(e) => setPlatformUrl(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="supportEmail">客服邮箱</Label>
                <Input
                  id="supportEmail"
                  type="email"
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle>系统维护</CardTitle>
              <CardDescription>管理平台维护状态</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 bg-slate-100 rounded-full flex items-center justify-center">
                    <Globe className="h-5 w-5 text-slate-600" />
                  </div>
                  <div>
                    <p className="font-medium">维护模式</p>
                    <p className="text-sm text-gray-500">开启后用户将无法访问平台</p>
                  </div>
                </div>
                <Switch
                  checked={maintenanceMode}
                  onCheckedChange={setMaintenanceMode}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security Settings */}
        <TabsContent value="security" className="space-y-4">
          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle>认证设置</CardTitle>
              <CardDescription>配置用户认证和访问控制</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 bg-purple-100 rounded-full flex items-center justify-center">
                    <Shield className="h-5 w-5 text-purple-600" />
                  </div>
                  <div>
                    <p className="font-medium">强制双因素认证</p>
                    <p className="text-sm text-gray-500">要求所有管理员启用2FA</p>
                  </div>
                </div>
                <Switch
                  checked={twoFactorRequired}
                  onCheckedChange={setTwoFactorRequired}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="sessionTimeout">会话超时时间（小时）</Label>
                <Select value={sessionTimeout} onValueChange={setSessionTimeout}>
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 小时</SelectItem>
                    <SelectItem value="4">4 小时</SelectItem>
                    <SelectItem value="8">8 小时</SelectItem>
                    <SelectItem value="12">12 小时</SelectItem>
                    <SelectItem value="24">24 小时</SelectItem>
                    <SelectItem value="48">48 小时</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="passwordMinLength">密码最小长度</Label>
                <Select value={passwordMinLength} onValueChange={setPasswordMinLength}>
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="6">6 位</SelectItem>
                    <SelectItem value="8">8 位</SelectItem>
                    <SelectItem value="10">10 位</SelectItem>
                    <SelectItem value="12">12 位</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="loginAttemptsLimit">登录失败锁定次数</Label>
                <Select value={loginAttemptsLimit} onValueChange={setLoginAttemptsLimit}>
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="3">3 次</SelectItem>
                    <SelectItem value="5">5 次</SelectItem>
                    <SelectItem value="10">10 次</SelectItem>
                    <SelectItem value="0">不限制</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle>API密钥管理</CardTitle>
              <CardDescription>管理第三方API访问密钥</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-green-100 rounded-full flex items-center justify-center">
                      <Key className="h-5 w-5 text-green-600" />
                    </div>
                    <div>
                      <p className="font-medium">SFC API Key</p>
                      <p className="text-sm text-gray-500">用于与香港证监会系统对接</p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm">
                    查看
                  </Button>
                </div>
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-blue-100 rounded-full flex items-center justify-center">
                      <Cloud className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium">区块链节点RPC</p>
                      <p className="text-sm text-gray-500">用于智能合约交互的RPC节点</p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm">
                    配置
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notification Settings */}
        <TabsContent value="notifications" className="space-y-4">
          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle>通知偏好</CardTitle>
              <CardDescription>配置平台通知和提醒</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 bg-blue-100 rounded-full flex items-center justify-center">
                    <Mail className="h-5 w-5 text-blue-600" />
                  </div>
                  <div>
                    <p className="font-medium">邮件通知</p>
                    <p className="text-sm text-gray-500">接收重要事件的邮件通知</p>
                  </div>
                </div>
                <Switch
                  checked={emailNotifications}
                  onCheckedChange={setEmailNotifications}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 bg-red-100 rounded-full flex items-center justify-center">
                    <Shield className="h-5 w-5 text-red-600" />
                  </div>
                  <div>
                    <p className="font-medium">审核告警</p>
                    <p className="text-sm text-gray-500">资产中心审核状态变更时通知</p>
                  </div>
                </div>
                <Switch
                  checked={auditAlerts}
                  onCheckedChange={setAuditAlerts}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 bg-purple-100 rounded-full flex items-center justify-center">
                    <Users className="h-5 w-5 text-purple-600" />
                  </div>
                  <div>
                    <p className="font-medium">用户注册提醒</p>
                    <p className="text-sm text-gray-500">新用户注册时发送通知</p>
                  </div>
                </div>
                <Switch
                  checked={userRegistrationAlerts}
                  onCheckedChange={setUserRegistrationAlerts}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 bg-slate-100 rounded-full flex items-center justify-center">
                    <Database className="h-5 w-5 text-slate-600" />
                  </div>
                  <div>
                    <p className="font-medium">每日报告</p>
                    <p className="text-sm text-gray-500">每日发送平台运营报告</p>
                  </div>
                </div>
                <Switch
                  checked={dailyReport}
                  onCheckedChange={setDailyReport}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle>通知渠道</CardTitle>
              <CardDescription>配置通知的接收方式</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="notificationEmail">通知邮箱</Label>
                  <Input
                    id="notificationEmail"
                    type="email"
                    defaultValue="admin@rwa-platform.com"
                    className="max-w-md"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="slackWebhook">Slack Webhook</Label>
                  <Input
                    id="slackWebhook"
                    placeholder="https://hooks.slack.com/services/..."
                    className="max-w-md"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Compliance Settings */}
        <TabsContent value="compliance" className="space-y-4">
          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle>KYC/AML设置</CardTitle>
              <CardDescription>配置用户身份验证要求</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 bg-green-100 rounded-full flex items-center justify-center">
                    <Users className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <p className="font-medium">强制KYC认证</p>
                    <p className="text-sm text-gray-500">用户投资前必须完成KYC认证</p>
                  </div>
                </div>
                <Switch
                  checked={kycRequired}
                  onCheckedChange={setKycRequired}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 bg-purple-100 rounded-full flex items-center justify-center">
                    <Shield className="h-5 w-5 text-purple-600" />
                  </div>
                  <div>
                    <p className="font-medium">强制KYB认证</p>
                    <p className="text-sm text-gray-500">机构投资者必须完成KYB企业认证</p>
                  </div>
                </div>
                <Switch
                  checked={kybRequired}
                  onCheckedChange={setKybRequired}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle>SFC集成</CardTitle>
              <CardDescription>配置与香港证监会系统的集成</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 bg-indigo-100 rounded-full flex items-center justify-center">
                    <Globe className="h-5 w-5 text-indigo-600" />
                  </div>
                  <div>
                    <p className="font-medium">启用SFC集成</p>
                    <p className="text-sm text-gray-500">允许资产首发申请提交至SFC审核</p>
                  </div>
                </div>
                <Switch
                  checked={sfcIntegrationEnabled}
                  onCheckedChange={setSfcIntegrationEnabled}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 bg-amber-100 rounded-full flex items-center justify-center">
                    <Lock className="h-5 w-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="font-medium">自动合规检查</p>
                    <p className="text-sm text-gray-500">资产首发提交时自动进行合规预检查</p>
                  </div>
                </div>
                <Switch
                  checked={autoComplianceCheck}
                  onCheckedChange={setAutoComplianceCheck}
                />
              </div>

              <div className="space-y-2 pt-4 border-t">
                <Label htmlFor="sfcEndpoint">SFC API端点</Label>
                <Input
                  id="sfcEndpoint"
                  placeholder="https://sfc-api.gov.hk/v1"
                  className="max-w-md"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-lg">
            <CardHeader>
              <CardTitle>风险控制</CardTitle>
              <CardDescription>配置交易和投资限制</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>最低投资金额</Label>
                  <Input type="number" defaultValue="100" />
                </div>
                <div className="space-y-2">
                  <Label>单笔最高金额</Label>
                  <Input type="number" defaultValue="10000000" />
                </div>
                <div className="space-y-2">
                  <Label>单日最高提现金额</Label>
                  <Input type="number" defaultValue="5000000" />
                </div>
                <div className="space-y-2">
                  <Label>交易冷却期（天）</Label>
                  <Input type="number" defaultValue="7" />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Save Success Dialog */}
      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>保存成功</DialogTitle>
            <DialogDescription>
              您的设置已成功保存。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setShowSaveDialog(false)}>
              <Check className="h-4 w-4 mr-2" />
              确定
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
