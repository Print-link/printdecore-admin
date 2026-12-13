import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { billingAdmin, type ActivityItem } from '../../services/billingAdminService';
import { BillingFrame, LoadError, Loading, Panel } from './BillingFrame';
import { ACTION_LABEL, ghs } from './format';

const EMAIL: Record<string, string> = {
  trial_7d: 'Trial reminder (7 days)', trial_3d: 'Trial reminder (3 days)', trial_1d: 'Trial reminder (last day)', trial_ended: 'Trial ended',
  payment: 'Receipt', renewal_notice: 'Renewal reminder', payment_failed: 'Payment due', grace_ending: 'Plan ending in 2 days',
  downgraded: 'Moved to Pay as you go', renewal_cancelled: 'Renewal off', plan_ended: 'Plan ended', founding_ending: 'Founding price ending',
};
const METHOD: Record<string, string> = { paystack: 'card', momo: 'mobile money', bank: 'bank transfer', cash: 'cash', other: 'other' };

const describe = (e: ActivityItem): { what: string; tone: string } => {
  const x = e.details as Record<string, string>;
  if (e.type === 'payment')
    return { what: `Paid ${ghs(Number(x.amount))} for ${x.plan} by ${METHOD[x.method] ?? x.method}`, tone: 'text-emerald-700' };
  if (e.type === 'email') {
    const k = String(x.kind).split(':')[0];
    return { what: `Email: ${EMAIL[k] ?? k}`, tone: k === 'payment_failed' || k === 'downgraded' || k === 'grace_ending' ? 'text-red-700' : 'text-ios-label' };
  }
  return { what: `${ACTION_LABEL[x.action] ?? x.action}${x.actor ? ` (${x.actor})` : ''}`, tone: 'text-ios-label' };
};

export const BillingActivity = () => {
  const q = useQuery({ queryKey: ['billing-admin', 'activity'], queryFn: () => billingAdmin.activity(150), refetchInterval: 60_000 });

  const byDay = new Map<string, ActivityItem[]>();
  for (const e of q.data ?? []) {
    const key = new Date(e.at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    byDay.set(key, [...(byDay.get(key) ?? []), e]);
  }

  return (
    <BillingFrame title="Billing" subtitle="Payments, billing emails and admin changes, newest first">
      {q.isLoading ? (
        <Loading />
      ) : q.isError ? (
        <LoadError onRetry={() => q.refetch()} />
      ) : byDay.size === 0 ? (
        <Panel><p className="px-5 py-8 text-center text-sm text-ios-secondary-label">Nothing has happened yet.</p></Panel>
      ) : (
        <div className="space-y-5">
          {[...byDay.entries()].map(([dayLabel, items]) => (
            <Panel key={dayLabel} title={dayLabel}>
              <ul>
                {items.map((e, i) => {
                  const { what, tone } = describe(e);
                  return (
                    <li key={i} className="flex items-baseline gap-4 border-b border-ios-gray5 px-5 py-2.5 text-sm last:border-0">
                      <span className="w-12 shrink-0 text-xs tabular-nums text-ios-secondary-label">
                        {new Date(e.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <span className="min-w-0 flex-1">
                        {e.managerId && e.shop ? (
                          <Link to={`/billing/shops/${e.managerId}`} className="font-medium text-ios-label hover:underline">{e.shop}</Link>
                        ) : (
                          <span className="font-medium text-ios-label">{e.details.action === 'billing.update_plan' ? 'Plans' : 'Settings'}</span>
                        )}
                        <span className={`ml-2 ${tone}`}>{what}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ))}
        </div>
      )}
    </BillingFrame>
  );
};
