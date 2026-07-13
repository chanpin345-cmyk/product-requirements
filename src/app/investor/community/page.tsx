'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { MessageSquare, Users, ThumbsUp, Send, Tag, TrendingUp, Pin, Clock, Eye, Search } from 'lucide-react';
import { toast } from 'sonner';

interface Post {
  id: string;
  author: string;
  avatar: string;
  title: string;
  content: string;
  tags: string[];
  likes: number;
  replies: number;
  views: number;
  time: string;
  isPinned: boolean;
  category: 'discussion' | 'qa' | 'analysis';
}

const MOCK_POSTS: Post[] = [
  { id: '1', author: '稳健投资者', avatar: '🧑‍💼', title: '2026年RWA市场展望：哪些赛道值得关注？', content: '随着监管逐步明确，RWA代币化正在从实验阶段走向主流。个人认为绿色能源和基础设施类资产最具潜力，因为既有实体资产支撑，又符合ESG投资趋势...', tags: ['市场分析', 'RWA趋势'], likes: 128, replies: 45, views: 2300, time: '2小时前', isPinned: true, category: 'analysis' },
  { id: '2', author: '链上猎手', avatar: '🕵️', title: '求教：跨链部署的RWA资产如何计算持仓成本？', content: '我在Ethereum和Arbitrum上分别持有同一RWA基金的份额，但两个链上的买入价格不同。在计算总持仓成本时应该按加权平均还是分别计算？税务申报时如何处理？', tags: ['跨链', '税务', '问答'], likes: 32, replies: 18, views: 560, time: '5小时前', isPinned: false, category: 'qa' },
  { id: '3', author: 'ESG先锋', avatar: '🌿', title: '绿色能源基础设施基金分红到账了！', content: '今天收到了绿色能源基础设施基金的季度分红，年化7.5%的收益确实不错。分享一下我的持有体验和收益计算过程...', tags: ['分红', '绿色能源'], likes: 86, replies: 32, views: 1200, time: '1天前', isPinned: false, category: 'discussion' },
  { id: '4', author: '合规达人', avatar: '⚖️', title: 'SFC新规解读：RWA代币化投资者适当性管理', content: '最近SFC发布了关于RWA代币化的新指引，重点强调了投资者适当性管理。本文将从合规角度分析对普通投资者的影响...', tags: ['合规', 'SFC', '政策解读'], likes: 67, replies: 22, views: 890, time: '2天前', isPinned: true, category: 'analysis' },
  { id: '5', author: '新手小白', avatar: '🐣', title: '新手入门：如何选择第一个RWA产品？', content: '刚完成KYC认证，想尝试投资RWA产品。请问应该从低风险的货币市场基金开始，还是直接投资债券基金？有没有什么建议？', tags: ['新手', '入门', '问答'], likes: 45, replies: 38, views: 780, time: '3天前', isPinned: false, category: 'qa' },
  { id: '6', author: '量化交易者', avatar: '📊', title: '基于NAV溢价率的套利策略分享', content: '最近发现部分RWA产品在二级市场存在NAV溢价现象，可以设计一个简单的套利策略：当溢价率>2%时赎回，折价时认购。回测数据表明...', tags: ['策略', '套利', 'NAV'], likes: 93, replies: 56, views: 1800, time: '4天前', isPinned: false, category: 'analysis' },
];

export default function CommunityPage() {
  const [activeTab, setActiveTab] = useState('all');
  const [showNewPost, setShowNewPost] = useState(false);
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostCategory, setNewPostCategory] = useState<Post['category']>('discussion');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    let posts = activeTab === 'all' ? MOCK_POSTS : MOCK_POSTS.filter(p => p.category === activeTab);
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      posts = posts.filter(p => 
        p.title.toLowerCase().includes(query) ||
        p.content.toLowerCase().includes(query) ||
        p.tags.some(t => t.toLowerCase().includes(query)) ||
        p.author.toLowerCase().includes(query)
      );
    }
    return posts;
  }, [activeTab, searchQuery]);
  const categoryOptions = useMemo(() => ([
    { label: '讨论', value: 'discussion' as const },
    { label: '问答', value: 'qa' as const },
    { label: '分析', value: 'analysis' as const },
  ]), []);

  const resetNewPost = () => {
    setNewPostTitle('');
    setNewPostContent('');
    setNewPostCategory('discussion');
  };

  const handlePublishPost = () => {
    if (!newPostTitle.trim()) {
      toast.error('请先填写帖子标题');
      return;
    }
    if (newPostTitle.trim().length < 6) {
      toast.error('标题至少输入 6 个字', {
        description: '这样社区里的其他投资者更容易快速理解你的主题。',
      });
      return;
    }
    if (!newPostContent.trim()) {
      toast.error('请补充帖子内容');
      return;
    }
    if (newPostContent.trim().length < 20) {
      toast.error('帖子内容还不够完整', {
        description: '建议至少补充 20 个字，便于形成有效讨论。',
      });
      return;
    }

    setShowNewPost(false);
    toast.success('帖子已发布', {
      description: `已按「${categoryOptions.find((item) => item.value === newPostCategory)?.label}」发布到投资者社区。`,
    });
    resetNewPost();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><MessageSquare className="h-6 w-6 text-primary" />投资者社区</h1>
          <p className="text-muted-foreground mt-1">与全球RWA投资者交流讨论、分享投资经验</p>
        </div>
        <Button className="gap-1" onClick={() => setShowNewPost(true)}><Send className="h-4 w-4" />发帖</Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><Users className="h-5 w-5 text-primary" /><div><p className="text-xs text-muted-foreground">活跃用户</p><p className="font-bold">2,458</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><MessageSquare className="h-5 w-5 text-blue-500" /><div><p className="text-xs text-muted-foreground">今日讨论</p><p className="font-bold">34</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><ThumbsUp className="h-5 w-5 text-green-500" /><div><p className="text-xs text-muted-foreground">本周点赞</p><p className="font-bold">1,203</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-2"><TrendingUp className="h-5 w-5 text-amber-500" /><div><p className="text-xs text-muted-foreground">热门话题</p><p className="font-bold">RWA监管</p></div></div></CardContent></Card>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          type="text"
          placeholder="搜索帖子、作者或标签..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="all">全部</TabsTrigger>
          <TabsTrigger value="discussion">讨论</TabsTrigger>
          <TabsTrigger value="qa">问答</TabsTrigger>
          <TabsTrigger value="analysis">分析</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Posts */}
      <div className="space-y-4">
        {filtered.map(post => (
          <Card key={post.id} className="hover:shadow-md transition-shadow cursor-pointer">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <div className="text-2xl">{post.avatar}</div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {post.isPinned && <Pin className="h-3 w-3 text-red-500" />}
                    <h3 className="font-semibold">{post.title}</h3>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2 mb-2">{post.content}</p>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="font-medium">{post.author}</span>
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{post.time}</span>
                    <span className="flex items-center gap-1"><ThumbsUp className="h-3 w-3" />{post.likes}</span>
                    <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3" />{post.replies}</span>
                    <span className="flex items-center gap-1"><Eye className="h-3 w-3" />{post.views}</span>
                  </div>
                  <div className="flex gap-1 mt-2">
                    {post.tags.map(tag => <Badge key={tag} variant="outline" className="text-xs"><Tag className="h-2 w-2 mr-0.5" />{tag}</Badge>)}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* New Post Dialog */}
      <Dialog open={showNewPost} onOpenChange={setShowNewPost}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>发布新帖</DialogTitle><DialogDescription>分享您的投资见解或提出问题</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <Input
              value={newPostTitle}
              onChange={(event) => setNewPostTitle(event.target.value)}
              placeholder="标题"
            />
            <Textarea
              className="min-h-[120px]"
              placeholder="分享您的想法..."
              value={newPostContent}
              onChange={(event) => setNewPostContent(event.target.value)}
            />
            <div className="flex gap-2">
              {categoryOptions.map((category) => (
                <Button
                  key={category.value}
                  variant={newPostCategory === category.value ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setNewPostCategory(category.value)}
                >
                  {category.label}
                </Button>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => { setShowNewPost(false); resetNewPost(); }}>取消</Button>
              <Button onClick={handlePublishPost}>发布</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
