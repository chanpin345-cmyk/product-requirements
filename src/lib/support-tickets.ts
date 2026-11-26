export type SupportTicketCategory =
  | '2fa_recovery'
  | 'account_issue'
  | 'transaction_issue'
  | 'other';

export type SupportTicketStatus = 'pending' | 'processing' | 'processed';

export type SupportTicketPriority = 'urgent' | 'high' | 'normal' | 'low';

export interface TicketAttachment {
  id: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  uploadedAt: string;
  dataUrl?: string;
}

export interface VerificationMaterial {
  id: string;
  type: 'business_license' | 'id_document' | 'other';
  typeLabel: string;
  attachment: TicketAttachment;
}

export interface SupportTicketMessage {
  id: string;
  author: 'user' | 'admin';
  content: string;
  createdAt: string;
  adminName?: string;
  attachments?: TicketAttachment[];
}

export interface SupportTicket {
  id: string;
  ticketNo: string;
  category: SupportTicketCategory;
  categoryLabel: string;
  subject: string;
  description: string;
  contact: string;
  email?: string;
  portal: 'investor' | 'issuer' | 'intermediary' | 'admin' | 'unknown';
  status: SupportTicketStatus;
  priority: SupportTicketPriority;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  handledBy?: string;
  messages: SupportTicketMessage[];
  materials?: VerificationMaterial[];
  twoFactorReset?: boolean;
}

const STORAGE_KEY = 'rwa_support_tickets';

const CATEGORY_LABELS: Record<SupportTicketCategory, string> = {
  '2fa_recovery': '2FA验证恢复',
  'account_issue': '账户问题',
  'transaction_issue': '交易问题',
  'other': '其他问题',
};

export function getCategoryLabel(category: SupportTicketCategory): string {
  return CATEGORY_LABELS[category] || '其他问题';
}

export function generateTicketNo(): string {
  return `TK${Date.now().toString().slice(-8)}`;
}

function getSeedTickets(): SupportTicket[] {
  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString();

  const makePlaceholderImage = (label: string, sublabel: string, color: string): string => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260" viewBox="0 0 400 260">
      <rect width="400" height="260" fill="${color}" rx="8"/>
      <rect x="1" y="1" width="398" height="258" fill="none" stroke="#cbd5e1" stroke-width="1" rx="8" stroke-dasharray="6,4"/>
      <text x="200" y="110" font-family="sans-serif" font-size="22" font-weight="bold" fill="#334155" text-anchor="middle">${label}</text>
      <text x="200" y="145" font-family="sans-serif" font-size="14" fill="#64748b" text-anchor="middle">${sublabel}</text>
      <text x="200" y="185" font-family="sans-serif" font-size="11" fill="#94a3b8" text-anchor="middle">StarrySea RWA Platform - 演示用占位图片</text>
      <text x="200" y="205" font-family="sans-serif" font-size="11" fill="#94a3b8" text-anchor="middle">仅用于交互原型展示</text>
    </svg>`;
    return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
  };

  return [
    {
      id: 'seed-1',
      ticketNo: 'TK20260701',
      category: '2fa_recovery',
      categoryLabel: '2FA验证恢复',
      subject: '更换手机后无法获取2FA验证码',
      description: '我的手机丢失了，绑定的Google Authenticator无法使用，现在无法登录投资者账户，请协助重置2FA验证器。我的账户邮箱是 demo-investor@starrysea.com。',
      contact: 'demo-investor@starrysea.com',
      email: 'demo-investor@starrysea.com',
      portal: 'investor',
      status: 'pending',
      priority: 'high',
      createdAt: hoursAgo(2),
      updatedAt: hoursAgo(2),
      materials: [
        {
          id: 'mat-seed-1a',
          type: 'business_license',
          typeLabel: '企业营业执照',
          attachment: {
            id: 'att-seed-1a',
            fileName: '营业执照_正本.jpg',
            fileSize: 2456789,
            fileType: 'image/jpeg',
            uploadedAt: hoursAgo(2),
            dataUrl: makePlaceholderImage('企业营业执照', '统一社会信用代码: 91110000XXXXXXXXXX', '#dbeafe'),
          },
        },
        {
          id: 'mat-seed-1b',
          type: 'id_document',
          typeLabel: '用户证照/法人身份证',
          attachment: {
            id: 'att-seed-1b',
            fileName: '身份证_正反面.png',
            fileSize: 1876543,
            fileType: 'image/png',
            uploadedAt: hoursAgo(2),
            dataUrl: makePlaceholderImage('居民身份证', '姓名: 张三 | 证件号: 110***********1234', '#fef3c7'),
          },
        },
      ],
      twoFactorReset: false,
      messages: [
        {
          id: 'msg-1',
          author: 'user',
          content: '我的手机丢失了，绑定的Google Authenticator无法使用，现在无法登录投资者账户，请协助重置2FA验证器。',
          createdAt: hoursAgo(2),
        },
      ],
    },
    {
      id: 'seed-2',
      ticketNo: 'TK20260628',
      category: '2fa_recovery',
      categoryLabel: '2FA验证恢复',
      subject: '身份验证器密钥丢失',
      description: '重置手机后所有APP数据丢失，包括身份验证器，2FA备份码也找不到了。账户邮箱 issuer-approved@rwa-platform.com，急需登录后台处理资产发行事务。',
      contact: 'issuer-approved@rwa-platform.com',
      email: 'issuer-approved@rwa-platform.com',
      portal: 'issuer',
      status: 'pending',
      priority: 'urgent',
      createdAt: hoursAgo(26),
      updatedAt: hoursAgo(20),
      handledBy: '超级管理员',
      materials: [
        {
          id: 'mat-seed-2a',
          type: 'business_license',
          typeLabel: '企业营业执照',
          attachment: {
            id: 'att-seed-2a',
            fileName: '企业营业执照_2026.pdf',
            fileSize: 3567890,
            fileType: 'image/svg+xml',
            uploadedAt: hoursAgo(22),
            dataUrl: makePlaceholderImage('企业营业执照', '统一社会信用代码: 91310000XXXXXXXXXX', '#e0e7ff'),
          },
        },
        {
          id: 'mat-seed-2b',
          type: 'id_document',
          typeLabel: '用户证照/法人身份证',
          attachment: {
            id: 'att-seed-2b',
            fileName: '法人身份证.jpg',
            fileSize: 2098765,
            fileType: 'image/jpeg',
            uploadedAt: hoursAgo(22),
            dataUrl: makePlaceholderImage('法人身份证', '姓名: 李四 | 职务: 法定代表人', '#fef3c7'),
          },
        },
      ],
      twoFactorReset: false,
      messages: [
        {
          id: 'msg-1',
          author: 'user',
          content: '重置手机后所有APP数据丢失，包括身份验证器，2FA备份码也找不到了。账户邮箱 issuer-approved@rwa-platform.com，急需登录后台处理资产发行事务。',
          createdAt: hoursAgo(26),
        },
        {
          id: 'msg-2',
          author: 'admin',
          adminName: '超级管理员',
          content: '已收到您的请求，请提供企业营业执照照片和法人身份证照片以便核验身份，核验通过后将为您临时关闭2FA。',
          createdAt: hoursAgo(20),
        },
      ],
    },
    {
      id: 'seed-3',
      ticketNo: 'TK20260620',
      category: 'account_issue',
      categoryLabel: '账户问题',
      subject: '账户被冻结无法登录',
      description: '我的中介机构账户突然无法登录，提示账号已冻结，请告知冻结原因。',
      contact: 'ops@hkvasp.com',
      email: 'ops@hkvasp.com',
      portal: 'intermediary',
      status: 'processed',
      priority: 'normal',
      createdAt: hoursAgo(120),
      updatedAt: hoursAgo(96),
      resolvedAt: hoursAgo(96),
      handledBy: '超级管理员',
      materials: [],
      twoFactorReset: false,
      messages: [
        {
          id: 'msg-1',
          author: 'user',
          content: '我的中介机构账户突然无法登录，提示账号已冻结，请告知冻结原因。',
          createdAt: hoursAgo(120),
        },
        {
          id: 'msg-2',
          author: 'admin',
          adminName: '超级管理员',
          content: '经核查，您的账户因KYB材料过期被暂时冻结，请更新企业证照后联系审核团队解冻。',
          createdAt: hoursAgo(100),
        },
        {
          id: 'msg-3',
          author: 'user',
          content: '好的，我已更新材料，请协助解冻。',
          createdAt: hoursAgo(97),
        },
        {
          id: 'msg-4',
          author: 'admin',
          adminName: '超级管理员',
          content: '材料已审核通过，账户已解冻，您可以正常登录了。',
          createdAt: hoursAgo(96),
        },
      ],
    },
  ];
}

function readStored(): SupportTicket[] {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStored(tickets: SupportTicket[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
}

export function getAllTickets(): SupportTicket[] {
  const merged = new Map<string, SupportTicket>();
  const seedIds = new Set(getSeedTickets().map((t) => t.id));
  getSeedTickets().forEach((t) => merged.set(t.id, t));
  readStored().forEach((t) => {
    if (!seedIds.has(t.id)) {
      merged.set(t.id, t);
    }
  });
  const result = Array.from(merged.values());
  result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return result;
}

export interface CreateTicketInput {
  category?: SupportTicketCategory;
  subject: string;
  description: string;
  contact: string;
  email?: string;
  portal?: SupportTicket['portal'];
  priority?: SupportTicketPriority;
  materials?: VerificationMaterial[];
}

export function createTicket(input: CreateTicketInput): SupportTicket {
  const now = new Date().toISOString();
  const category = input.category || '2fa_recovery';
  const ticket: SupportTicket = {
    id: `ticket-${Date.now()}`,
    ticketNo: generateTicketNo(),
    category,
    categoryLabel: getCategoryLabel(category),
    subject: input.subject,
    description: input.description,
    contact: input.contact,
    email: input.email,
    portal: input.portal || 'unknown',
    status: 'pending',
    priority: input.priority || 'normal',
    createdAt: now,
    updatedAt: now,
    materials: input.materials || [],
    twoFactorReset: false,
    messages: [
      {
        id: `msg-${Date.now()}`,
        author: 'user',
        content: input.description,
        createdAt: now,
      },
    ],
  };
  const stored = readStored();
  stored.push(ticket);
  writeStored(stored);
  return ticket;
}

export function updateTicketStatus(
  ticketId: string,
  status: SupportTicketStatus,
  handlerName?: string,
): SupportTicket | null {
  const stored = readStored();
  const idx = stored.findIndex((t) => t.id === ticketId);
  if (idx >= 0) {
    const now = new Date().toISOString();
    stored[idx] = {
      ...stored[idx],
      status,
      updatedAt: now,
      resolvedAt: status === 'processed' ? now : stored[idx].resolvedAt,
      handledBy: handlerName || stored[idx].handledBy,
    };
    writeStored(stored);
    return stored[idx];
  }
  return null;
}

export function addTicketMessage(
  ticketId: string,
  content: string,
  adminName: string,
): SupportTicket | null {
  const stored = readStored();
  const idx = stored.findIndex((t) => t.id === ticketId);
  if (idx >= 0) {
    const now = new Date().toISOString();
    const message: SupportTicketMessage = {
      id: `msg-${Date.now()}`,
      author: 'admin',
      content,
      createdAt: now,
      adminName,
    };
    stored[idx] = {
      ...stored[idx],
      messages: [...stored[idx].messages, message],
      updatedAt: now,
      status: stored[idx].status === 'pending' ? 'processing' : stored[idx].status,
      handledBy: adminName,
    };
    writeStored(stored);
    return stored[idx];
  }
  return null;
}

export function deleteTicket(ticketId: string): boolean {
  const stored = readStored();
  const filtered = stored.filter((t) => t.id !== ticketId);
  if (filtered.length !== stored.length) {
    writeStored(filtered);
    return true;
  }
  return false;
}

export function resetTwoFactor(
  ticketId: string,
  adminName: string,
): SupportTicket | null {
  const stored = readStored();
  const idx = stored.findIndex((t) => t.id === ticketId);
  if (idx >= 0) {
    const now = new Date().toISOString();
    const message: SupportTicketMessage = {
      id: `msg-${Date.now()}`,
      author: 'admin',
      content: '身份核验通过，已为您关闭2FA验证。请重新登录后在账户设置中重新绑定身份验证器。',
      createdAt: now,
      adminName,
    };
    stored[idx] = {
      ...stored[idx],
      twoFactorReset: true,
      status: 'processed',
      resolvedAt: now,
      updatedAt: now,
      handledBy: adminName,
      messages: [...stored[idx].messages, message],
    };
    writeStored(stored);
    return stored[idx];
  }
  return null;
}
