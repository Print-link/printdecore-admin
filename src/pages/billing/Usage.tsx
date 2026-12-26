import { useQuery } from '@tanstack/react-query';
import { billingAdmin } from '../../services/billingAdminService';
import { BillingFrame, LoadError, Loading, Panel } from './BillingFrame';

export const BillingUsage = () => {
  const q = useQuery({ queryKey: ['billing-admin', 'usage'], queryFn: billingAdmin.usage, staleTime: 5 * 60_000 });
  const rows = [...(q.data?.features ?? [])].sort((a, b) => (b.usedShare ?? 0) - (a.usedShare ?? 0));

  return (
    <BillingFrame title="Billing" subtitle="Which features shops have on their plan, and which they actually use">
      {q.isLoading ? (
        <Loading />
      ) : q.isError || !q.data ? (
        <LoadError onRetry={() => q.refetch()} />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <Panel title="Features" aside="Use in the last 30 days" className="lg:col-span-2">
            <div className="overflow-x-auto">
              <table className="table-cards w-full xl:min-w-[560px] text-sm">
                <thead>
                  <tr className="border-b border-ios-gray5 text-left text-xs text-ios-secondary-label">
                    <th className="px-5 py-2 font-medium">Feature</th>
                    <th className="px-3 py-2 text-right font-medium">On their plan</th>
                    <th className="px-3 py-2 text-right font-medium">Using it</th>
                    <th className="w-1/4 px-3 py-2 font-medium">
                      <span className="sr-only">Share using it</span>
                    </th>
                    <th className="px-5 py-2 text-right font-medium">Activity</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((f) => (
                    <tr key={f.key} className="border-b border-ios-gray5 last:border-0">
                      <td className="px-5 py-2.5 text-ios-label">{f.label}</td>
                      <td data-label="On their plan" className="px-3 py-2.5 text-right tabular-nums text-ios-label">{f.access}</td>
                      <td data-label="Using it" className="px-3 py-2.5 text-right tabular-nums text-ios-label">{f.shops}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ios-gray5" aria-hidden>
                            <div className="h-full bg-amber-500" style={{ width: `${Math.min(100, (f.usedShare ?? 0) * 100)}%` }} />
                          </div>
                          <span className="w-9 text-right text-xs tabular-nums text-ios-secondary-label">
                            {f.usedShare == null ? '—' : `${Math.round(f.usedShare * 100)}%`}
                          </span>
                        </div>
                      </td>
                      <td data-label="Activity" className="px-5 py-2.5 text-right tabular-nums text-ios-secondary-label">{f.events.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-ios-gray5 px-5 py-2.5 text-xs leading-relaxed text-ios-secondary-label">
              "On their plan" counts shops whose plan (with any overrides) includes the feature. "Using it" counts shops with at least one use
              in the last 30 days; labels, quick replies, branches and staff count what's set up. Activity is the number of uses.
            </p>
          </Panel>

          <Panel title="Shops by plan" aside={`${q.data.totalShops} shops`}>
            <ul>
              {q.data.byPlan
                .sort((a, b) => b.shops - a.shops)
                .map((p) => (
                  <li key={p.plan} className="flex justify-between border-b border-ios-gray5 px-5 py-2.5 text-sm last:border-0">
                    <span className="text-ios-label">{p.plan}</span>
                    <span className="tabular-nums text-ios-label">
                      {p.shops} <span className="text-ios-secondary-label">({Math.round((p.shops / Math.max(1, q.data.totalShops)) * 100)}%)</span>
                    </span>
                  </li>
                ))}
            </ul>
          </Panel>
        </div>
      )}
    </BillingFrame>
  );
};
