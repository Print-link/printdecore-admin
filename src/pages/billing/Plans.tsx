import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { billingAdmin, errorText, type AdminPlan } from '../../services/billingAdminService';
import { Can } from '../../components/Can';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/ui/Button';
import { FormField, iosInputCls } from '../../components/ui/FormField';
import { Switch } from '../../components/ui/Switch';
import { BillingFrame, LoadError, Loading, Panel } from './BillingFrame';
import { ghs } from './format';

const LIMITS: [keyof AdminPlan, string][] = [
  ['maxBranches', 'Branches'],
  ['maxClerksPerBranch', 'Staff per branch'],
  ['maxServices', 'Services'],
  ['includedOrders', 'Orders a month it’s sized for'],
  ['maxWhatsappNumbers', 'WhatsApp numbers'],
  ['maxBroadcastsPerMonth', 'Broadcasts a month'],
];
const FEATURES: [keyof AdminPlan, string][] = [
  ['hasWhatsapp', 'WhatsApp inbox and quotes'],
  ['hasCrm', 'Customer list'],
  ['hasPaystackSubaccount', 'Payouts through Paystack'],
  ['hasAnalyticsExport', 'Report exports'],
  ['hasPrioritySupport', 'Priority support'],
];

const limitText = (v: number | null) => (v == null ? '—' : v === -1 ? 'Unlimited' : v === 0 ? 'None' : v.toLocaleString());

export const BillingPlans = () => {
  const q = useQuery({ queryKey: ['billing-admin', 'plans'], queryFn: billingAdmin.plans });
  const [editing, setEditing] = useState<AdminPlan | null>(null);
  const plans = [...(q.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <BillingFrame title="Billing" subtitle="What each plan costs and includes">
      {q.isLoading ? (
        <Loading />
      ) : q.isError ? (
        <LoadError onRetry={() => q.refetch()} />
      ) : (
        <div className="space-y-5">
          <Panel>
            <div className="overflow-x-auto">
              <table className="table-cards w-full xl:min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-ios-gray5 text-left text-xs text-ios-secondary-label">
                    <th className="px-5 py-2.5 font-medium">Plan</th>
                    <th className="px-3 py-2.5 text-right font-medium">Monthly</th>
                    <th className="px-3 py-2.5 text-right font-medium">Yearly</th>
                    <th className="px-3 py-2.5 text-right font-medium">Founding, monthly</th>
                    <th className="px-3 py-2.5 text-right font-medium">Fee per order</th>
                    <th className="px-3 py-2.5 font-medium">Sign-up</th>
                    <th className="px-5 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {plans.map((p) => (
                    <tr key={p.id} className="border-b border-ios-gray5 last:border-0">
                      <td className="px-5 py-3">
                        <span className="block font-medium text-ios-label">{p.name}</span>
                        <span className="block text-xs text-ios-secondary-label">{p.tagline}</span>
                      </td>
                      <td data-label="Monthly" className="px-3 py-3 text-right tabular-nums text-ios-label">{ghs(p.priceMonthly)}</td>
                      <td data-label="Yearly" className="px-3 py-3 text-right tabular-nums text-ios-label">{ghs(p.priceYearly)}</td>
                      <td data-label="Founding, monthly" className="px-3 py-3 text-right tabular-nums text-ios-label">
                        {p.foundingPriceMonthly != null ? ghs(p.foundingPriceMonthly) : p.foundingCommissionRate != null ? `${p.foundingCommissionRate}%` : '—'}
                      </td>
                      <td data-label="Fee per order" className="px-3 py-3 text-right tabular-nums text-ios-label">{p.commissionRate}%</td>
                      <td data-label="Sign-up" className="px-3 py-3 text-ios-secondary-label">{p.isSelfServe ? 'Shops choose it' : 'Agreed per shop'}</td>
                      <td className="card-action px-5 py-3 text-right">
                        <Can permission="finance.manage">
                          <button onClick={() => setEditing(p)} className="tap text-sm font-medium text-ios-label hover:underline max-md:min-h-11 max-md:px-3">Edit</button>
                        </Can>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title="Limits and features">
            <div className="overflow-x-auto">
              <table className="table-cards w-full xl:min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-ios-gray5 text-left text-xs text-ios-secondary-label">
                    <th className="px-5 py-2.5 font-medium" />
                    {plans.map((p) => <th key={p.id} className="px-3 py-2.5 text-right font-medium">{p.name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {LIMITS.map(([k, label]) => (
                    <tr key={k} className="border-b border-ios-gray5">
                      <td className="px-5 py-2 text-ios-label max-md:font-medium">{label}</td>
                      {plans.map((p) => <td key={p.id} data-label={p.name} className="px-3 py-2 text-right tabular-nums text-ios-label">{limitText(p[k] as number | null)}</td>)}
                    </tr>
                  ))}
                  {FEATURES.map(([k, label]) => (
                    <tr key={k} className="border-b border-ios-gray5 last:border-0">
                      <td className="px-5 py-2 text-ios-label max-md:font-medium">{label}</td>
                      {plans.map((p) => (
                        <td key={p.id} data-label={p.name} className={`px-3 py-2 text-right ${p[k] ? 'text-ios-label' : 'text-ios-gray'}`}>{p[k] ? 'Yes' : 'No'}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-ios-gray5 px-5 py-2.5 text-xs leading-relaxed text-ios-secondary-label">
              Customers can always order: order counts show what a plan is sized for and never block an order. To give one shop more than its
              plan, use Overrides on that shop.
            </p>
          </Panel>
        </div>
      )}
      {editing && <EditPlanModal plan={editing} onClose={() => setEditing(null)} />}
    </BillingFrame>
  );
};

/** Pesewas ↔ the cedis an admin types */
const toCedis = (v: number | null) => (v == null ? '' : String(v / 100));
const toPesewas = (v: string) => (v.trim() === '' ? null : Math.round(Number(v) * 100));
const intOrNull = (v: string) => (v.trim() === '' ? null : Number(v));

function EditPlanModal({ plan, onClose }: { plan: AdminPlan; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    name: plan.name,
    tagline: plan.tagline ?? '',
    priceMonthly: toCedis(plan.priceMonthly),
    priceYearly: toCedis(plan.priceYearly),
    foundingPriceMonthly: toCedis(plan.foundingPriceMonthly),
    foundingPriceYearly: toCedis(plan.foundingPriceYearly),
    commissionRate: String(plan.commissionRate),
    foundingCommissionRate: plan.foundingCommissionRate == null ? '' : String(plan.foundingCommissionRate),
    includedOrders: plan.includedOrders == null ? '' : String(plan.includedOrders),
    maxBranches: String(plan.maxBranches),
    maxClerksPerBranch: String(plan.maxClerksPerBranch),
    maxServices: String(plan.maxServices),
    maxWhatsappNumbers: String(plan.maxWhatsappNumbers),
    maxBroadcastsPerMonth: String(plan.maxBroadcastsPerMonth),
  });
  const [flags, setFlags] = useState(() => Object.fromEntries(FEATURES.map(([k]) => [k, Boolean(plan[k])])) as Record<string, boolean>);
  const [isSelfServe, setSelfServe] = useState(plan.isSelfServe);

  const priceChanged =
    toPesewas(f.priceMonthly) !== plan.priceMonthly ||
    toPesewas(f.priceYearly) !== plan.priceYearly ||
    toPesewas(f.foundingPriceMonthly) !== plan.foundingPriceMonthly ||
    toPesewas(f.foundingPriceYearly) !== plan.foundingPriceYearly;

  const save = useMutation({
    mutationFn: () =>
      billingAdmin.updatePlan(plan.id, {
        name: f.name.trim(),
        tagline: f.tagline.trim() || null,
        priceMonthly: toPesewas(f.priceMonthly) ?? 0,
        priceYearly: toPesewas(f.priceYearly) ?? 0,
        foundingPriceMonthly: toPesewas(f.foundingPriceMonthly),
        foundingPriceYearly: toPesewas(f.foundingPriceYearly),
        commissionRate: Number(f.commissionRate),
        foundingCommissionRate: f.foundingCommissionRate.trim() === '' ? null : Number(f.foundingCommissionRate),
        includedOrders: intOrNull(f.includedOrders),
        maxBranches: Number(f.maxBranches),
        maxClerksPerBranch: Number(f.maxClerksPerBranch),
        maxServices: Number(f.maxServices),
        maxWhatsappNumbers: Number(f.maxWhatsappNumbers),
        maxBroadcastsPerMonth: Number(f.maxBroadcastsPerMonth),
        isSelfServe,
        ...flags,
      } as Partial<AdminPlan>),
    onSuccess: () => {
      toast.success(`${f.name} saved`);
      qc.invalidateQueries({ queryKey: ['billing-admin'] });
      onClose();
    },
    onError: (e) => toast.error(errorText(e, "The plan couldn't be saved.")),
  });

  const input = (k: keyof typeof f, label: string, opts: { money?: boolean; help?: string } = {}) => (
    <FormField label={label}>
      <input
        inputMode="decimal"
        value={f[k]}
        onChange={(e) => setF({ ...f, [k]: opts.money ? e.target.value.replace(/[^\d.]/g, '') : e.target.value })}
        className={iosInputCls}
        placeholder={opts.help}
      />
    </FormField>
  );

  return (
    <Modal isOpen onClose={onClose} title={`Edit ${plan.name}`} size="large">
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid grid-cols-2 gap-3">
          {input('name', 'Name')}
          {input('tagline', 'Line under the name')}
        </div>

        <fieldset className="space-y-3">
          <legend className="mb-2 text-sm font-semibold text-ios-label">Prices (GHS)</legend>
          <div className="grid grid-cols-2 gap-3">
            {input('priceMonthly', 'Monthly', { money: true })}
            {input('priceYearly', 'Yearly', { money: true })}
            {input('foundingPriceMonthly', 'Founding, monthly', { money: true, help: 'None' })}
            {input('foundingPriceYearly', 'Founding, yearly', { money: true, help: 'None' })}
            {input('commissionRate', 'Fee per paid order (%)')}
            {input('foundingCommissionRate', 'Founding fee per order (%)', { help: 'None' })}
          </div>
          {priceChanged && (
            <p className="rounded-ios bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
              New prices apply to new card subscriptions. Shops already paying by card keep their current price until they change plan.
            </p>
          )}
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-ios-label">Limits</legend>
          <div className="grid grid-cols-3 gap-3">
            {input('maxBranches', 'Branches')}
            {input('maxClerksPerBranch', 'Staff per branch')}
            {input('maxServices', 'Services')}
            {input('includedOrders', 'Orders a month (shown)', { help: 'None' })}
            {input('maxWhatsappNumbers', 'WhatsApp numbers')}
            {input('maxBroadcastsPerMonth', 'Broadcasts a month')}
          </div>
          <p className="mt-2 text-xs text-ios-secondary-label">Use -1 for unlimited and 0 for none.</p>
        </fieldset>

        <fieldset>
          <legend className="mb-1 text-sm font-semibold text-ios-label">Features</legend>
          <ul className="divide-y divide-ios-gray5">
            {FEATURES.map(([k, label]) => (
              <li key={k} className="flex items-center justify-between py-2 text-sm text-ios-label">
                {label}
                <Switch checked={flags[k]} onChange={() => setFlags({ ...flags, [k]: !flags[k] })} />
              </li>
            ))}
            <li className="flex items-center justify-between py-2 text-sm text-ios-label">
              <span>
                Shops can choose it themselves
                <span className="block text-xs text-ios-secondary-label">Off for plans agreed per shop, like Enterprise</span>
              </span>
              <Switch checked={isSelfServe} onChange={() => setSelfServe(!isSelfServe)} />
            </li>
          </ul>
        </fieldset>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save plan'}</Button>
        </div>
      </form>
    </Modal>
  );
}
