import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { billingAdmin, type Segment, type ShopBilling } from '../../services/billingAdminService';
import { iosInputCls } from '../../components/ui/FormField';

/** The form input style, sized to its content */
const selectCls = `${iosInputCls.replace('w-full', 'w-auto')} bg-white shadow-ios max-sm:flex-1`;
import { Pagination } from '../../components/Pagination';
import { BillingFrame, LoadError } from './BillingFrame';
import { SEGMENT_LABEL, day, ghs, segmentTone, shopTitle, standing, toneText } from './format';

const SEGMENTS: Segment[] = ['all', 'paying', 'due_soon', 'past_due', 'trialing', 'trial_ending', 'cancelling', 'payg', 'complimentary', 'lapsed', 'no_plan', 'unbilled'];
const PLANS = [
  { value: '', label: 'Any plan' },
  { value: 'starter', label: 'Pay as you go' },
  { value: 'growth', label: 'Basic' },
  { value: 'pro', label: 'Pro' },
  { value: 'enterprise', label: 'Enterprise' },
];
const SORTS = [
  { value: 'joined', label: 'Newest first' },
  { value: 'renewal', label: 'Next date first' },
  { value: 'mrr', label: 'Monthly value' },
  { value: 'orders', label: 'Most orders' },
  { value: 'paid', label: 'Most paid' },
  { value: 'name', label: 'Name' },
];

const PAGE_SIZE = 25;

export const BillingShops = () => {
  const [params, setParams] = useSearchParams();
  const segment = (params.get('segment') as Segment) || 'all';
  const plan = params.get('plan') || '';
  const sort = params.get('sort') || 'joined';
  const page = Number(params.get('page')) || 1;
  const [search, setSearch] = useState(params.get('q') || '');

  const set = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!('page' in changes)) next.delete('page');
    setParams(next, { replace: true });
  };

  // Search as you type, a moment after the last key
  useEffect(() => {
    const t = setTimeout(() => {
      if ((params.get('q') || '') !== search) set({ q: search });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const filters = { segment, plan: plan || undefined, q: params.get('q') || undefined, sort, page, pageSize: PAGE_SIZE };
  const q = useQuery({
    queryKey: ['billing-admin', 'shops', filters],
    queryFn: () => billingAdmin.shops(filters),
    placeholderData: keepPreviousData,
  });

  const [exporting, setExporting] = useState(false);
  const exportCsv = async () => {
    setExporting(true);
    try {
      const all: ShopBilling[] = [];
      for (let p = 1; ; p++) {
        const r = await billingAdmin.shops({ ...filters, page: p, pageSize: 500 });
        all.push(...r.shops);
        if (p >= r.pages) break;
      }
      downloadCsv(all, segment);
    } catch {
      toast.error("The export couldn't be made. Try again.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <BillingFrame
      title="Billing"
      subtitle="Every shop's plan and where its billing stands"
      actions={
        <button
          onClick={exportCsv}
          disabled={exporting || !q.data?.total}
          className="rounded-full bg-white px-4 py-2 text-sm font-medium text-ios-label shadow-ios hover:bg-ios-gray6 disabled:opacity-40"
        >
          {exporting ? 'Exporting…' : 'Export CSV'}
        </button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search shop, owner, email or phone"
          aria-label="Search shops"
          className={`${iosInputCls.replace('w-full', 'w-72')} bg-white shadow-ios max-sm:w-full`}
        />
        <select aria-label="Group" value={segment} onChange={(e) => set({ segment: e.target.value === 'all' ? '' : e.target.value })} className={selectCls}>
          {SEGMENTS.map((s) => (
            <option key={s} value={s}>{SEGMENT_LABEL[s]}</option>
          ))}
        </select>
        <select aria-label="Plan" value={plan} onChange={(e) => set({ plan: e.target.value })} className={selectCls}>
          {PLANS.map((p) => (
            <option key={p.value} value={p.value}>{p.label}</option>
          ))}
        </select>
        <select aria-label="Sort" value={sort} onChange={(e) => set({ sort: e.target.value === 'joined' ? '' : e.target.value })} className={selectCls}>
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
        {q.data && (
          <span className="ml-auto text-xs tabular-nums text-ios-secondary-label">
            {q.data.total} {q.data.total === 1 ? 'shop' : 'shops'}
          </span>
        )}
      </div>

      {q.isError ? (
        <LoadError onRetry={() => q.refetch()} />
      ) : (
        <div className={`overflow-x-auto rounded-ios bg-white shadow-ios transition-opacity ${q.isFetching && q.data ? 'opacity-70' : ''}`}>
          <table className="table-cards w-full xl:min-w-[860px] text-sm">
            <thead>
              <tr className="whitespace-nowrap border-b border-ios-gray5 text-left text-xs text-ios-secondary-label">
                <th className="px-5 py-2.5 font-medium">Shop</th>
                <th className="px-3 py-2.5 font-medium">Plan</th>
                <th className="px-3 py-2.5 font-medium">Billing</th>
                <th className="px-3 py-2.5 text-right font-medium">Monthly value</th>
                <th className="px-3 py-2.5 text-right font-medium">Orders, 30 days</th>
                <th className="md:max-xl:hidden px-3 py-2.5 text-right font-medium">Paid to date</th>
                <th className="md:max-xl:hidden px-5 py-2.5 text-right font-medium">Joined</th>
              </tr>
            </thead>
            <tbody>
              {q.isLoading
                ? Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i} className="border-b border-ios-gray5">
                      <td colSpan={7} className="px-5 py-3">
                        <div className="h-4 w-full animate-pulse rounded bg-ios-gray6" />
                      </td>
                    </tr>
                  ))
                : q.data?.shops.map((s) => (
                    <tr key={s.id} className="border-b border-ios-gray5 last:border-0 hover:bg-ios-gray6">
                      <td className="px-5 py-2.5">
                        <Link to={`/billing/shops/${s.id}`} className="block min-w-0">
                          <span className="block truncate font-medium text-ios-label">{shopTitle(s)}</span>
                          <span className="block truncate text-xs text-ios-secondary-label">{s.email}</span>
                        </Link>
                      </td>
                      <td data-label="Plan" className="px-3 py-2.5 text-ios-label">
                        {s.planName ?? <span className="text-ios-secondary-label">None</span>}
                        {s.isFounding && <span className="ml-1.5 text-xs text-ios-secondary-label">founding</span>}
                      </td>
                      <td data-label="Billing" className={`px-3 py-2.5 ${toneText[segmentTone(s.segment)]}`}>{standing(s)}</td>
                      <td data-label="Monthly value" className="px-3 py-2.5 text-right tabular-nums text-ios-label">{s.mrr ? ghs(s.mrr) : '—'}</td>
                      <td data-label="Orders, 30 days" className="px-3 py-2.5 text-right tabular-nums text-ios-label">
                        {s.orders30d || '—'}
                      </td>
                      <td data-label="Paid to date" className="md:max-xl:hidden px-3 py-2.5 text-right tabular-nums text-ios-label">{s.totalPaid ? ghs(s.totalPaid) : '—'}</td>
                      <td data-label="Joined" className="md:max-xl:hidden whitespace-nowrap px-5 py-2.5 text-right text-ios-secondary-label">{day(s.joinedAt)}</td>
                    </tr>
                  ))}
              {q.data && q.data.shops.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-ios-secondary-label">
                    No shops match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {q.data && q.data.pages > 1 && (
        <Pagination
          currentPage={q.data.page}
          totalPages={q.data.pages}
          totalItems={q.data.total}
          itemsPerPage={q.data.pageSize}
          onPageChange={(p) => set({ page: String(p) })}
        />
      )}
    </BillingFrame>
  );
};

function downloadCsv(shops: ShopBilling[], segment: Segment) {
  const cols: [string, (s: ShopBilling) => string | number][] = [
    ['Shop', (s) => s.shopName ?? ''],
    ['Owner', (s) => s.name],
    ['Email', (s) => s.email],
    ['Phone', (s) => s.phone ?? ''],
    ['Plan', (s) => s.planName ?? 'None'],
    ['Billing', (s) => standing(s)],
    ['Cycle', (s) => s.billingCycle ?? ''],
    ['Founding', (s) => (s.isFounding ? 'yes' : '')],
    ['Card subscription', (s) => (s.onPaystack ? 'yes' : '')],
    ['Trial ends', (s) => s.trialEndsAt?.slice(0, 10) ?? ''],
    ['Paid until', (s) => s.currentPeriodEnd?.slice(0, 10) ?? ''],
    ['Monthly value (GHS)', (s) => (s.mrr / 100).toFixed(2)],
    ['Paid to date (GHS)', (s) => (s.totalPaid / 100).toFixed(2)],
    ['Last payment', (s) => s.lastPaidAt?.slice(0, 10) ?? ''],
    ['Orders, 30 days', (s) => s.orders30d],
    ['WhatsApp messages, 30 days', (s) => s.messages30d],
    ['Joined', (s) => s.joinedAt.slice(0, 10)],
  ];
  const cell = (v: string | number) => {
    const t = String(v);
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const csv = [cols.map(([h]) => h).join(','), ...shops.map((s) => cols.map(([, f]) => cell(f(s))).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `printdecore-billing-${segment}-${new Date().toISOString().slice(0, 10)}.csv` });
  a.click();
  URL.revokeObjectURL(url);
}
