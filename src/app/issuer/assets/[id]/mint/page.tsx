'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getStoredProducts } from '@/lib/product-utils';

export default function MintPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params.id as string;
  const product = getStoredProducts().find((item) => item.id === productId);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      router.replace(`/issuer/assets/${productId}`);
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [productId, router]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">发行方门户不提供 RWA 代币化</h1>
          <p className="text-gray-500">{product?.name || '当前项目'}</p>
        </div>
      </div>

      <Alert className="border-amber-200 bg-amber-50">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription className="text-amber-800">
          当前系统流程中，RWA 代币化由持牌券商在其中介后台发起，发行方门户仅负责查看项目状态、协作进度和补正反馈。
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>当前正确流程</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge className="bg-blue-100 text-blue-700">发行方提交资料</Badge>
            <Badge className="bg-cyan-100 text-cyan-700">中介机构协作交付</Badge>
            <Badge className="bg-indigo-100 text-indigo-700">持牌券商复核</Badge>
            <Badge className="bg-purple-100 text-purple-700">管理后台首发审核</Badge>
            <Badge className="bg-emerald-100 text-emerald-700">持牌券商发起 RWA 代币化</Badge>
            <Badge className="bg-slate-100 text-slate-700">管理后台完成部署与上线审核</Badge>
          </div>
          <p className="text-sm text-gray-600">
            这个旧入口已被收口。系统会自动返回资产详情页，你也可以直接前往流程进度页继续查看当前项目处在哪一步。
          </p>
          <div className="flex gap-3">
            <Button asChild>
              <Link href={`/issuer/assets/${productId}`}>返回资产详情</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/issuer/assets/${productId}/audit-progress`}>查看流程进度</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
