"use client";
import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

import {
    ArrowLeft,
    TrendingUp,
    TrendingDown,
    Shield,
    ShieldCheck,
    ExternalLink,
    Clock,
    CheckCircle2,
    FileText,
    Building2,
    Calendar,
    PieChart,
    Globe,
    Lock,
    BarChart3,
    Calculator,
    Info,
    ChevronDown,
    ChevronUp,
    Eye,
    Sparkles,
    Zap,
    Coins,
    ArrowRight,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DocumentPreviewDialog } from "@/components/common/document-preview-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useAuth } from "@/contexts/auth-context";
import { useNAVData } from "@/contexts/nav-data-context";
import { getProductsForInvestor } from "@/lib/product-utils";
import { cn } from "@/lib/utils";
import { getRwaDocumentGroup, getRwaDocumentPreviewSummary, RWA_DOCUMENT_GROUP_META, SERVICE_PROVIDER_TYPE_LABELS, type RwaDisclosureCoverageItem, type RwaDocumentView } from "@/lib/rwa-asset-view";
import { getRwaWorkflowState, getWorkflowBadgeLabel, useRwaWorkflowStateSignal } from "@/lib/rwa-workflow-state";
import { getTopWalletHoldingsForAsset } from "@/lib/rwa-demo-shared";
import { useAssetAttributeConfig } from "@/lib/asset-attribute-config";
import { CrossPortalAssetStatusBar } from "@/components/common/cross-portal-asset-status-bar";
type AssetType = "money_market_fund" | "fixed_income_fund" | "equity_fund" | "equity_token" | "finance_lease" | "private_equity" | "private_credit" | "real_estate_fund" | "private_company_equity" | "private_fund_equity";

const ASSET_TYPE_CONFIG: Record<AssetType, {
    label: string;
    labelEn: string;
    color: string;
}> = {
    money_market_fund: {
        label: "货币市场基金",
        labelEn: "Money Market Fund",
        color: "bg-blue-100 text-blue-700"
    },

    fixed_income_fund: {
        label: "固定收益/债券基金",
        labelEn: "Fixed Income/Bond Fund",
        color: "bg-green-100 text-green-700"
    },

    equity_fund: {
        label: "股票基金及ETF",
        labelEn: "Equity Fund & ETF",
        color: "bg-purple-100 text-purple-700"
    },

    equity_token: {
        label: "公司股权",
        labelEn: "Corporate Equity",
        color: "bg-amber-100 text-amber-700"
    },

    finance_lease: {
        label: "融资租赁资产",
        labelEn: "Finance Lease",
        color: "bg-teal-100 text-teal-700"
    },

    private_equity: {
        label: "其他非标准化资产",
        labelEn: "Private/Alternative Assets",
        color: "bg-rose-100 text-rose-700"
    },

    private_credit: {
        label: "私募信贷",
        labelEn: "Private Credit",
        color: "bg-indigo-100 text-indigo-700"
    },

    real_estate_fund: {
        label: "不动产基金",
        labelEn: "Real Estate Fund",
        color: "bg-emerald-100 text-emerald-700"
    },

    private_company_equity: {
        label: "非上市公司股权",
        labelEn: "Private Company Equity",
        color: "bg-amber-100 text-amber-700"
    },

    private_fund_equity: {
        label: "私募基金股权",
        labelEn: "Private Fund Equity",
        color: "bg-violet-100 text-violet-700"
    }
};

interface AuditReport {
    id: string;
    title: string;
    titleEn: string;
    type: "audit" | "valuation" | "compliance" | "quarterly";
    date: string;
    size: string;
    previewUrl?: string;
}

interface IssuerKYB {
    companyName: string;
    registrationNumber: string;
    jurisdiction: string;
    registrationDate: string;
    address: string;
    website: string;
    kybStatus: "verified" | "pending" | "expired";
    kybExpireDate: string;
    authorizedSignatories: {
        name: string;
        position: string;
        idVerified: boolean;
    }[];
}

interface NAVData {
    date: string;
    nav: number;
}

interface YieldCalculatorResult {
    amount: number;
    monthlyReturn: number;
    yearlyReturn: number;
    totalReturn: number;
}

interface AssetDetail {
    id: string;
    name: string;
    ticker: string;
    code: string;
    type: string;
    status: string;
    riskLevel: "low" | "medium" | "high";
    annualReturn: number;
    currentNav: number;
    totalValueLocked: number;
    underlyingAsset: string;
    underlyingAssetJurisdiction: string;
    underlyingAssetAllocation: {
      category: string;
      percentage: number;
      amount: number;
      supportingFile?: { name: string; size: number };
    }[];
    assetManager: {
      name: string;
      license: string;
      aum: number;
      established: string;
      rating: string;
    };
    custodian: {
      name: string;
      license: string;
      assetSafeguard: string;
    };
    auditor: {
      name: string;
      report: string;
      lastAuditDate: string;
    };
    chain: string;
    maturity: string;
    minSubscription: number;
    maxSubscription?: number;
    currency: string;
    supportedCurrencies?: string[];
    manager: string;
    description: string;
    navHistory: NAVData[];
    issuerKYB: IssuerKYB;
    auditReports: AuditReport[];
    expectedReturn?: number;
    lockPeriod?: number;
    contractAddress?: string;
    investorCount?: number;
    totalShares?: number;
    tokenSupply?: number;
    availableSubscriptionSupply?: number;
    tokenUnitDescription?: string;
    chainAllocationSummary?: string;
    issuanceSummary?: string;
    bannerImage?: string;
    navDate?: string;
    serviceProviders?: Array<{
      id: string;
      name: string;
      type: string;
      typeLabel?: string;
      licenseNumber?: string;
      contactPerson?: string;
      contactEmail?: string;
      isPrimary?: boolean;
      isRemoved?: boolean;
      agreementName?: string;
      responsibilities?: string[];
    }>;
    allDocuments?: Array<{
      id: string;
      name: string;
      type: RwaDocumentView["type"];
      typeLabel: string;
      source: string;
      status: string;
      updatedAt: string;
      description: string;
      downloadUrl: string;
      previewUrl?: string;
      isLatest: boolean;
      history: RwaDocumentView["history"];
    }>;
    disclosureCoverage?: RwaDisclosureCoverageItem[];
    publicWorkflowLabel?: string;
    specificFields?: Record<string, string>;
    complianceKycLevel?: string;
    complianceNationalityList?: string[];
    complianceInvestorTypes?: string[];
    complianceMinInvestorRiskTolerance?: string;
    complianceMaxHoldingPerInvestor?: number;
    complianceMaxInvestorCount?: number;
    complianceCustomBlacklists?: string[];
}

type DocumentGroupKey = "issuer" | "law_firm" | "accounting_firm" | "licensed_entity" | "security_audit_firm" | "fund_secretary" | "other";
const SERVICE_PROVIDER_ROLE_ORDER: DocumentGroupKey[] = ["licensed_entity", "law_firm", "accounting_firm", "security_audit_firm", "fund_secretary"];

const mockAsset: AssetDetail = {
    id: "1",
    name: "Global USD Money Market Fund",
    ticker: "ybUSDC",
    code: "MMF-Global-USD",
    type: "money_market_fund",
    status: "active",
    riskLevel: "low",
    annualReturn: 5.2,
    currentNav: 1.0234,
    totalValueLocked: 850000000,
    underlyingAsset: "US Treasury T-Bills, International Bank Deposits, High-Grade Commercial Paper",
    underlyingAssetJurisdiction: "美国 (United States) - 特拉华州",
    underlyingAssetAllocation: [
      { category: 'US Treasury Bills', percentage: 35, amount: 297500000, supportingFile: { name: '美国国库券持仓证明.pdf', size: 2156789 } },
      { category: 'International Bank Deposits', percentage: 25, amount: 212500000, supportingFile: { name: '国际银行存款确认函.pdf', size: 1567890 } },
      { category: 'High-Grade Commercial Paper', percentage: 20, amount: 170000000, supportingFile: { name: '商业票据评级报告.pdf', size: 3456789 } },
      { category: 'Central Bank Deposits', percentage: 15, amount: 127500000, supportingFile: { name: '央行存款凭证.pdf', size: 987654 } },
      { category: 'Money Market Funds', percentage: 5, amount: 42500000, supportingFile: { name: '货币基金份额确认书.pdf', size: 765432 } },
    ],
    assetManager: {
      name: 'YieldBridge Capital Ltd.',
      license: 'CIMA Asset Manager License No. RWA-2023-001234',
      aum: 520000000,
      established: '2018-06-15',
      rating: 'AA',
    },
    custodian: {
      name: 'Ankura Trust Company',
      license: 'Qualified Custodian License No. QC-2020-567890',
      assetSafeguard: 'All assets are held in segregated accounts, completely isolated from the custodian\'s own assets',
    },
    auditor: {
      name: 'Ernst & Young LLP',
      report: 'Annual financial audit conducted by one of the Big Four accounting firms',
      lastAuditDate: '2024-10-15',
    },
    chain: "ethereum",
    maturity: "Daily",
    minSubscription: 100,
    maxSubscription: 5000000,
    currency: "USDC",
    manager: "YieldBridge Capital",
    description: "Invests in short-term US Treasury bills (T-Bills), achieving automatic compound interest through on-chain smart contracts with daily NAV updates. Underlying assets are held by licensed custodians, verified by Chainlink oracle.",

    navHistory: [{
        date: "2024-01",
        nav: 1.0100
    }, {
        date: "2024-02",
        nav: 1.0120
    }, {
        date: "2024-03",
        nav: 1.0150
    }, {
        date: "2024-04",
        nav: 1.0170
    }, {
        date: "2024-05",
        nav: 1.0185
    }, {
        date: "2024-06",
        nav: 1.0200
    }, {
        date: "2024-07",
        nav: 1.0215
    }, {
        date: "2024-08",
        nav: 1.0234
    }],

    issuerKYB: {
        companyName: "YieldBridge Capital Ltd.",
        registrationNumber: "CR-2023-001234",
        jurisdiction: "Cayman Islands",
        registrationDate: "2020-03-15",
        address: "Maples Corporate Services Ltd., PO Box 309, Ugland House, Grand Cayman, KY1-1104",
        website: "https://yieldbridge.io",
        kybStatus: "verified",
        kybExpireDate: "2025-03-15",

        authorizedSignatories: [{
            name: "John Smith",
            position: "CEO",
            idVerified: true
        }, {
            name: "Sarah Chen",
            position: "CFO",
            idVerified: true
        }]
    },

    auditReports: [{
        id: "1",
        title: "2024年第三季度审计报告",
        titleEn: "Q3 2024 Audit Report",
        type: "audit",
        date: "2024-10-15",
        size: "2.4 MB",
        previewUrl: "/documents/sample-asset-document.pdf"
    }, {
        id: "2",
        title: "2024年中期资产评估报告",
        titleEn: "Mid-Year 2024 Valuation Report",
        type: "valuation",
        date: "2024-07-31",
        size: "1.8 MB",
        previewUrl: "/documents/sample-asset-document.pdf"
    }, {
        id: "3",
        title: "2024年合规审查报告",
        titleEn: "2024 Compliance Review",
        type: "compliance",
        date: "2024-08-20",
        size: "1.2 MB",
        previewUrl: "/documents/sample-asset-document.pdf"
    }, {
        id: "4",
        title: "2024年第二季度报告",
        titleEn: "Q2 2024 Quarterly Report",
        type: "quarterly",
        date: "2024-07-15",
        size: "3.1 MB"
    }, {
        id: "5",
        title: "2024年第一季度报告",
        titleEn: "Q1 2024 Quarterly Report",
        type: "quarterly",
        date: "2024-04-15",
        size: "2.9 MB"
    }]
};

function buildAssetDetailFromProduct(product: ReturnType<typeof getProductsForInvestor>[number]): AssetDetail {
    const workflowState = getRwaWorkflowState(product.id, product);
    const chain = product.chains?.[0] || "ethereum";
    const totalValue = product.totalValueLocked || mockAsset.totalValueLocked;
    const issuerProfile = product.issuerProfile;
    const serviceProviders = (product.serviceProviders || []).filter((provider) => !provider.isRemoved).map((provider) => ({
        ...provider,
        typeLabel: provider.typeLabel || SERVICE_PROVIDER_TYPE_LABELS[provider.type] || provider.type,
    }));
    const publishedDocuments = (product.documents || []).filter((doc) => doc.status === "approved").map((doc) => ({
        ...doc,
        previewUrl: doc.downloadUrl && doc.downloadUrl !== "#" ? doc.downloadUrl : "/documents/sample-asset-document.pdf",
    }));
    const latestAuditReports = (product.documents || [])
        .filter((doc) => (doc.type === "audit" || doc.type === "valuation" || doc.type === "nav_report") && doc.isLatest)
        .slice(0, 4)
        .map((doc, index) => ({
        id: doc.id || `${product.id}_doc_${index}`,
        title: doc.name,
        titleEn: `${doc.typeLabel} | ${doc.source}`,
        type: doc.type === "valuation" ? "valuation" : doc.type === "nav_report" ? "audit" : "audit",
        date: doc.updatedAt,
        size: "PDF",
        previewUrl: doc.previewUrl || "/documents/sample-asset-document.pdf",
    })) as AuditReport[];

    return {
        ...mockAsset,
        id: product.id,
        name: product.name,
        ticker: product.ticker,
        code: product.code,
        type: product.type,
        riskLevel: product.riskLevel,
        annualReturn: product.annualReturn,
        expectedReturn: product.annualReturn / 100,
        currentNav: product.currentNav,
        totalValueLocked: totalValue,
        underlyingAsset: product.underlyingAsset || mockAsset.underlyingAsset,
        underlyingAssetJurisdiction: product.underlyingAssetJurisdiction || mockAsset.underlyingAssetJurisdiction,
        underlyingAssetAllocation: product.underlyingAssetAllocation?.length
            ? product.underlyingAssetAllocation
            : mockAsset.underlyingAssetAllocation.map(item => ({
                ...item,
                amount: Math.round(totalValue * item.percentage / 100),
            })),
        chain,
        maturity: product.maturity || mockAsset.maturity,
        minSubscription: product.minSubscription,
        maxSubscription: product.maxSubscription,
        currency: product.currency,
        supportedCurrencies: product.supportedCurrencies,
        manager: product.manager || product.issuerName,
        description: product.description || product.underlyingAsset || mockAsset.description,
        issuerKYB: {
            ...mockAsset.issuerKYB,
            companyName: issuerProfile.companyName,
            registrationNumber: issuerProfile.registrationNumber,
            jurisdiction: issuerProfile.jurisdiction,
            registrationDate: issuerProfile.registrationDate,
            address: issuerProfile.address,
            website: issuerProfile.website,
            kybStatus: issuerProfile.kybStatus,
            kybExpireDate: issuerProfile.kybExpireDate,
            authorizedSignatories: issuerProfile.authorizedSignatories,
        },
        assetManager: {
            ...mockAsset.assetManager,
            ...product.assetManagerProfile,
        },
        custodian: {
            ...mockAsset.custodian,
            ...product.custodianProfile,
        },
        auditor: {
            ...mockAsset.auditor,
            ...product.auditorProfile,
        },
        auditReports: latestAuditReports.length > 0 ? latestAuditReports : mockAsset.auditReports,
        contractAddress: product.contractAddress,
        investorCount: product.investorCount,
        totalShares: product.tokenSupply || product.totalShares,
        tokenSupply: product.tokenSupply || product.totalShares,
        availableSubscriptionSupply: product.availableSubscriptionSupply,
        tokenUnitDescription: product.tokenUnitDescription,
        chainAllocationSummary: product.chainAllocationSummary,
        issuanceSummary: product.issuanceSummary,
        bannerImage: product.bannerImage,
        navDate: product.navDate,
        serviceProviders,
        allDocuments: publishedDocuments,
        disclosureCoverage: product.disclosureCoverage,
        navHistory: product.navHistory?.length ? product.navHistory : mockAsset.navHistory,
        publicWorkflowLabel: getWorkflowBadgeLabel(workflowState),
        specificFields: product.specificFields,
        complianceKycLevel: product.complianceKycLevel,
        complianceNationalityList: product.complianceNationalityList,
        complianceInvestorTypes: product.complianceInvestorTypes,
        complianceMinInvestorRiskTolerance: product.complianceMinInvestorRiskTolerance,
        complianceMaxHoldingPerInvestor: product.complianceMaxHoldingPerInvestor,
        complianceMaxInvestorCount: product.complianceMaxInvestorCount,
        complianceCustomBlacklists: product.complianceCustomBlacklists,
    };
}

const SUPPORTED_CURRENCIES = new Set(["USD", "EUR", "GBP", "JPY", "CNY", "HKD", "SGD", "AUD", "CAD", "CHF"]);
const formatCurrency = (value: number, currency: string = "USD") => {
    const safeCurrency = SUPPORTED_CURRENCIES.has(currency) ? currency : "USD";
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: safeCurrency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(value);
};

const formatNumber = (value: number) => {
    if (value >= 1e9) {
        return (value / 1e9).toFixed(2) + "B";
    }

    if (value >= 1e6) {
        return (value / 1e6).toFixed(2) + "M";
    }

    if (value >= 1e3) {
        return (value / 1e3).toFixed(1) + "K";
    }

    return value.toFixed(0);
};

const ChainIcon = (
    {
        chain
    }: {
        chain: string;
    }
) => {
    if (chain === "ethereum") {
        return (
            <svg className="h-5 w-5" viewBox="0 0 256 417" fill="none">
                <path
                    fill="#8c8c8c"
                    d="M127.961 0l-2.795 9.5v275.668l2.795 2.79 127.962-75.638z" />
                <path fill="#d1d1d1" d="M127.962 0L0 212.32l127.962 75.639V154.158z" />
            </svg>
        );
    }

    if (chain === "polygon") {
        return (
            <svg className="h-5 w-5" viewBox="0 0 256 256" fill="none">
                <circle cx="128" cy="128" r="128" fill="#8247E5" />
                <path
                    d="M169.5 106.5l-36-20.8a6.5 6.5 0 00-6 0l-36 20.8a6.5 6.5 0 00-3.25 5.6v41.6a6.5 6.5 0 003.25 5.6l36 20.8a6.5 6.5 0 006 0l36-20.8a6.5 6.5 0 003.25-5.6v-41.6a6.5 6.5 0 00-3.25-5.6z"
                    fill="#fff" />
            </svg>
        );
    }

    if (chain === "arbitrum") {
        return (
            <svg className="h-5 w-5" viewBox="0 0 256 256" fill="none">
                <circle cx="128" cy="128" r="128" fill="#28A0F0" />
                <path
                    fill="#fff"
                    d="M128 80l-48 48 48 48 48-48-48-48zm48 36l-36 36-36-36 36-36 36 36z" />
            </svg>
        );
    }

    return <Globe className="h-5 w-5" />;
};

const getReportIcon = (type: string) => {
    switch (type) {
    case "audit":
        return <Shield className="h-4 w-4 text-blue-600" />;
    case "valuation":
        return <PieChart className="h-4 w-4 text-green-600" />;
    case "compliance":
        return <CheckCircle2 className="h-4 w-4 text-purple-600" />;
    case "quarterly":
        return <FileText className="h-4 w-4 text-gray-600" />;
    default:
        return <FileText className="h-4 w-4" />;
    }
};

export default function AssetDetailPage() {
    const workflowSignal = useRwaWorkflowStateSignal();
    const params = useParams();
    const router = useRouter();
    void workflowSignal;

    const {
        isAuthenticated,
        user
    } = useAuth();

    const { getProductNAV, getNAVHistory } = useNAVData();
    const { config: assetAttributeConfig } = useAssetAttributeConfig();

    const [isLoading, setIsLoading] = useState(true);
    const [asset, setAsset] = useState<AssetDetail | null>(null);
    const [reportsExpanded, setReportsExpanded] = useState(true);
    const [disclosureExpanded, setDisclosureExpanded] = useState(false);
    const [serviceProvidersExpanded, setServiceProvidersExpanded] = useState(false);
    const [isWalletListExpanded, setIsWalletListExpanded] = useState(false);
    const [previewAgreement, setPreviewAgreement] = useState<{ name: string; url: string } | null>(null);
    const [previewDocument, setPreviewDocument] = useState<NonNullable<AssetDetail["allDocuments"]>[number] | null>(null);
    const [calculatorResult, setCalculatorResult] = useState<YieldCalculatorResult | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            const assetId = params.id as string;
            const matchedProduct = getProductsForInvestor().find(product => product.id === assetId || product.code === assetId);
            setAsset(matchedProduct ? buildAssetDetailFromProduct(matchedProduct) : mockAsset);
            setIsLoading(false);
        }, 500);

        return () => clearTimeout(timer);
    }, [params.id]);

    const handleInvest = () => {
        if (!isAuthenticated) {
            router.push(`/auth/investor/login?redirect=/investor/subscribe/${params.id}`);
        } else {
            router.push(`/investor/subscribe/${params.id}`);
        }
    };

    const assetTypeId = asset?.type ?? null;
    const currentAssetTypeConfig = useMemo(
        () => assetAttributeConfig.assetTypes.find((item) => item.id === assetTypeId) ?? null,
        [assetTypeId, assetAttributeConfig.assetTypes],
    );
    const fieldMap = useMemo(() => {
        const overrideMap = currentAssetTypeConfig?.stepFieldOverrides ?? {};
        const entries = assetAttributeConfig.steps.flatMap((step) =>
            step.fields.map((field) => {
                const override = overrideMap[String(step.id)]?.find((item) => item.fieldId === field.id);
                return [
                    field.id,
                    {
                        ...field,
                        enabled: override?.enabled ?? field.enabled,
                        required: override?.required ?? field.required,
                        investorVisible: override?.investorVisible ?? field.investorVisible,
                    },
                ] as const;
            }),
        );
        return new Map(entries);
    }, [assetAttributeConfig.steps, currentAssetTypeConfig]);
    const isFieldVisible = (fieldId: string) => fieldMap.get(fieldId)?.investorVisible !== false;
    const getFieldLabel = (fieldId: string, fallback: string) => fieldMap.get(fieldId)?.label || fallback;
    const getEnumLabel = (fieldId: string, value: string, fallback: string) =>
        fieldMap.get(fieldId)?.options?.find((item) => item.value === value)?.label || fallback;
    const configuredInvestorFieldOrder = useMemo(() => {
        return assetAttributeConfig.steps.flatMap((step) => step.fields.map((field) => field.id));
    }, [assetAttributeConfig.steps]);
    const visibleSpecificFields = (currentAssetTypeConfig?.specificFields || [])
        .filter((field) => field.enabled && asset?.specificFields?.[field.name]);

    if (isLoading) {
        return (
            <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
                <div className="container mx-auto px-4 py-8 max-w-6xl">
                    <Skeleton className="h-8 w-32 mb-6" />
                    <Skeleton className="h-64 w-full mb-6" />
                    <div className="grid grid-cols-3 gap-6">
                        <Skeleton className="h-48" />
                        <Skeleton className="h-48 col-span-2" />
                    </div>
                </div>
            </div>
        );
    }

    if (!asset) {
        return (
            <div
                className="min-h-screen bg-gradient-to-b from-slate-50 to-white flex items-center justify-center">
                <div className="text-center">
                    <h2 className="text-xl font-bold text-gray-900 mb-2">产品不存在</h2>
                    <Link href="/investor/assets">
                        <Button>返回产品列表</Button>
                    </Link>
                </div>
            </div>
        );
    }

    const groupedDocuments = (asset.allDocuments || []).reduce<Record<DocumentGroupKey, NonNullable<AssetDetail["allDocuments"]>>>((groups, document) => {
        const key = getRwaDocumentGroup(document, asset.serviceProviders || []) as DocumentGroupKey;
        if (!groups[key]) {
            groups[key] = [];
        }
        groups[key].push(document);
        return groups;
    }, {
        issuer: [],
        law_firm: [],
        accounting_firm: [],
        licensed_entity: [],
        security_audit_firm: [],
        fund_secretary: [],
        other: [],
    });

    const visibleDocumentGroups = (Object.keys(groupedDocuments) as DocumentGroupKey[]).filter((key) => groupedDocuments[key].length > 0);
    const currentWorkflowState = getRwaWorkflowState(asset.id);
    const topWalletHoldings = getTopWalletHoldingsForAsset(asset.id, 5);
    const secretaryProviders = (asset.serviceProviders || []).filter((provider) => provider.type === "fund_secretary");
    const secretaryDocuments = (asset.allDocuments || []).filter((document) => {
        const groupKey = getRwaDocumentGroup(document, asset.serviceProviders || []) as DocumentGroupKey;
        if (groupKey === "fund_secretary") return true;
        if (secretaryProviders.some((provider) => provider.name === document.source)) return true;
        return /基金秘书|秘书|董事会|投决会|会议纪要|法定申报|NAV|净值|收益/.test(`${document.name} ${document.typeLabel} ${document.source}`);
    });
    const latestSecretaryUpdatedAt = secretaryDocuments.length > 0
        ? [...secretaryDocuments].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0].updatedAt
        : "-";
    const secretaryDisclosureRows = [
        {
            key: "minutes",
            title: "董事会 / 投决会纪要",
            hint: "基金秘书归档治理会议决议，供投资者查看披露状态",
            doc: secretaryDocuments.find((document) => /董事会|投决会|会议纪要/.test(document.name)),
        },
        {
            key: "filing",
            title: "法定申报台账",
            hint: "展示 NAR1 / BR / SCR 等法定申报节点与归档进度",
            doc: secretaryDocuments.find((document) => /法定申报|NAR1|BR|SCR/.test(document.name)),
        },
        {
            key: "nav",
            title: "NAV / 年化收益维护记录",
            hint: "展示基金秘书维护的净值披露与收益说明",
            doc: secretaryDocuments.find((document) => /NAV|净值|收益/.test(`${document.name} ${document.typeLabel}`)),
        },
    ];
    const publishedDocumentCount = asset.allDocuments?.length || 0;
    const groupedServiceProviders = SERVICE_PROVIDER_ROLE_ORDER.map((providerType) => ({
        type: providerType,
        label: SERVICE_PROVIDER_TYPE_LABELS[providerType] || providerType,
        providers: (asset.serviceProviders || [])
            .filter((provider) => provider.type === providerType && !provider.isRemoved)
            .sort((left, right) => {
                if (Boolean(left.isPrimary) !== Boolean(right.isPrimary)) return left.isPrimary ? -1 : 1;
                return left.name.localeCompare(right.name, "zh-CN");
            }),
    })).filter((group) => group.providers.length > 0);

    const typeConfig = Object.prototype.hasOwnProperty.call(ASSET_TYPE_CONFIG, asset.type)
        ? ASSET_TYPE_CONFIG[asset.type as AssetType]
        : {
            label: currentAssetTypeConfig?.label || asset.type,
            labelEn: currentAssetTypeConfig?.labelEn || asset.type,
            color: currentAssetTypeConfig?.color || "bg-slate-100 text-slate-700",
        };

    const productInfoConfiguredRows = [
        {
            id: "ticker",
            label: getFieldLabel("ticker", "代币符号"),
            value: asset.ticker,
            visible: true,
        },
        {
            id: "totalValue",
            label: getFieldLabel("totalValue", "总锁仓量"),
            value: formatCurrency(asset.totalValueLocked, asset.currency || "USD"),
            visible: isFieldVisible("totalValue"),
        },
        {
            id: "tokenSupply",
            label: getFieldLabel("tokenSupply", "代币发行总量"),
            value: isFieldVisible("tokenSupply") && asset.tokenSupply ? formatNumber(asset.tokenSupply) : "-",
            visible: true,
        },
        {
            id: "tokenUnitDescription",
            label: getFieldLabel("tokenUnitDescription", "代币展示单位说明"),
            value: asset.tokenUnitDescription || "-",
            visible: isFieldVisible("tokenUnitDescription") && Boolean(asset.tokenUnitDescription),
        },
        {
            id: "chainAllocationSummary",
            label: getFieldLabel("chainAllocationSummary", "分链发行量配置"),
            value: asset.chainAllocationSummary || "-",
            visible: isFieldVisible("chainAllocationSummary") && Boolean(asset.chainAllocationSummary),
        },
        {
            id: "supportedCurrencies",
            label: getFieldLabel("supportedCurrencies", "支持申购币种"),
            value: asset.supportedCurrencies?.length ? asset.supportedCurrencies.join("、") : (asset.currency || "-"),
            visible: isFieldVisible("currency"),
        },
        {
            id: "minSubscription",
            label: getFieldLabel("minSubscription", "最低认购"),
            value: isFieldVisible("minSubscription") ? formatCurrency(asset.minSubscription, asset.currency || "USD") : "-",
            visible: true,
        },
        {
            id: "maxSubscription",
            label: getFieldLabel("maxSubscription", "最高认购"),
            value: isFieldVisible("maxSubscription") && typeof asset.maxSubscription === "number"
                ? formatCurrency(asset.maxSubscription, asset.currency || "USD")
                : "-",
            visible: isFieldVisible("maxSubscription") && typeof asset.maxSubscription === "number",
        },
        {
            id: "maturity",
            label: getFieldLabel("maturity", "赎回周期"),
            value: isFieldVisible("maturity") ? asset.maturity : "-",
            visible: true,
        },
    ]
        .filter((item) => item.visible)
        .sort((a, b) => {
            const aIndex = configuredInvestorFieldOrder.indexOf(a.id);
            const bIndex = configuredInvestorFieldOrder.indexOf(b.id);
            return (aIndex === -1 ? Number.MAX_SAFE_INTEGER : aIndex) - (bIndex === -1 ? Number.MAX_SAFE_INTEGER : bIndex);
        });

    const productInfoStaticRows = [
        {
            id: "chain",
            label: "所在链",
            value: (
                <div className="flex items-center gap-2">
                    <ChainIcon chain={asset.chain} />
                    <span className="font-medium capitalize">{asset.chain}</span>
                </div>
            ),
        },
        {
            id: "investorCount",
            label: "投资者数量",
            value: <span className="font-medium">{asset.investorCount?.toLocaleString() || "-"}</span>,
        },
        {
            id: "currentNav",
            label: "当前净值",
            value: <span className="font-medium">{formatCurrency((() => { const s = getProductNAV(asset.id); return s ? s.currentNAV : asset.currentNav; })(), asset.currency || "USD")}</span>,
        },
        {
            id: "navDate",
            label: "最近净值披露日",
            value: <span className="font-medium">{asset.navDate || "-"}</span>,
        },
        {
            id: "contractAddress",
            label: "合约地址",
            value: asset.contractAddress || "-",
        },
    ];
    const disclosureMetricCards = [
        {
            id: "tokenSupply",
            label: getFieldLabel("tokenSupply", "代币发行总量"),
            value: isFieldVisible("tokenSupply") ? formatNumber(asset.tokenSupply || asset.totalShares || 0) : "-",
            tone: "text-gray-900",
            hint: "该 RWA 项目已发行的总份额",
        },
        {
            id: "availableSubscriptionSupply",
            label: getFieldLabel("availableSubscriptionSupply", "剩余可认购量"),
            value: isFieldVisible("availableSubscriptionSupply") ? formatNumber(asset.availableSubscriptionSupply || 0) : "-",
            tone: "text-emerald-600",
            hint: "仍可继续开放认购的剩余份额",
        },
        {
            id: "topWalletHoldings",
            label: "前五大持仓钱包",
            value: String(topWalletHoldings.length),
            tone: "text-gray-900",
            hint: "展示当前在册的前五大钱包样本",
        },
    ].sort((a, b) => {
        const aIndex = configuredInvestorFieldOrder.indexOf(a.id);
        const bIndex = configuredInvestorFieldOrder.indexOf(b.id);
        return (aIndex === -1 ? Number.MAX_SAFE_INTEGER : aIndex) - (bIndex === -1 ? Number.MAX_SAFE_INTEGER : bIndex);
    });
    const complianceSections = [
        {
            id: "investor-eligibility",
            title: "投资者准入要求",
            items: [
                {
                    label: "KYC 等级要求",
                    value: asset.complianceKycLevel || "-",
                },
                {
                    label: "允许投资者类型",
                    value: Array.isArray(asset.complianceInvestorTypes) && asset.complianceInvestorTypes.length > 0
                        ? asset.complianceInvestorTypes.map((t) => {
                            const map: Record<string, string> = {
                                retail: "普通投资者",
                                accredited: "合格投资者",
                                institutional: "机构投资者",
                            };
                            return map[t] || t;
                        }).join("、")
                        : "-",
                },
                {
                    label: "最低风险承受能力",
                    value: asset.complianceMinInvestorRiskTolerance
                        ? `C${asset.complianceMinInvestorRiskTolerance} 级及以上`
                        : "-",
                },
                {
                    label: "允许销售国家/地区",
                    value: Array.isArray(asset.complianceNationalityList) && asset.complianceNationalityList.length > 0
                        ? asset.complianceNationalityList.join("、")
                        : "-",
                },
            ],
        },
        {
            id: "subscription-limits",
            title: "认购与持仓限制",
            items: [
                {
                    label: "单次最小购买量",
                    value: formatCurrency(asset.minSubscription, asset.currency || "USD"),
                },
                ...(typeof asset.maxSubscription === "number"
                    ? [{
                        label: "单次最大购买量",
                        value: formatCurrency(asset.maxSubscription, asset.currency || "USD"),
                    }]
                    : []),
                ...(typeof asset.complianceMaxHoldingPerInvestor === "number"
                    ? [{
                        label: "单投资者最大持仓",
                        value: formatCurrency(asset.complianceMaxHoldingPerInvestor, asset.currency || "USD"),
                    }]
                    : []),
                ...(typeof asset.complianceMaxInvestorCount === "number"
                    ? [{
                        label: "最大投资者数量",
                        value: `${asset.complianceMaxInvestorCount.toLocaleString()} 人`,
                    }]
                    : []),
            ],
        },
        {
            id: "risk-compliance",
            title: "风控与合规名单",
            items: [
                {
                    label: "风险等级",
                    value: (() => {
                        const map: Record<string, string> = {
                            low: "低风险",
                            medium: "中风险",
                            high: "高风险",
                        };
                        return map[asset.riskLevel] || asset.riskLevel;
                    })(),
                },
                ...(Array.isArray(asset.complianceCustomBlacklists) && asset.complianceCustomBlacklists.length > 0
                    ? asset.complianceCustomBlacklists.map((item, idx) => ({
                        label: idx === 0 ? "合规黑名单" : "",
                        value: item,
                    }))
                    : []),
            ],
        },
    ];

    return (
        <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
            <div className="container mx-auto px-4 py-8 max-w-6xl">
                <Button variant="ghost" asChild className="mb-6">
                    <Link href="/investor/assets">
                        <ArrowLeft className="h-4 w-4 mr-2" />返回产品列表
                                  </Link>
                </Button>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 space-y-6">
                        <Card>
                            <CardHeader>
                                <div className="flex items-start justify-between">
                                    <div className="flex items-center gap-4">
                                        <div
                                            className={`h-14 w-14 rounded-xl ${typeConfig.color} flex items-center justify-center`}>
                                            <span className="text-2xl font-bold">{asset.ticker.slice(0, 2)}</span>
                                        </div>
                                        <div>
                                            <CardTitle className="text-xl">{asset.name}</CardTitle>
                                            <p className="text-gray-500">{asset.code}· {asset.ticker}</p>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Badge
                                            className={cn(
                                                asset.riskLevel === "low" ? "bg-emerald-100 text-emerald-700" : asset.riskLevel === "medium" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-700"
                                            )}>
                                            {getEnumLabel("riskLevel", asset.riskLevel, asset.riskLevel === "low" ? "低风险" : asset.riskLevel === "medium" ? "中风险" : "高风险")}
                                        </Badge>
                                        <Badge className="bg-blue-100 text-blue-700">{typeConfig.label}</Badge>
                                        <Badge className="bg-emerald-100 text-emerald-700">{asset.publicWorkflowLabel || "已上线投资者门户"}</Badge>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <p className="text-gray-600">{asset.description}</p>
                            </CardContent>
                        </Card>
                        {/* RWA 资产特点轮播广告位 */}
                        <Card className="overflow-hidden border-0 shadow-xl">
                            <CardContent className="p-0">
                                <CarouselBanner
                                    assetId={Array.isArray(params.id) ? params.id[0] : params.id}
                                    bannerImage={asset.bannerImage}
                                />
                            </CardContent>
                        </Card>
                        {asset.issuanceSummary && (
                        <Card>
                            <CardHeader className="pb-3">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-lg bg-amber-100 flex items-center justify-center">
                                        <FileText className="h-5 w-5 text-amber-600" />
                                    </div>
                                    <div>
                                        <CardTitle className="text-base">发行摘要</CardTitle>
                                        <p className="text-sm text-gray-500">发行方对本期资产的整体说明</p>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">{asset.issuanceSummary}</p>
                            </CardContent>
                        </Card>
                        )}
                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <CardTitle>净值走势</CardTitle>
                                    <div className="flex items-center gap-4 text-sm">
                                        {(() => {
                                          const navSummary = getProductNAV(asset.id);
                                          if (navSummary) {
                                            return (
                                              <>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-gray-500">当前NAV</span>
                                                    <span className="font-bold text-lg">${navSummary.currentNAV.toFixed(4)}</span>
                                                </div>
                                                <div className={`flex items-center gap-1 ${navSummary.change24h >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                                                    {navSummary.change24h >= 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                                                    <span className="font-medium">{navSummary.change24h >= 0 ? '+' : ''}{navSummary.change24h.toFixed(2)}%</span>
                                                </div>
                                                <span className="text-xs text-gray-400">更新于 {navSummary.lastUpdateDate}</span>
                                              </>
                                            );
                                          }
                                          return (
                                            <>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-gray-500">当前NAV</span>
                                                    <span className="font-bold text-lg">${asset.currentNav.toFixed(4)}</span>
                                                </div>
                                                <div className="flex items-center gap-1 text-emerald-600">
                                                    <TrendingUp className="h-4 w-4" />
                                                    <span className="font-medium">+{asset.annualReturn.toFixed(1)}%</span>
                                                </div>
                                            </>
                                          );
                                        })()}
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="h-64">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <LineChart data={(() => {
                                          const navHistory = getNAVHistory(asset.id);
                                          if (navHistory.length > 0) {
                                            return [...navHistory].reverse().map(r => ({ date: r.navDate.slice(5), nav: r.nav }));
                                          }
                                          return asset.navHistory;
                                        })()}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                                            <XAxis dataKey="date" stroke="#9ca3af" fontSize={12} />
                                            <YAxis
                                                stroke="#9ca3af"
                                                fontSize={12}
                                                domain={["dataMin - 0.005", "dataMax + 0.005"]}
                                                tickFormatter={value => `$${value.toFixed(3)}`} />
                                            <Tooltip
                                                formatter={(value: number) => [`$${value.toFixed(4)}`, "NAV"]}
                                                labelStyle={{
                                                    color: "#374151"
                                                }}
                                                contentStyle={{
                                                    borderRadius: "8px",
                                                    border: "1px solid #e5e7eb"
                                                }} />
                                            <Line
                                                type="monotone"
                                                dataKey="nav"
                                                stroke="#2563eb"
                                                strokeWidth={2}
                                                dot={{
                                                    fill: "#2563eb",
                                                    strokeWidth: 2,
                                                    r: 4
                                                }}
                                                activeDot={{
                                                    r: 6
                                                }} />
                                        </LineChart>
                                    </ResponsiveContainer>
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle>认购与持仓披露</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                <div className="grid gap-4 md:grid-cols-3">
                                    {disclosureMetricCards.map((card) => (
                                        <div key={card.id} className="rounded-lg border bg-slate-50 p-4">
                                            <p className="text-sm text-gray-500">{card.label}</p>
                                            <p className={cn("mt-2 text-2xl font-bold", card.tone)}>{card.value}</p>
                                            <p className="mt-1 text-xs text-gray-500">{card.hint}</p>
                                        </div>
                                    ))}
                                </div>

                                <div className="mb-6 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                                    <div
                                        className="flex items-center gap-2 cursor-pointer select-none"
                                        onClick={() => setIsWalletListExpanded(!isWalletListExpanded)}
                                    >
                                        <Info className="h-4 w-4 text-blue-600" />
                                        <h4 className="text-sm font-medium text-blue-900">前五大持仓钱包地址及持仓情况</h4>
                                        {isWalletListExpanded ? (
                                            <ChevronUp className="h-4 w-4 text-blue-600 ml-auto" />
                                        ) : (
                                            <ChevronDown className="h-4 w-4 text-blue-600 ml-auto" />
                                        )}
                                    </div>
                                    {isWalletListExpanded && (
                                        <div className="mt-3 space-y-3">
                                            {topWalletHoldings.length > 0 ? topWalletHoldings.map((wallet, index) => (
                                                <div key={`${wallet.walletAddress}-${index}`} className="rounded-lg bg-white p-3">
                                                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                                                        <div className="min-w-0">
                                                            <p className="break-all font-mono text-xs text-gray-500">{wallet.walletAddress}</p>
                                                            <p className="mt-1 text-xs text-gray-500">链：{wallet.chain} · 投资者类型：{wallet.investorType}</p>
                                                        </div>
                                                        <div className="grid grid-cols-2 gap-4 text-sm md:min-w-[240px]">
                                                            <div>
                                                                <p className="text-gray-500">持仓份额</p>
                                                                <p className="mt-1 font-semibold text-gray-900">{wallet.shares.toLocaleString()}</p>
                                                            </div>
                                                            <div>
                                                                <p className="text-gray-500">持仓金额</p>
                                                                <p className="mt-1 font-semibold text-gray-900">${wallet.balance.toLocaleString()}</p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            )) : (
                                                <div className="rounded-lg bg-white p-3 text-sm text-gray-500">
                                                    当前暂无可展示的钱包持仓样本。
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Underlying Assets Section */}
                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="h-10 w-10 rounded-lg bg-emerald-100 flex items-center justify-center">
                                            <BarChart3 className="h-5 w-5 text-emerald-600" />
                                        </div>
                                        <div>
                                            <CardTitle>底层资产</CardTitle>
                                            <p className="text-sm text-gray-500">{asset.underlyingAsset}</p>
                                            {isFieldVisible("underlyingAssetJurisdiction") && asset.underlyingAssetJurisdiction && (
                                              <div className="flex items-center gap-1.5 mt-1">
                                                <Globe className="h-3.5 w-3.5 text-blue-500" />
                                                <span className="text-xs text-blue-600 font-medium">{getFieldLabel("underlyingAssetJurisdiction", "法律属地")}: {asset.underlyingAssetJurisdiction}</span>
                                              </div>
                                            )}
                                        </div>
                                    </div>

                                </div>
                            </CardHeader>
                            <CardContent>
                                {/* Asset Allocation */}
                                {isFieldVisible("assetAllocation") && (
                                <div className="mb-6">
                                    <h4 className="text-sm font-medium text-gray-700 mb-3">{getFieldLabel("assetAllocation", "资产配置")}</h4>
                                    <div className="space-y-3">
                                        {asset.underlyingAssetAllocation.map((item, index) => (
                                            <div key={index} className="rounded-lg border border-emerald-100 bg-emerald-50/40 p-3">
                                                <div className="flex items-center gap-3">
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-sm font-medium text-gray-900">{item.category}</span>
                                                            <Badge className="bg-emerald-100 text-emerald-700">{item.percentage}%</Badge>
                                                        </div>
                                                        <p className="mt-1 text-xs text-gray-500">对应估值金额约 ${(item.amount / 1000000).toFixed(2)}M</p>
                                                        {item.supportingFile && (
                                                            <div className="mt-2 flex items-center gap-2">
                                                                <FileText className="h-3 w-3 text-emerald-600" />
                                                                <span className="text-xs text-emerald-700">{item.supportingFile.name}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="w-32">
                                                        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                                                            <div 
                                                                className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all"
                                                                style={{ width: `${item.percentage}%` }}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                )}

                                {visibleSpecificFields.length > 0 && (
                                    <div className="mb-6 rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
                                        <div className="flex items-center gap-2">
                                            <Info className="h-4 w-4 text-emerald-600" />
                                            <h4 className="text-sm font-medium text-emerald-900">该资产类型专属披露参数</h4>
                                        </div>
                                        <div className="mt-3 grid gap-3 md:grid-cols-2">
                                            {visibleSpecificFields.map((field) => (
                                                <div key={field.id} className="rounded-lg bg-white p-3">
                                                    <p className="text-xs text-gray-500">{field.label}</p>
                                                    <p className="mt-1 text-sm font-medium text-gray-900">{asset.specificFields?.[field.name]}</p>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {asset.disclosureCoverage && asset.disclosureCoverage.length > 0 && (
                                    <div className="mb-6 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
                                        <div
                                            className="flex items-center gap-2 cursor-pointer select-none"
                                            onClick={() => setDisclosureExpanded(!disclosureExpanded)}
                                        >
                                            <Info className="h-4 w-4 text-blue-600" />
                                            <h4 className="text-sm font-medium text-blue-900">该资产配置的披露依据</h4>
                                            {disclosureExpanded ?
                                                <ChevronUp className="h-4 w-4 text-blue-600 ml-auto" /> :
                                                <ChevronDown className="h-4 w-4 text-blue-600 ml-auto" />
                                            }
                                        </div>
                                        {disclosureExpanded && (
                                            <div className="mt-3 space-y-3">
                                                {asset.disclosureCoverage
                                                    .filter((coverage) => coverage.key === "asset_allocation")
                                                    .map((coverage) => (
                                                        <div key={coverage.key} className="rounded-lg bg-white p-3">
                                                            <p className="text-sm font-medium text-gray-900">{coverage.title}</p>
                                                            <p className="mt-1 text-xs leading-relaxed text-gray-500">{coverage.description}</p>
                                                            <div className="mt-3 flex flex-wrap gap-2">
                                                                {coverage.supportingDocuments.map((document) => {
                                                                    const matchedDoc = (asset.allDocuments || []).find((d) => d.id === document.id);
                                                                    return (
                                                                        <button
                                                                            key={document.id}
                                                                            type="button"
                                                                            onClick={() => {
                                                                                if (matchedDoc) {
                                                                                    setPreviewDocument(matchedDoc);
                                                                                } else {
                                                                                    const hashBase = `${document.id}-${document.updatedAt}`;
                                                                                    const hash = 'Qm' + Array.from(hashBase).map(c => c.charCodeAt(0).toString(16)).join('').slice(0, 44).padEnd(44, '0');
                                                                                    setPreviewDocument({
                                                                                        id: document.id,
                                                                                        name: document.name,
                                                                                        type: document.type,
                                                                                        typeLabel: document.typeLabel,
                                                                                        source: document.source,
                                                                                        status: document.status,
                                                                                        updatedAt: document.updatedAt,
                                                                                        description: '',
                                                                                        downloadUrl: '',
                                                                                        isLatest: true,
                                                                                        hash,
                                                                                        history: [],
                                                                                    });
                                                                                }
                                                                            }}
                                                                            className="inline-flex items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs text-blue-700 transition-colors hover:bg-blue-100 hover:border-blue-200"
                                                                        >
                                                                            <Eye className="h-3 w-3" />
                                                                            <span>{document.typeLabel} · {document.source}</span>
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>
                                                    ))}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Expanded Details */}
                                <div className="space-y-6 pt-4 border-t">
                                        {/* Asset Manager */}
                                        <div>
                                            <h4 className="text-sm font-medium text-gray-700 mb-3 flex items-center gap-2">
                                                <Shield className="h-4 w-4 text-blue-600" />
                                                资产管理人
                                            </h4>
                                            <div className="bg-slate-50 rounded-lg p-4">
                                                <div className="flex items-start justify-between">
                                                    <div>
                                                        <p className="font-semibold text-gray-900">{asset.assetManager.name}</p>
                                                        <p className="text-sm text-gray-500 mt-1">{asset.assetManager.license}</p>
                                                    </div>
                                                    <Badge className="bg-emerald-100 text-emerald-700">评级 {asset.assetManager.rating}</Badge>
                                                </div>
                                                <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-gray-200">
                                                    <div>
                                                        <p className="text-xs text-gray-500">管理规模 (AUM)</p>
                                                        <p className="font-medium">${(asset.assetManager.aum / 1000000).toFixed(0)}M</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-gray-500">成立时间</p>
                                                        <p className="font-medium">{asset.assetManager.established}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Custodian */}
                                        <div>
                                            <h4 className="text-sm font-medium text-gray-700 mb-3 flex items-center gap-2">
                                                <Lock className="h-4 w-4 text-purple-600" />
                                                托管机构
                                            </h4>
                                            <div className="bg-slate-50 rounded-lg p-4">
                                                <div className="flex items-start justify-between">
                                                    <div>
                                                        <p className="font-semibold text-gray-900">{asset.custodian.name}</p>
                                                        <p className="text-sm text-gray-500 mt-1">{asset.custodian.license}</p>
                                                    </div>
                                                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                                                </div>
                                                <div className="mt-3 pt-3 border-t border-gray-200">
                                                    <div className="flex items-start gap-2">
                                                        <Shield className="h-4 w-4 text-emerald-600 mt-0.5" />
                                                        <p className="text-sm text-gray-600">{asset.custodian.assetSafeguard}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Auditor */}
                                        <div>
                                            <h4 className="text-sm font-medium text-gray-700 mb-3 flex items-center gap-2">
                                                <FileText className="h-4 w-4 text-amber-600" />
                                                审计机构
                                            </h4>
                                            <div className="bg-slate-50 rounded-lg p-4">
                                                <div className="flex items-start justify-between">
                                                    <div>
                                                        <p className="font-semibold text-gray-900">{asset.auditor.name}</p>
                                                        <p className="text-sm text-gray-500 mt-1">{asset.auditor.report}</p>
                                                    </div>
                                                </div>
                                                <div className="mt-3 pt-3 border-t border-gray-200">
                                                    <div className="flex items-center gap-2">
                                                        <Calendar className="h-4 w-4 text-gray-400" />
                                                        <p className="text-sm text-gray-600">最近审计日期: {asset.auditor.lastAuditDate}</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                            </CardContent>
                        </Card>
                        {asset.serviceProviders && asset.serviceProviders.length > 0 && (
                        <Card>
                            <CardHeader 
                                className="cursor-pointer select-none hover:bg-gray-50/30 transition-colors"
                                onClick={() => setServiceProvidersExpanded(!serviceProvidersExpanded)}
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className="h-10 w-10 rounded-lg bg-indigo-100 flex items-center justify-center">
                                            <Building2 className="h-5 w-5 text-indigo-600" />
                                        </div>
                                        <div>
                                            <CardTitle>参与服务机构</CardTitle>
                                            <p className="text-sm text-gray-500">投资者可查看发行方指定并已提交资料的服务机构信息</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Badge className="bg-indigo-100 text-indigo-700">{asset.serviceProviders.length} 家</Badge>
                                        {serviceProvidersExpanded ? 
                                            <ChevronUp className="h-5 w-5 text-gray-400" /> : 
                                            <ChevronDown className="h-5 w-5 text-gray-400" />
                                        }
                                    </div>
                                </div>
                            </CardHeader>
                            {serviceProvidersExpanded && (
                            <CardContent className="p-0">
                                <div className="divide-y divide-gray-100">
                                    {groupedServiceProviders.map((group) => (
                                        <div key={group.type}>
                                            <div className="flex items-center justify-between px-6 py-3 bg-gray-50/50">
                                                <div className="flex items-center gap-2">
                                                    <h5 className="font-semibold text-gray-900 text-sm">{group.label}</h5>
                                                    <span className="text-xs text-gray-400">·</span>
                                                    <p className="text-xs text-gray-500">
                                                        主机构：{group.providers.find((provider) => provider.isPrimary)?.name || "未设置"}
                                                    </p>
                                                </div>
                                                <Badge variant="outline" className="bg-white text-xs">{group.providers.length} 家</Badge>
                                            </div>
                                            <div className="p-3 space-y-2">
                                                {group.providers.map((provider) => (
                                                    <div key={provider.id} className={cn(
                                                        "rounded-lg border px-4 py-3 transition-all duration-200 hover:shadow-sm",
                                                        provider.isPrimary 
                                                            ? "border-emerald-200 bg-gradient-to-r from-emerald-50 to-white" 
                                                            : "border-gray-100 bg-white",
                                                    )}>
                                                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                                                            {/* 左侧：机构名称和基本信息 */}
                                                            <div className="flex-1 min-w-0">
                                                                <div className="flex items-center gap-2 flex-wrap">
                                                                    <p className="font-semibold text-gray-900 text-sm">{provider.name}</p>
                                                                    <span className="text-xs text-gray-400">·</span>
                                                                    <p className="text-xs text-gray-500">{provider.typeLabel}</p>
                                                                    {provider.isPrimary && (
                                                                        <Badge className="bg-emerald-100 text-emerald-700 text-xs">主机构</Badge>
                                                                    )}
                                                                </div>
                                                                {provider.licenseNumber && (
                                                                    <div className="mt-1 inline-flex items-center gap-1 text-xs text-blue-600">
                                                                        <Lock className="h-3 w-3" />
                                                                        <span>平台机构码：{provider.licenseNumber}</span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                            
                                                            {/* 右侧：联系人 */}
                                                            {provider.contactPerson && (
                                                                <div className="text-right text-xs text-gray-500 shrink-0">
                                                                    <p className="text-gray-700 font-medium">{provider.contactPerson}</p>
                                                                    {provider.contactEmail && <p className="text-gray-400">{provider.contactEmail}</p>}
                                                                </div>
                                                            )}
                                                        </div>
                                                        
                                                        {/* 职责标签 - 单行展示 */}
                                                        {provider.responsibilities && provider.responsibilities.length > 0 && (
                                                            <div className="mt-2 flex flex-wrap gap-1">
                                                                {provider.responsibilities.map((item) => (
                                                                    <span key={item} className="inline-flex items-center px-2 py-0.5 text-xs text-gray-600 bg-gray-100 rounded">
                                                                        {item}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        )}
                                                        
                                                        {/* 合作协议 - 支持在线预览 */}
                                                        {provider.agreementName && (
                                                            <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                                                                <div className="flex items-center gap-1.5 text-gray-500 min-w-0 flex-1">
                                                                    <FileText className="h-3 w-3 shrink-0" />
                                                                    <span className="truncate">协议：{provider.agreementName}</span>
                                                                </div>
                                                                <Button 
                                                                    variant="ghost" 
                                                                    size="icon"
                                                                    className="h-6 w-6 text-blue-600 hover:bg-blue-50 hover:text-blue-700"
                                                                    onClick={() => setPreviewAgreement({
                                                                        name: provider.agreementName || '',
                                                                        url: '/documents/sample-asset-document.pdf'
                                                                    })}
                                                                    title="查看协议"
                                                                >
                                                                    <Eye className="h-3.5 w-3.5" />
                                                                </Button>
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                            )}
                        </Card>
                        )}
                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div
                                            className="h-10 w-10 rounded-lg bg-blue-100 flex items-center justify-center">
                                            <Building2 className="h-5 w-5 text-blue-600" />
                                        </div>
                                        <div>
                                            <CardTitle>发行方信息</CardTitle>
                                            <p className="text-sm text-gray-500">{asset.manager}</p>
                                        </div>
                                    </div>

                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-lg mb-4">
                                    <div
                                        className={cn(
                                            "h-10 w-10 rounded-full flex items-center justify-center",
                                            asset.issuerKYB.kybStatus === "verified" ? "bg-emerald-100" : "bg-amber-100"
                                        )}>
                                        {asset.issuerKYB.kybStatus === "verified" ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <Clock className="h-5 w-5 text-amber-600" />}
                                    </div>
                                    <div className="flex-1">
                                        <p className="font-medium">KYB认证{asset.issuerKYB.kybStatus === "verified" ? "已通过" : "审核中"}
                                        </p>
                                        <p className="text-sm text-gray-500">认证有效期至: {asset.issuerKYB.kybExpireDate}
                                        </p>
                                    </div>
                                    <Badge
                                        className={cn(
                                            asset.issuerKYB.kybStatus === "verified" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                                        )}>
                                        {asset.issuerKYB.kybStatus === "verified" ? "已认证" : "待审核"}
                                    </Badge>
                                </div>
                                <div className="space-y-4 pt-4 border-t">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <p className="text-xs text-gray-500 mb-1">公司名称</p>
                                            <p className="font-medium">{asset.issuerKYB.companyName}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-gray-500 mb-1">注册编号</p>
                                            <p className="font-medium">{asset.issuerKYB.registrationNumber}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-gray-500 mb-1">注册管辖区</p>
                                            <p className="font-medium">{asset.issuerKYB.jurisdiction}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-gray-500 mb-1">注册日期</p>
                                            <p className="font-medium">{asset.issuerKYB.registrationDate}</p>
                                        </div>
                                    </div>
                                    <div>
                                        <p className="text-xs text-gray-500 mb-1">注册地址</p>
                                        <p className="font-medium text-sm">{asset.issuerKYB.address}</p>
                                    </div>
                                    <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                        <div className="flex items-center gap-2">
                                            <Globe className="h-4 w-4 text-gray-400" />
                                            <a
                                                href={asset.issuerKYB.website}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-sm text-blue-600 hover:underline">
                                                {asset.issuerKYB.website}
                                            </a>
                                        </div>
                                        <ExternalLink className="h-4 w-4 text-gray-400" />
                                    </div>

                                </div>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div
                                            className="h-10 w-10 rounded-lg bg-purple-100 flex items-center justify-center">
                                            <FileText className="h-5 w-5 text-purple-600" />
                                        </div>
                                        <div>
                                            <CardTitle>审计报告</CardTitle>
                                            <p className="text-sm text-gray-500">仅展示最新的关键审计、估值与净值披露资料摘要</p>
                                        </div>
                                    </div>

                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2">
                                    {asset.auditReports.map(report => <div
                                        key={report.id}
                                        className="flex items-center justify-between p-3 rounded-lg border border-gray-100 hover:border-gray-200 hover:bg-slate-50 transition-colors">
                                        <div className="flex items-center gap-3">
                                            {getReportIcon(report.type)}
                                            <div>
                                                <p className="font-medium text-sm">{report.title}</p>
                                                <p className="text-xs text-gray-500">{report.titleEn}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4">
                                            <div className="text-right">
                                                <p className="text-xs text-gray-500">{report.date}</p>
                                                <p className="text-xs text-gray-400">{report.size}</p>
                                            </div>
                                            <Button 
                                            variant="ghost" 
                                            size="icon"
                                            className="h-8 w-8 text-blue-600 hover:bg-blue-50 hover:text-blue-700"
                                            onClick={() => {
                                                const url = report.previewUrl || "/documents/sample-asset-document.pdf";
                                                const hashBase = `${report.id}-${report.date}`;
                                                const hash = 'Qm' + Array.from(hashBase).map(c => c.charCodeAt(0).toString(16)).join('').slice(0, 44).padEnd(44, '0');
                                                setPreviewDocument({
                                                    id: report.id,
                                                    name: report.title,
                                                    type: "audit" as const,
                                                    typeLabel: report.type === "audit" ? "审计报告" : report.type === "valuation" ? "估值报告" : report.type === "compliance" ? "合规报告" : "季度报告",
                                                    source: "Asia Pacific Treasury",
                                                    updatedAt: report.date,
                                                    status: "approved",
                                                    isLatest: true,
                                                    description: `${report.titleEn} · ${report.size}`,
                                                    hash,
                                                    history: [{
                                                        version: "v1.0",
                                                        updatedAt: report.date,
                                                        status: "approved",
                                                        summary: `${report.title} 首次披露`,
                                                        isLatest: true,
                                                        previewUrl: url,
                                                        hash,
                                                    }],
                                                    previewUrl: url,
                                                    downloadUrl: url,
                                                });
                                            }}
                                            title="查看"
                                        >
                                            <Eye className="h-4 w-4" />
                                        </Button>
                                        </div>
                                    </div>)}
                                </div>
                                {asset.auditReports.length > 3 && !reportsExpanded && <Button
                                    variant="ghost"
                                    className="w-full mt-2"
                                    onClick={() => setReportsExpanded(true)}>查看更多关键报告 ({asset.auditReports.length - 3}份)
                                                      </Button>}
                            </CardContent>
                        </Card>
                        {asset.allDocuments && asset.allDocuments.length > 0 && (
                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-10 w-10 rounded-lg bg-slate-100 flex items-center justify-center">
                                                        <FileText className="h-5 w-5 text-slate-600" />
                                                    </div>
                                                    <div>
                                                        <CardTitle>完整资料清单</CardTitle>
                                                        <p className="text-sm text-gray-500">按发行方 / 律所 / 会计所 / 基金秘书 / 持牌券商分组展示已披露资料</p>
                                        </div>
                                    </div>
                                    <Badge className="bg-slate-100 text-slate-700">{publishedDocumentCount} 份</Badge>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-3">
                                    {visibleDocumentGroups.map((groupKey) => {
                                        const group = RWA_DOCUMENT_GROUP_META[groupKey];
                                        const documents = groupedDocuments[groupKey];
                                        return (
                                            <div key={groupKey} className="rounded-xl border border-gray-200 bg-white">
                                                <div className="flex flex-col gap-2 border-b border-gray-100 px-4 py-4 md:flex-row md:items-center md:justify-between">
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <p className="font-semibold text-gray-900">{group.title}</p>
                                                            <Badge className={group.badgeClassName}>{documents.length} 份</Badge>
                                                        </div>
                                                        <p className="mt-1 text-sm text-gray-500">{group.description}</p>
                                                    </div>
                                                </div>
                                                <div className="divide-y divide-gray-100">
                                                    {documents.map((doc) => (
                                                        <div key={doc.id} className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between">
                                                            <div>
                                                                <div className="flex flex-wrap items-center gap-2">
                                                                    <p className="font-medium text-gray-900">{doc.name}</p>
                                                                    <Badge variant="outline">{doc.typeLabel}</Badge>
                                                                    <Badge className="bg-emerald-100 text-emerald-700">已披露</Badge>
                                                                </div>
                                                                <p className="mt-1 text-sm text-gray-500">提交方：{doc.source} · 披露时间：{doc.updatedAt} · {doc.isLatest ? "当前最新版本" : "历史版本"}</p>
                                                                <p className="mt-1 text-sm text-gray-600">{doc.description}</p>
                                                                {doc.history.length > 1 && (
                                                                    <div className="mt-2 flex flex-wrap gap-2">
                                                                        {doc.history.map((historyItem) => (
                                                                            <Badge key={`${doc.id}-${historyItem.version}`} variant="outline" className={cn(
                                                                                historyItem.isLatest ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "bg-slate-50 text-slate-600"
                                                                            )}>
                                                                                {historyItem.version} · {historyItem.updatedAt}
                                                                            </Badge>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <Button 
                                                                    variant="ghost" 
                                                                    size="icon" 
                                                                    className="h-8 w-8 text-blue-600 hover:bg-blue-50 hover:text-blue-700"
                                                                    onClick={() => setPreviewDocument(doc)}
                                                                    title="查看"
                                                                >
                                                                    <Eye className="h-4 w-4" />
                                                                </Button>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </CardContent>
                        </Card>
                        )}
                    </div>
                    <div className="space-y-6">
                        <Card>
                            <CardHeader>
                                <CardTitle>产品信息</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {[...productInfoConfiguredRows, ...productInfoStaticRows].map((row, index, rows) => (
                                    <div
                                        key={row.id}
                                        className={cn(
                                            "py-2",
                                            index < rows.length - 1 ? "border-b border-gray-100" : "",
                                        )}
                                    >
                                        <div className="text-xs text-gray-500 mb-1">{row.label}</div>
                                        {typeof row.value === "string" ? (
                                            row.id === "contractAddress" && row.value.length > 24 ? (
                                                <div className="flex flex-col gap-1">
                                                    <code className="font-mono font-medium text-sm text-gray-900 break-all">{row.value}</code>
                                                    <a
                                                        href={`https://etherscan.io/address/${row.value}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 hover:underline"
                                                    >
                                                        <ExternalLink className="h-3 w-3" />
                                                        区块浏览器查看
                                                    </a>
                                                </div>
                                            ) : (
                                                <div className="font-medium text-sm text-gray-900 whitespace-pre-wrap break-words">
                                                    {row.value}
                                                </div>
                                            )
                                        ) : (
                                            <div className="text-sm">{row.value}</div>
                                        )}
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader>
                                <div className="flex items-center gap-2">
                                    <ShieldCheck className="h-5 w-5 text-indigo-600" />
                                    <CardTitle>合规准入与认购限制</CardTitle>
                                </div>
                                <p className="text-sm text-gray-500">该产品的合规参数由发行方在发行资产时配置，并经平台流程审核后披露。</p>
                            </CardHeader>
                            <CardContent className="space-y-5">
                                {complianceSections.map((section) => (
                                    <div key={section.id} className="space-y-3">
                                        <div className="flex items-center gap-2">
                                            <div className="h-1 w-1 rounded-full bg-indigo-500" />
                                            <h4 className="text-sm font-semibold text-gray-800">{section.title}</h4>
                                        </div>
                                        <div className="rounded-lg border border-gray-100 bg-gray-50/50 divide-y divide-gray-100">
                                            {section.items.map((item, idx) => (
                                                <div
                                                    key={idx}
                                                    className="flex items-start justify-between px-4 py-2.5"
                                                >
                                                    <span className="text-sm text-gray-500 shrink-0 mr-4">{item.label}</span>
                                                    <span className="text-sm font-medium text-gray-900 text-right">{item.value}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                        <Card className="bg-gradient-to-br from-emerald-500 to-emerald-600 text-white">
                            <CardContent className="pt-6">
                                <p className="text-emerald-100 mb-1">参考年化收益率</p>
                                <div className="flex items-baseline gap-2">
                                    <span className="text-4xl font-bold">+{asset.annualReturn.toFixed(1)}</span>
                                    <span className="text-2xl">%</span>
                                </div>
                                <p className="text-emerald-100 text-sm mt-2">基于当前披露收益口径估算，仅供参考
                                                    </p>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardContent className="pt-6">
                                <div className="space-y-4">
                                    <div className="p-4 bg-slate-50 rounded-lg">
                                        <p className="text-sm text-gray-500 mb-1">{getFieldLabel("minSubscription", "投资金额")}</p>
                                        <div className="flex items-center gap-2">
                                            <span className="text-2xl font-bold">{formatCurrency(asset.minSubscription, asset.currency || "USD")}</span>
                                            <span className="text-gray-500">起投</span>
                                        </div>
                                    </div>
                                    <Button onClick={handleInvest} className="w-full h-12 text-base">
                                        {!isAuthenticated ? "登录后认购" : user?.role === "investor" && user.kycStatus !== "accredited_verified" && user.kycStatus !== "kyb_verified" ? "升级后认购" : "立即认购"}
                                    </Button>
                                    <p className="text-xs text-center text-gray-500">
                                        认购前需满足合规要求、投资者适当性、额度、风险测评与钱包白名单准入。
                                    </p>
                                    {isAuthenticated && user?.role === "investor" && user.kycStatus !== "accredited_verified" && user.kycStatus !== "kyb_verified" && (
                                        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                                            <p className="font-semibold">升级合格投资者后可解锁</p>
                                            <div className="mt-2 grid gap-1.5">
                                                {["更高认购额度与合格产品准入", "风险测评、RWA 知识测评与风险认知书", "钱包白名单同步和链上支付", "合格投资者披露文件与份额协议记录"].map((item) => (
                                                    <span key={item} className="flex items-start gap-1.5">
                                                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                                        {item}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                        {/* Yield Calculator */}
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base flex items-center gap-2">
                                    <Calculator className="h-4 w-4 text-blue-600" />
                                    收益计算器
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div>
                                    <label className="text-sm text-gray-500 block mb-1">
                                        {getFieldLabel("minSubscription", "投资金额")} ({asset.currency || "USD"})
                                    </label>
                                    
                                    <input
                                        type="number"
                                        className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        placeholder={`最低 ${formatCurrency(asset.minSubscription, asset.currency || "USD")}`}
                                        onChange={(e) => {
                                            const val = parseFloat(e.target.value) || 0;
                                            if (val <= 0) {
                                                setCalculatorResult(null);
                                                return;
                                            }
                                            const annualRate = (asset.annualReturn || 5) / 100;
                                            const monthlyReturn = val * annualRate / 12;
                                            const yearlyReturn = val * annualRate;
                                            const totalReturn = val * Math.pow(1 + annualRate, asset.lockPeriod ? asset.lockPeriod / 12 : 1);
                                            setCalculatorResult({
                                                amount: val,
                                                monthlyReturn,
                                                yearlyReturn,
                                                totalReturn,
                                            });
                                        }}
                                    />
                                </div>
                                <div className="pt-2 border-t border-gray-100">
                                    {calculatorResult ? (
                                        <div className="space-y-2">
                                            <div className="flex justify-between text-sm">
                                                <span className="text-gray-500">月均收益</span>
                                                <span className="font-medium text-emerald-600">+{formatCurrency(calculatorResult.monthlyReturn, asset.currency || "USD")}</span>
                                            </div>
                                            <div className="flex justify-between text-sm">
                                                <span className="text-gray-500">年均收益</span>
                                                <span className="font-medium text-emerald-600">+{formatCurrency(calculatorResult.yearlyReturn, asset.currency || "USD")}</span>
                                            </div>
                                            <div className="flex justify-between text-sm">
                                                <span className="text-gray-500">{asset.lockPeriod ? `${asset.lockPeriod}个月总收益` : "1年总收益"}</span>
                                                <span className="font-bold text-emerald-600">+{formatCurrency(calculatorResult.totalReturn - calculatorResult.amount, asset.currency || "USD")}</span>
                                            </div>
                                            <div className="flex justify-between text-sm">
                                                <span className="text-gray-500">{asset.lockPeriod ? "到期总额" : "期末总额"}</span>
                                                <span className="font-bold">{formatCurrency(calculatorResult.totalReturn, asset.currency || "USD")}</span>
                                            </div>
                                            {asset.lockPeriod ? (
                                                <div className="flex items-center gap-1 text-xs text-gray-400 mt-1">
                                                    <Clock className="h-3 w-3" />
                                                    <span>锁仓期 {asset.lockPeriod} 个月，期间不可赎回</span>
                                                </div>
                                            ) : null}
                                        </div>
                                    ) : (
                                        <p className="text-xs text-gray-400 text-center">输入金额查看参考收益测算</p>
                                    )}
                                </div>
                                <div className="flex items-start gap-1.5 text-[10px] text-gray-400">
                                    <Info className="h-3 w-3 shrink-0 mt-0.5" />
                                    <span>参考收益基于当前展示的年化收益率 {asset.annualReturn.toFixed(1)}% 估算，仅供参考</span>
                                </div>
                            </CardContent>
                        </Card>

                    </div>
                </div>
            </div>

            <DocumentPreviewDialog
                open={!!previewAgreement}
                onOpenChange={(open) => !open && setPreviewAgreement(null)}
                document={previewAgreement ? {
                    name: previewAgreement.name,
                    typeLabel: '合作协议',
                    source: '服务机构',
                    status: 'approved',
                    previewUrl: previewAgreement.url,
                    summary: '服务机构合作协议，约定双方权利义务与服务条款。'
                } : null}
                description="合作协议 PDF 在线预览"
                showDownload={false}
            />

            <DocumentPreviewDialog
                open={!!previewDocument}
                onOpenChange={(open) => !open && setPreviewDocument(null)}
                document={previewDocument ? {
                    id: previewDocument.id,
                    name: previewDocument.name,
                    typeLabel: previewDocument.typeLabel,
                    source: previewDocument.source,
                    updatedAt: previewDocument.updatedAt,
                    status: previewDocument.status as 'approved' | 'pending' | 'rejected',
                    description: previewDocument.description,
                    summary: getRwaDocumentPreviewSummary(previewDocument),
                    previewUrl: previewDocument.previewUrl,
                    hash: previewDocument.hash,
                    history: previewDocument.history,
                } : null}
                description="投资者可在此查看该 RWA 资产对应资料的摘要内容，仅支持查看，不提供下载。"
                showDownload={false}
            />
        </div>
    );
}

function CarouselBanner({ assetId, bannerImage }: { assetId: string; bannerImage?: string }) {
    const [current, setCurrent] = useState(0);
    type Slide = {
        id: number;
        title: string;
        subtitle: string;
        gradient: string;
        image?: string;
        icon: React.ReactNode;
        features: Array<{ icon: React.ReactNode; label: string }>;
        cta: string;
    };
    const defaultSlides: Slide[] = [
        {
            id: 0,
            title: "真实资产背书 · 链上透明 · 稳健收益",
            subtitle: "为什么选择 RWA 资产？",
            gradient: "from-indigo-600 via-purple-600 to-pink-500",
            icon: <Sparkles className="h-5 w-5 text-yellow-300" />,
            features: [
                { icon: <ShieldCheck className="h-4 w-4 text-emerald-300" />, label: "合规监管" },
                { icon: <TrendingUp className="h-4 w-4 text-yellow-300" />, label: "稳健增值" },
                { icon: <Globe className="h-4 w-4 text-cyan-300" />, label: "全球配置" },
                { icon: <Lock className="h-4 w-4 text-pink-300" />, label: "资产安全" },
            ],
            cta: "立即申购",
        },
        {
            id: 1,
            title: "持牌机构托管 · 多重安全保障",
            subtitle: "资金安全无忧",
            gradient: "from-emerald-600 via-teal-600 to-cyan-600",
            icon: <Shield className="h-5 w-5 text-yellow-300" />,
            features: [
                { icon: <Building2 className="h-4 w-4 text-emerald-300" />, label: "持牌托管" },
                { icon: <Lock className="h-4 w-4 text-yellow-300" />, label: "资产隔离" },
                { icon: <ShieldCheck className="h-4 w-4 text-cyan-300" />, label: "定期审计" },
                { icon: <BarChart3 className="h-4 w-4 text-pink-300" />, label: "透明披露" },
            ],
            cta: "立即申购",
        },
        {
            id: 2,
            title: "低门槛起投 · 人人可参与",
            subtitle: "开启您的全球资产配置之旅",
            gradient: "from-amber-500 via-orange-500 to-red-500",
            icon: <Coins className="h-5 w-5 text-yellow-200" />,
            features: [
                { icon: <Zap className="h-4 w-4 text-emerald-300" />, label: "€100 起投" },
                { icon: <TrendingUp className="h-4 w-4 text-yellow-300" />, label: "稳健收益" },
                { icon: <Globe className="h-4 w-4 text-cyan-300" />, label: "全球资产" },
                { icon: <Clock className="h-4 w-4 text-pink-300" />, label: "灵活赎回" },
            ],
            cta: "立即申购",
        },
    ];

    const slides: Slide[] = bannerImage
        ? [{ id: 0, title: "", subtitle: "", gradient: "", image: bannerImage, features: [], cta: "立即申购", icon: null }]
        : defaultSlides;

    useEffect(() => {
        const timer = setInterval(() => {
            setCurrent((prev) => (prev + 1) % slides.length);
        }, 4000);
        return () => clearInterval(timer);
    }, [slides.length]);

    return (
        <div className="relative">
            <div className="relative overflow-hidden">
                {slides.map((slide, index) => (
                    <div
                        key={slide.id}
                        className={`transition-all duration-700 ease-in-out ${
                            index === current
                                ? "opacity-100 translate-x-0"
                                : index < current
                                ? "opacity-0 -translate-x-full absolute inset-0"
                                : "opacity-0 translate-x-full absolute inset-0"
                        }`}
                    >
                        {slide.image ? (
                            <div className="relative">
                                <img
                                    src={slide.image}
                                    alt="Banner"
                                    className="w-full h-48 md:h-56 object-cover rounded-lg"
                                />
                                <div className="absolute inset-0 bg-gradient-to-r from-black/40 to-transparent rounded-lg" />
                                <div className="absolute inset-0 flex items-center px-6 md:px-8">
                                    <Link href={`/investor/subscribe/${assetId}`}>
                                        <Button
                                            size="lg"
                                            className="gap-2 bg-white text-gray-900 hover:bg-white/90 shadow-lg transition-all hover:scale-105 hover:shadow-xl"
                                        >
                                            <Zap className="h-4 w-4" />
                                            立即申购
                                            <ArrowRight className="h-4 w-4" />
                                        </Button>
                                    </Link>
                                </div>
                            </div>
                        ) : (
                            <div className={`relative px-6 py-5 md:px-8 md:py-6 bg-gradient-to-r ${slide.gradient} text-white`}>
                                <div className="absolute inset-0 overflow-hidden">
                                    <div className="absolute -top-10 -left-10 h-40 w-40 rounded-full bg-white/10 blur-3xl animate-pulse" />
                                    <div
                                        className="absolute top-5 right-10 h-32 w-32 rounded-full bg-yellow-300/20 blur-3xl animate-pulse"
                                        style={{ animationDelay: "0.5s" }}
                                    />
                                    <div
                                        className="absolute bottom-0 left-1/3 h-24 w-24 rounded-full bg-pink-300/20 blur-3xl animate-pulse"
                                        style={{ animationDelay: "1s" }}
                                    />
                                </div>
                                <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
                                    <div className="space-y-3">
                                        <div className="flex items-center gap-2">
                                            <div className="animate-bounce">{slide.icon}</div>
                                            <span className="text-sm font-medium text-white/90">{slide.subtitle}</span>
                                        </div>
                                        <h2 className="text-xl font-bold md:text-2xl">{slide.title}</h2>
                                        <div className="grid grid-cols-2 gap-3 pt-1 md:grid-cols-4">
                                            {slide.features.map((feature) => (
                                                <div
                                                    key={feature.label}
                                                    className="flex items-center gap-2 rounded-lg bg-white/15 px-3 py-2 backdrop-blur-sm transition-transform hover:scale-105"
                                                >
                                                    <div className="flex-shrink-0">{feature.icon}</div>
                                                    <span className="text-xs font-medium">{feature.label}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <Link href={`/investor/subscribe/${assetId}`}>
                                            <Button
                                                size="lg"
                                                className="gap-2 bg-white text-gray-900 hover:bg-white/90 shadow-lg transition-all hover:scale-105 hover:shadow-xl"
                                            >
                                                <Zap className="h-4 w-4" />
                                                {slide.cta}
                                                <ArrowRight className="h-4 w-4" />
                                            </Button>
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                ))}
            </div>
            {slides.length > 1 && (
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5">
                    {slides.map((_, index) => (
                        <button
                            key={index}
                            onClick={() => setCurrent(index)}
                            className={`h-1.5 rounded-full transition-all duration-300 ${
                                index === current ? "w-6 bg-white" : "w-1.5 bg-white/40 hover:bg-white/60"
                            }`}
                            aria-label={`切换到第${index + 1}张`}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
