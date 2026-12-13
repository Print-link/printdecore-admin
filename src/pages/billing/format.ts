import type { Segment, ShopBilling } from '../../services/billingAdminService';

/** GH₵1,234.50 from pesewas */
export const ghs = (pesewas: number, opts: { compact?: boolean } = {}) => {
  const v = (pesewas || 0) / 100;
  if (opts.compact && Math.abs(v) >= 10_000) return `GH₵${(v / 1000).toLocaleString('en-GH', { maximumFractionDigits: 1 })}k`;
  return `GH₵${v.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

/** Cedis already (orders are stored in cedis) */
export const cedis = (v: number) => `GH₵${(v || 0).toLocaleString('en-GH', { maximumFractionDigits: 0 })}`;

export const day = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export const dayTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** "in 3 days", "2 days ago", "today" */
export const relative = (iso: string | null | undefined) => {
  if (!iso) return '';
  const days = Math.round((new Date(iso).getTime() - Date.now()) / 86_400_000);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
};

export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (n: number, from = new Date()) => isoDay(new Date(from.getTime() + n * 86_400_000));

export const SEGMENT_LABEL: Record<Segment, string> = {
  all: 'All shops',
  paying: 'Paying',
  due_soon: 'Renews within 7 days',
  past_due: 'Payment overdue',
  trialing: 'Free trial',
  trial_ending: 'Trial ends within 7 days',
  cancelling: 'Renewal off',
  payg: 'Pay as you go',
  complimentary: 'Free period',
  no_plan: 'No plan chosen',
  lapsed: 'Trial ended',
  unbilled: 'Using without paying',
};

export type Tone = 'good' | 'warn' | 'bad' | 'quiet';

export const segmentTone = (s: ShopBilling['segment']): Tone =>
  s === 'paying' ? 'good' : s === 'past_due' ? 'bad' : s === 'cancelling' || s === 'trialing' ? 'warn' : 'quiet';

export const toneText: Record<Tone, string> = {
  good: 'text-emerald-700',
  warn: 'text-amber-700',
  bad: 'text-red-700',
  quiet: 'text-ios-secondary-label',
};

/** The one line that says where a shop's billing stands */
export const standing = (s: ShopBilling): string => {
  switch (s.segment) {
    case 'paying':
      return s.currentPeriodEnd ? `Renews ${day(s.currentPeriodEnd)}` : 'Paying';
    case 'past_due':
      return `Overdue since ${day(s.currentPeriodEnd ?? s.pastDueSince)}`;
    case 'trialing':
      return `Trial ends ${day(s.trialEndsAt)}`;
    case 'cancelling':
      return `Ends ${day(s.currentPeriodEnd)}`;
    case 'complimentary':
      return s.currentPeriodEnd ? `Free until ${day(s.currentPeriodEnd)}` : 'Free, no end date';
    case 'payg':
      return 'Pay as you go';
    case 'lapsed':
      return 'Trial ended, on Pay as you go';
    case 'no_plan':
      return 'Hasn’t chosen a plan';
  }
};

export const shopTitle = (s: Pick<ShopBilling, 'shopName' | 'name' | 'email'>) => s.shopName || s.name || s.email;

const OVERRIDE_LABEL: Record<string, string> = {
  maxBranches: 'Branches', maxClerksPerBranch: 'Staff per branch', maxOrdersPerMonth: 'Orders a month', maxServices: 'Services',
  maxWhatsappNumbers: 'WhatsApp numbers', maxCustomRoles: 'Custom roles', maxBroadcastsPerMonth: 'Broadcasts a month',
  hasWhatsapp: 'WhatsApp inbox', hasCrm: 'Customer list', hasPaystackSubaccount: 'Paystack payouts', hasAnalyticsExport: 'Report exports',
  hasPrioritySupport: 'Priority support',
};
export const overrideLabel = (k: string) => OVERRIDE_LABEL[k] ?? k;
export const ACTION_LABEL: Record<string, string> = {
  'billing.set_plan': 'Changed the plan',
  'billing.extend': 'Changed an end date',
  'billing.record_payment': 'Recorded a payment',
  'billing.cancel': 'Turned off renewal',
  'billing.resume': 'Turned renewal back on',
  'billing.end_now': 'Ended the plan',
  'billing.overrides': 'Changed overrides',
  'billing.update_plan': 'Edited a plan',
  'billing.update_settings': 'Changed billing settings',
};

