import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { billingAdmin, type Overview, type ShopBilling } from '../../services/billingAdminService';
import { BillingFrame, LoadError, Loading, Panel } from './BillingFrame';
import { cedis, day, ghs, relative, shopTitle } from './format';

const pct = (n: number | null) => (n == null ? '—' : `${Math.round(n * 100)}%`);

const change = (now: number, before: number) => {
  if (!before) return now ? 'new this month' : 'no change';
  const p = Math.round(((now - before) / before) * 100);
  return `${p > 0 ? '+' : ''}${p}% on the 30 days before`;
};

export const BillingOverview = () => {
  const q = useQuery({ queryKey: ['billing-admin', 'overview'], queryFn: billingAdmin.overview, refetchInterval: 60_000 });

  return (
    <BillingFrame title="Billing" subtitle="Subscriptions, revenue and the shops that need attention">
      {q.isLoading ? (
        <Loading />
      ) : q.isError || !q.data ? (
        <LoadError onRetry={() => q.refetch()} />
      ) : (
        <OverviewBody o={q.data} />
      )}
    </BillingFrame>
  );
};

function OverviewBody({ o }: { o: Overview }) {
  const c = o.counts as Record<string, number>;
  const months = o.revenueByMonth.map((m) => ({
    label: new Date(`${m.month}-01`).toLocaleDateString('en-GB', { month: 'short' }),
    cedis: m.revenue / 100,
    payments: m.payments,
  }));

  const figures = [
    { label: 'Monthly recurring revenue', value: ghs(o.mrr), sub: `${ghs(o.arr, { compact: true })} a year at this rate` },
    { label: 'Collected, last 30 days', value: ghs(o.revenue.last30d), sub: change(o.revenue.last30d, o.revenue.prev30d) },
    { label: 'Paying shops', value: String(c.paying + c.cancelling + c.past_due), sub: `of ${c.shops} shops` },
    {
      label: 'Payment overdue',
      value: String(c.past_due),
      sub: c.past_due ? `${ghs(o.mrrAtRisk)} a month at risk` : 'Nothing overdue',
      tone: c.past_due ? 'text-red-700' : undefined,
    },
  ];

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 overflow-hidden rounded-ios bg-white shadow-ios lg:grid-cols-4">
        {figures.map((f, i) => (
          <div key={f.label} className={`px-5 py-4 ${i > 0 ? 'lg:border-l' : ''} ${i % 2 ? 'border-l' : ''} ${i > 1 ? 'border-t lg:border-t-0' : ''} border-ios-gray5`}>
            <p className="text-xs text-ios-secondary-label">{f.label}</p>
            <p className={`mt-1 text-2xl font-semibold tabular-nums tracking-tight ${f.tone ?? 'text-ios-label'}`}>{f.value}</p>
            <p className="mt-0.5 text-xs text-ios-secondary-label">{f.sub}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Panel title="Collected by month" aside={`${ghs(o.revenue.allTime)} all time`} className="lg:col-span-2">
          <div className="px-2 pb-3 pt-4">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={months} margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#F3F4F6" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} style={{ fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} width={56} style={{ fontSize: 12 }} tickFormatter={(v) => `₵${v >= 1000 ? `${v / 1000}k` : v}`} />
                <Tooltip
                  cursor={{ fill: '#F9FAFB' }}
                  formatter={(v: number, _n, p) => [`${cedis(v)} from ${p.payload.payments} payment${p.payload.payments === 1 ? '' : 's'}`, 'Collected']}
                />
                <Bar dataKey="cedis" fill="#F59E0B" radius={[3, 3, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Shops by plan">
          <table className="w-full text-sm">
            <tbody>
              {o.planMix.map((p) => (
                <tr key={p.slug} className="border-b border-ios-gray5 last:border-0">
                  <td className="px-5 py-2.5">
                    <Link to={`/billing/shops?plan=${p.slug === 'none' ? '' : p.slug}${p.slug === 'none' ? '&segment=no_plan' : ''}`} className="max-md:block max-md:py-2.5 max-md:-my-2.5 text-ios-label hover:underline">
                      {p.plan}
                    </Link>
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums text-ios-label">{p.shops}</td>
                  <td className="px-5 py-2.5 text-right tabular-nums text-ios-secondary-label">{p.mrr ? `${ghs(p.mrr)}/mo` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="grid grid-cols-3 gap-2 border-t border-ios-gray5 px-5 py-3 text-xs">
            <div>
              <dt className="text-ios-secondary-label">Trials started</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-ios-label">{o.trials.started30d} <span className="font-normal text-ios-gray">30 days</span></dd>
            </div>
            <div>
              <dt className="text-ios-secondary-label">Trial to paid</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-ios-label">{pct(o.trials.conversionRate)} <span className="font-normal text-ios-gray">90 days</span></dd>
            </div>
            <div>
              <dt className="text-ios-secondary-label">Plans ended</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-ios-label">{o.churn30d.ended_30d} <span className="font-normal text-ios-gray">30 days</span></dd>
            </div>
          </dl>
        </Panel>
      </div>

      <h2 className="pt-1 text-sm font-semibold text-ios-label">Needs attention</h2>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <AttentionList
          title="Payment overdue"
          count={c.past_due}
          segment="past_due"
          shops={o.attention.pastDue}
          empty="No overdue payments."
          right={(s) => <span className="text-red-700">due {day(s.currentPeriodEnd)}</span>}
          explain={`Shops keep their plan for ${o.graceDays} days after a missed payment, then move to Pay as you go.`}
        />
        <AttentionList
          title="Trials ending this week"
          count={c.trial_ending}
          segment="trial_ending"
          shops={o.attention.trialEnding}
          empty="No trials end in the next 7 days."
          right={(s) => <span>{relative(s.trialEndsAt)}</span>}
        />
        <AttentionList
          title="Renewing this week"
          count={c.due_soon}
          segment="due_soon"
          shops={o.attention.dueSoon}
          empty="No renewals in the next 7 days."
          right={(s) => (
            <span className="tabular-nums">
              {s.mrr ? ghs(s.billingCycle === 'yearly' ? s.mrr * 12 : s.mrr) : ''} {relative(s.currentPeriodEnd)}
            </span>
          )}
        />
        <AttentionList
          title="Using without paying"
          count={c.unbilled}
          segment="unbilled"
          shops={o.attention.unbilled}
          empty="Every active shop is paying."
          right={(s) => (
            <span className="tabular-nums">
              {s.orders30d} {s.orders30d === 1 ? 'order' : 'orders'}, {s.messages30d} messages
            </span>
          )}
          explain="Orders or WhatsApp messages in the last 30 days, but no payment and no service fee."
        />
      </div>
    </div>
  );
}

function AttentionList({
  title, count, segment, shops, empty, right, explain,
}: {
  title: string;
  count: number;
  segment: string;
  shops: ShopBilling[];
  empty: string;
  right: (s: ShopBilling) => React.ReactNode;
  explain?: string;
}) {
  return (
    <Panel
      title={
        <>
          {title} <span className="ml-1 font-normal tabular-nums text-ios-secondary-label">{count}</span>
        </>
      }
      aside={
        count > 0 && (
          <Link to={`/billing/shops?segment=${segment}`} className="tap font-medium text-ios-label hover:underline">
            See all
          </Link>
        )
      }
    >
      {shops.length === 0 ? (
        <p className="px-5 py-6 text-sm text-ios-secondary-label">{empty}</p>
      ) : (
        <ul>
          {shops.map((s) => (
            <li key={s.id} className="border-b border-ios-gray5 last:border-0">
              <Link to={`/billing/shops/${s.id}`} className="flex items-center justify-between gap-4 px-5 py-2.5 text-sm hover:bg-ios-gray6">
                <span className="min-w-0">
                  <span className="block truncate text-ios-label">{shopTitle(s)}</span>
                  <span className="block truncate text-xs text-ios-secondary-label">{s.planName ?? 'No plan'}</span>
                </span>
                <span className="shrink-0 text-xs text-ios-secondary-label">{right(s)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {explain && <p className="border-t border-ios-gray5 px-5 py-2.5 text-xs text-ios-secondary-label">{explain}</p>}
    </Panel>
  );
}
