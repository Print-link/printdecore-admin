import api from '../config/api';

/** Money is in pesewas (GHS × 100), as the backend stores it */
export type Segment =
  | 'all' | 'paying' | 'due_soon' | 'past_due' | 'trialing' | 'trial_ending'
  | 'cancelling' | 'payg' | 'complimentary' | 'no_plan' | 'lapsed' | 'unbilled';

export interface ShopBilling {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  shopName: string | null;
  branches: number;
  joinedAt: string;
  subscriptionId: string | null;
  planSlug: string | null;
  planName: string | null;
  status: string | null;
  segment: Exclude<Segment, 'all' | 'due_soon' | 'trial_ending' | 'unbilled'>;
  billingCycle: 'monthly' | 'yearly' | null;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  pastDueSince: string | null;
  isFounding: boolean;
  source: 'self' | 'admin' | null;
  onPaystack: boolean;
  mrr: number;
  totalPaid: number;
  lastPaidAt: string | null;
  orders30d: number;
  gmv30d: number;
  commission30d: number;
  messages30d: number;
}

export interface ShopList {
  shops: ShopBilling[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
}

export interface Overview {
  counts: Record<string, number | string>;
  mrr: number;
  arr: number;
  mrrAtRisk: number;
  revenue: { last30d: number; prev30d: number; payments30d: number; allTime: number };
  revenueByMonth: { month: string; revenue: number; payments: number }[];
  trials: { started30d: number; ended90d: number; converted90d: number; conversionRate: number | null };
  churn30d: { ended_30d: number; unpaid_30d: number };
  planMix: { plan: string; slug: string; shops: number; mrr: number }[];
  graceDays: number;
  attention: { pastDue: ShopBilling[]; trialEnding: ShopBilling[]; dueSoon: ShopBilling[]; unbilled: ShopBilling[] };
}

export interface Limit { used: number; max: number }

export interface ShopDetail {
  shop: ShopBilling;
  graceEndsAt: string | null;
  founding: { isFoundingAgent: boolean; foundingPricesUntil: string | null; foundingPricesActive: boolean; freeMonths: number };
  plan: { slug: string; name: string };
  limits: Record<'branches' | 'staffPerBranch' | 'services' | 'ordersThisMonth' | 'broadcastsThisMonth' | 'whatsappNumbers', Limit>;
  features: Record<'whatsapp' | 'crm' | 'payouts' | 'reportsExport' | 'prioritySupport', { included: boolean; used: boolean | null }>;
  usage: Record<string, number | boolean>;
  overrides: { values: Record<string, number | boolean>; note: string | null; updatedAt: string | null; limitKeys: string[]; featureKeys: string[] };
  subscriptions: {
    id: string; status: string; planName: string; planSlug: string; billingCycle: string | null;
    trialStartsAt: string | null; trialEndsAt: string | null; currentPeriodStart: string | null; currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean; pastDueSince: string | null; isFounding: boolean; amount: number | null; source: string;
    adminNote: string | null; paystackSubscriptionCode: string | null; cancelledAt: string | null; createdAt: string;
  }[];
  payments: { reference: string; amount: number; currency: string; paidAt: string; periodEnd: string | null; method: string; note: string | null; recordedBy: string | null; planName: string }[];
  emails: { kind: string; sentAt: string; planName: string }[];
  log: { action: string; details: Record<string, unknown>; createdAt: string; actor: string | null }[];
}

export interface FeatureUsage {
  totalShops: number;
  byPlan: { plan: string; shops: number }[];
  features: { key: string; label: string; access: number; shops: number; events: number; usedShare: number | null }[];
}

export interface ActivityItem {
  type: 'payment' | 'email' | 'admin';
  at: string;
  managerId: string | null;
  shop: string | null;
  details: Record<string, unknown>;
}

export interface BillingSettings {
  trialDurationDays: number;
  graceDays: number;
  foundingDeadline: string;
  foundingFreeMonths: number;
}

export interface AdminPlan {
  id: string; slug: string; name: string; tagline: string | null;
  priceMonthly: number; priceYearly: number; commissionRate: number;
  foundingPriceMonthly: number | null; foundingPriceYearly: number | null; foundingCommissionRate: number | null;
  includedOrders: number | null; isSelfServe: boolean; sortOrder: number;
  maxBranches: number; maxClerksPerBranch: number; maxOrdersPerMonth: number; maxServices: number;
  maxWhatsappNumbers: number; maxCustomRoles: number; maxBroadcastsPerMonth: number;
  hasWhatsapp: boolean; hasCrm: boolean; hasPaystackSubaccount: boolean; hasAnalyticsExport: boolean;
  hasWhiteLabel: boolean; hasApiAccess: boolean; hasPrioritySupport: boolean;
  paystackMonthlyPlanCode: string | null; paystackYearlyPlanCode: string | null;
}

const data = <T,>(p: Promise<{ data: { data: T } }>) => p.then((r) => r.data.data);

export const billingAdmin = {
  overview: () => data<Overview>(api.get('/billing-admin/overview')),
  shops: (params: { segment?: Segment; plan?: string; q?: string; sort?: string; page?: number; pageSize?: number }) =>
    data<ShopList>(api.get('/billing-admin/shops', { params })),
  shop: (id: string) => data<ShopDetail>(api.get(`/billing-admin/shops/${id}`)),
  usage: () => data<FeatureUsage>(api.get('/billing-admin/usage')),
  activity: (limit = 80) => data<ActivityItem[]>(api.get('/billing-admin/activity', { params: { limit } })),
  settings: () => data<BillingSettings>(api.get('/billing-admin/settings')),
  plans: () => api.get<{ data: AdminPlan[] }>('/subscriptions/plans').then((r) => r.data.data),

  setPlan: (id: string, body: { planSlug: string; mode: 'trial' | 'complimentary' | 'payg'; until?: string | null; note?: string; emailShop?: boolean }) =>
    data(api.post(`/billing-admin/shops/${id}/plan`, body)),
  extend: (id: string, body: { until: string; note?: string }) => data(api.post(`/billing-admin/shops/${id}/extend`, body)),
  recordPayment: (id: string, body: { planSlug: string; billingCycle: 'monthly' | 'yearly'; amount: number; method: string; reference: string; paidAt?: string; periodEnd?: string | null; note?: string }) =>
    data(api.post(`/billing-admin/shops/${id}/payments`, body)),
  cancel: (id: string, note?: string) => data<{ message: string }>(api.post(`/billing-admin/shops/${id}/cancel`, { note })),
  resume: (id: string) => data<{ message: string }>(api.post(`/billing-admin/shops/${id}/resume`)),
  endNow: (id: string, note?: string) => data(api.post(`/billing-admin/shops/${id}/end`, { note })),
  setOverrides: (id: string, body: { overrides: Record<string, number | boolean>; note?: string }) =>
    data(api.put(`/billing-admin/shops/${id}/overrides`, body)),
  updatePlan: (id: string, body: Partial<AdminPlan>) =>
    data<{ plan: AdminPlan; paystackPlansReset: boolean }>(api.put(`/billing-admin/plans/${id}`, body)),
  updateSettings: (body: Partial<BillingSettings>) => data<BillingSettings>(api.put('/billing-admin/settings', body)),
};

/** The server's message for a failed request */
export const errorText = (e: unknown, fallback: string) =>
  ((e as { response?: { data?: { message?: string } } })?.response?.data?.message) || fallback;
