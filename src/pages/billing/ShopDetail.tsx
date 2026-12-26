import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { billingAdmin, errorText, type ShopDetail as Detail } from '../../services/billingAdminService';
import { Can } from '../../components/Can';
import { Button } from '../../components/ui/Button';
import { BillingFrame, LoadError, Loading, Panel } from './BillingFrame';
import { ACTION_LABEL, cedis, day, dayTime, ghs, overrideLabel, relative, segmentTone, shopTitle, standing, toneText } from './format';
import { ChangePlanModal, ConfirmModal, ExtendModal, OverridesModal, RecordPaymentModal } from './ShopActions';

type Dialog = 'plan' | 'extend' | 'payment' | 'cancel' | 'end' | 'overrides' | null;

export const BillingShopDetail = () => {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['billing-admin', 'shop', id], queryFn: () => billingAdmin.shop(id) });
  const [dialog, setDialog] = useState<Dialog>(null);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['billing-admin'] });
    setDialog(null);
  };

  const resume = useMutation({
    mutationFn: () => billingAdmin.resume(id),
    onSuccess: (r) => { toast.success(r.message); refresh(); },
    onError: (e) => toast.error(errorText(e, "Renewal couldn't be turned back on.")),
  });

  const d = q.data;
  return (
    <BillingFrame
      title={d ? shopTitle(d.shop) : 'Shop'}
      subtitle={
        <Link to="/billing/shops" className="hover:underline">
          All shops
        </Link>
      }
    >
      {q.isLoading ? (
        <Loading />
      ) : q.isError || !d ? (
        <LoadError onRetry={() => q.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="space-y-5 lg:col-span-2">
              <CurrentPlan d={d} onAction={setDialog} onResume={() => resume.mutate()} resuming={resume.isPending} />
              <Limits d={d} />
              <Payments d={d} />
              <History d={d} />
            </div>
            <div className="space-y-5">
              <Owner d={d} />
              <Activity d={d} />
              <Overrides d={d} onEdit={() => setDialog('overrides')} />
              <Emails d={d} />
              <AdminLog d={d} />
            </div>
          </div>

          {dialog === 'plan' && <ChangePlanModal d={d} onClose={() => setDialog(null)} onDone={refresh} />}
          {dialog === 'extend' && <ExtendModal d={d} onClose={() => setDialog(null)} onDone={refresh} />}
          {dialog === 'payment' && <RecordPaymentModal d={d} onClose={() => setDialog(null)} onDone={refresh} />}
          {dialog === 'overrides' && <OverridesModal d={d} onClose={() => setDialog(null)} onDone={refresh} />}
          {dialog === 'cancel' && (
            <ConfirmModal
              title="Turn off renewal?"
              body={
                d.shop.onPaystack
                  ? `Paystack stops charging their card. ${d.plan.name} stays on until ${day(d.shop.currentPeriodEnd)}, then the shop moves to Pay as you go. The shop gets an email.`
                  : `${d.plan.name} stays on until ${day(d.shop.currentPeriodEnd)}, then the shop moves to Pay as you go. The shop gets an email.`
              }
              confirm="Turn off renewal"
              run={(note) => billingAdmin.cancel(d.shop.id, note)}
              onClose={() => setDialog(null)}
              onDone={refresh}
            />
          )}
          {dialog === 'end' && (
            <ConfirmModal
              title={`End ${d.plan.name} now?`}
              body={`The shop moves to Pay as you go straight away${d.shop.onPaystack ? ' and Paystack stops charging their card' : ''}. Nothing is refunded automatically. Their orders and data stay.`}
              confirm="End plan now"
              destructive
              run={(note) => billingAdmin.endNow(d.shop.id, note)}
              onClose={() => setDialog(null)}
              onDone={refresh}
            />
          )}
        </>
      )}
    </BillingFrame>
  );
};

// ─── Blocks ──────────────────────────────────────────────────────────

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex justify-between gap-4 py-2 text-sm">
    <dt className="text-ios-secondary-label">{label}</dt>
    <dd className="text-right text-ios-label">{children}</dd>
  </div>
);

function CurrentPlan({ d, onAction, onResume, resuming }: { d: Detail; onAction: (x: Dialog) => void; onResume: () => void; resuming: boolean }) {
  const s = d.shop;
  const live = !!s.subscriptionId;
  const paid = s.segment === 'paying' || s.segment === 'cancelling' || s.segment === 'past_due';
  return (
    <Panel>
      <div className="px-5 pt-4">
        <p className="text-xs text-ios-secondary-label">Current plan</p>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-2xl font-semibold tracking-tight text-ios-label">{s.planName ?? 'No plan'}</span>
          <span className={`text-sm ${toneText[segmentTone(s.segment)]}`}>{standing(s)}</span>
        </div>
      </div>
      <dl className="mx-5 mt-3 divide-y divide-ios-gray5 border-y border-ios-gray5">
        {s.segment === 'trialing' && <Row label="Trial ends">{day(s.trialEndsAt)} <span className="text-ios-secondary-label">({relative(s.trialEndsAt)})</span></Row>}
        {paid && <Row label="Paid until">{day(s.currentPeriodEnd)} <span className="text-ios-secondary-label">({relative(s.currentPeriodEnd)})</span></Row>}
        {d.graceEndsAt && <Row label="Moves to Pay as you go">{day(d.graceEndsAt)} <span className="text-ios-secondary-label">unless paid</span></Row>}
        {s.billingCycle && <Row label="Billed">{s.billingCycle === 'yearly' ? 'Yearly' : 'Monthly'}{s.onPaystack ? ', card through Paystack' : ', paid outside Paystack'}</Row>}
        {s.mrr > 0 && <Row label="Monthly value">{ghs(s.mrr)}</Row>}
        <Row label="Founding shop">
          {d.founding.isFoundingAgent
            ? d.founding.foundingPricesActive
              ? `Yes, founding prices until ${day(d.founding.foundingPricesUntil)}`
              : 'Yes, founding prices ended'
            : 'No'}
        </Row>
        {s.source === 'admin' && <Row label="Set by">An admin{d.subscriptions[0]?.adminNote ? `: ${d.subscriptions[0].adminNote}` : ''}</Row>}
      </dl>
      <Can permission="finance.manage">
        <div className="flex flex-wrap gap-2 px-5 py-4">
          <Button size="sm" onClick={() => onAction('plan')}>Change plan</Button>
          <Button size="sm" variant="secondary" onClick={() => onAction('payment')}>Record a payment</Button>
          {live && (s.segment === 'trialing' || s.segment === 'past_due' || (!s.onPaystack && s.segment !== 'payg')) && (
            <Button size="sm" variant="secondary" onClick={() => onAction('extend')}>
              {s.segment === 'trialing' ? 'Extend trial' : s.segment === 'past_due' ? 'Extend grace' : 'Change end date'}
            </Button>
          )}
          {s.segment === 'paying' && <Button size="sm" variant="secondary" onClick={() => onAction('cancel')}>Turn off renewal</Button>}
          {s.segment === 'cancelling' && (
            <Button size="sm" variant="secondary" onClick={onResume} disabled={resuming}>{resuming ? 'Turning on…' : 'Turn renewal back on'}</Button>
          )}
          {live && s.segment !== 'payg' && <Button size="sm" variant="destructive" onClick={() => onAction('end')}>End now</Button>}
        </div>
      </Can>
    </Panel>
  );
}

const LIMIT_LABEL: Record<keyof Detail['limits'], string> = {
  branches: 'Branches',
  staffPerBranch: 'Staff in the busiest branch',
  services: 'Active services',
  ordersThisMonth: 'Orders this month',
  broadcastsThisMonth: 'Broadcasts this month',
  whatsappNumbers: 'WhatsApp numbers',
};
const FEATURE_LABEL: Record<keyof Detail['features'], string> = {
  whatsapp: 'WhatsApp inbox',
  crm: 'Customer list',
  payouts: 'Payouts through Paystack',
  reportsExport: 'Report exports',
  prioritySupport: 'Priority support',
};

function Limits({ d }: { d: Detail }) {
  return (
    <Panel title="Usage against the plan" aside={Object.keys(d.overrides.values).length ? 'Includes this shop’s overrides' : undefined}>
      <table className="w-full text-sm">
        <tbody>
          {(Object.keys(LIMIT_LABEL) as (keyof Detail['limits'])[]).map((k) => {
            const { used, max } = d.limits[k];
            const unlimited = max === -1;
            const share = unlimited || max === 0 ? 0 : Math.min(1, used / max);
            const over = !unlimited && used > max;
            const full = !unlimited && max > 0 && used >= max;
            return (
              <tr key={k} className="border-b border-ios-gray5 last:border-0">
                <td className="w-1/2 px-5 py-2.5 text-ios-label">{LIMIT_LABEL[k]}</td>
                <td className="px-3 py-2.5">
                  {!unlimited && max > 0 && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-ios-gray5" aria-hidden>
                      <div className={`h-full ${over ? 'bg-red-600' : full ? 'bg-amber-500' : 'bg-ios-label'}`} style={{ width: `${share * 100}%` }} />
                    </div>
                  )}
                </td>
                <td className={`whitespace-nowrap px-5 py-2.5 text-right tabular-nums ${over ? 'text-red-700' : 'text-ios-label'}`}>
                  {used} <span className="text-ios-secondary-label">of {unlimited ? 'unlimited' : max === 0 ? 'none' : max}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <ul className="grid grid-cols-1 gap-x-6 border-t border-ios-gray5 px-5 py-3 text-sm sm:grid-cols-2">
        {(Object.keys(FEATURE_LABEL) as (keyof Detail['features'])[]).map((k) => {
          const f = d.features[k];
          return (
            <li key={k} className="flex justify-between gap-3 py-1">
              <span className={f.included ? 'text-ios-label' : 'text-ios-secondary-label'}>{FEATURE_LABEL[k]}</span>
              <span className="text-xs text-ios-secondary-label">
                {!f.included ? 'Not on plan' : f.used === null ? 'Included' : f.used ? 'Included, in use' : 'Included, not used'}
              </span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

const METHOD: Record<string, string> = { paystack: 'Card (Paystack)', momo: 'Mobile money', bank: 'Bank transfer', cash: 'Cash', other: 'Other' };

function Payments({ d }: { d: Detail }) {
  return (
    <Panel title="Payments" aside={d.payments.length ? `${ghs(d.shop.totalPaid)} in total` : undefined}>
      {d.payments.length === 0 ? (
        <p className="px-5 py-6 text-sm text-ios-secondary-label">No payments yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="table-cards w-full xl:min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-ios-gray5 text-left text-xs text-ios-secondary-label">
                <th className="px-5 py-2 font-medium">Paid</th>
                <th className="px-3 py-2 font-medium">Plan</th>
                <th className="px-3 py-2 font-medium">How</th>
                <th className="px-3 py-2 font-medium">Covers until</th>
                <th className="px-3 py-2 text-right font-medium">Amount</th>
                <th className="px-5 py-2 font-medium">Reference</th>
              </tr>
            </thead>
            <tbody>
              {d.payments.map((p) => (
                <tr key={p.reference} className="border-b border-ios-gray5 last:border-0 align-top">
                  <td className="whitespace-nowrap px-5 py-2.5 text-ios-label">{day(p.paidAt)}</td>
                  <td data-label="Plan" className="px-3 py-2.5 text-ios-label">{p.planName}</td>
                  <td data-label="How" className="px-3 py-2.5 text-ios-label">
                    {METHOD[p.method] ?? p.method}
                    {p.recordedBy && <span className="block text-xs text-ios-secondary-label">recorded by {p.recordedBy}</span>}
                  </td>
                  <td data-label="Covers until" className="whitespace-nowrap px-3 py-2.5 text-ios-label">{day(p.periodEnd)}</td>
                  <td data-label="Amount" className="px-3 py-2.5 text-right tabular-nums font-medium text-ios-label">{ghs(p.amount)}</td>
                  <td data-label="Reference" className="px-5 py-2.5 font-mono text-xs text-ios-secondary-label">
                    {p.reference}
                    {p.note && <span className="block font-sans">{p.note}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

const STATUS_WORD: Record<string, string> = { trialing: 'Trial', active: 'Active', past_due: 'Overdue', cancelled: 'Ended', expired: 'Ended' };

function History({ d }: { d: Detail }) {
  return (
    <Panel title="Plan history">
      <ol>
        {d.subscriptions.map((s) => {
          const from = s.trialStartsAt ?? s.currentPeriodStart ?? s.createdAt;
          const to = s.cancelledAt ?? s.trialEndsAt ?? s.currentPeriodEnd;
          return (
            <li key={s.id} className="flex items-baseline justify-between gap-4 border-b border-ios-gray5 px-5 py-2.5 text-sm last:border-0">
              <span className="min-w-0">
                <span className="text-ios-label">{s.planName}</span>
                <span className="ml-2 text-xs text-ios-secondary-label">
                  {s.trialStartsAt ? 'free trial' : s.amount === 0 ? 'free period' : s.planSlug === 'starter' ? '' : s.paystackSubscriptionCode ? 'card' : s.source === 'admin' ? 'set by admin' : ''}
                  {s.isFounding ? ', founding' : ''}
                </span>
                {s.adminNote && <span className="block text-xs text-ios-secondary-label">{s.adminNote}</span>}
              </span>
              <span className="shrink-0 text-right text-xs text-ios-secondary-label">
                <span className={s.status === 'past_due' ? 'text-red-700' : 'text-ios-label'}>{STATUS_WORD[s.status] ?? s.status}</span>
                <span className="block tabular-nums">{day(from)}{to ? ` to ${day(to)}` : ''}</span>
              </span>
            </li>
          );
        })}
        {d.subscriptions.length === 0 && <li className="px-5 py-6 text-sm text-ios-secondary-label">No plan yet.</li>}
      </ol>
    </Panel>
  );
}

function Owner({ d }: { d: Detail }) {
  const s = d.shop;
  return (
    <Panel title="Owner">
      <dl className="divide-y divide-ios-gray5 px-5">
        <Row label="Name">{s.name}</Row>
        <Row label="Email"><a href={`mailto:${s.email}`} className="tap hover:underline">{s.email}</a></Row>
        {s.phone && <Row label="Phone"><a href={`tel:${s.phone}`} className="tap hover:underline">{s.phone}</a></Row>}
        <Row label="Branches">{s.branches}</Row>
        <Row label="Joined">{day(s.joinedAt)}</Row>
      </dl>
    </Panel>
  );
}

function Activity({ d }: { d: Detail }) {
  const u = d.usage as Record<string, number | boolean>;
  const rows: [string, ReactNode][] = [
    ['Orders', String(d.shop.orders30d)],
    ['Service fees', cedis(d.shop.commission30d)],
    ['WhatsApp messages', String(u.messages30d)],
    ['Quotes sent on WhatsApp', String(u.quotes30d)],
  ];
  return (
    <Panel title="Last 30 days">
      <dl className="divide-y divide-ios-gray5 px-5">
        {rows.map(([k, v]) => <Row key={k} label={k}>{v}</Row>)}
      </dl>
      <p className="border-t border-ios-gray5 px-5 py-2.5 text-xs text-ios-secondary-label">
        Set up: {u.whatsappConnected ? 'WhatsApp connected' : 'WhatsApp not connected'}, {String(u.contacts)} customers, {String(u.labels)} labels,{' '}
        {String(u.quickReplies)} quick replies, {String(u.savedReports)} saved reports.
      </p>
    </Panel>
  );
}

const overrideValue = (v: number | boolean) => (typeof v === 'boolean' ? (v ? 'On' : 'Off') : v === -1 ? 'Unlimited' : String(v));

function Overrides({ d, onEdit }: { d: Detail; onEdit: () => void }) {
  const entries = Object.entries(d.overrides.values);
  return (
    <Panel
      title="Overrides"
      aside={
        <Can permission="finance.manage">
          <button onClick={onEdit} className="tap font-medium text-ios-label hover:underline">Edit</button>
        </Can>
      }
    >
      {entries.length === 0 ? (
        <p className="px-5 py-4 text-sm text-ios-secondary-label">This shop gets exactly what its plan includes.</p>
      ) : (
        <>
          <dl className="divide-y divide-ios-gray5 px-5">
            {entries.map(([k, v]) => <Row key={k} label={overrideLabel(k)}>{overrideValue(v)}</Row>)}
          </dl>
          {d.overrides.note && <p className="border-t border-ios-gray5 px-5 py-2.5 text-xs text-ios-secondary-label">{d.overrides.note}</p>}
        </>
      )}
    </Panel>
  );
}

const EMAIL_LABEL = (kind: string) => {
  const k = kind.split(':')[0];
  return (
    {
      trial_7d: 'Trial ends in 7 days', trial_3d: 'Trial ends in 3 days', trial_1d: 'Trial ends tomorrow', trial_ended: 'Trial ended',
      payment: 'Receipt', renewal_notice: 'Renewal reminder', payment_failed: 'Payment due', grace_ending: 'Plan ends in 2 days',
      downgraded: 'Moved to Pay as you go', renewal_cancelled: 'Renewal turned off', plan_ended: 'Plan ended', founding_ending: 'Founding price ending',
    } as Record<string, string>
  )[k] ?? k;
};

function Emails({ d }: { d: Detail }) {
  return (
    <Panel title="Billing emails sent">
      {d.emails.length === 0 ? (
        <p className="px-5 py-4 text-sm text-ios-secondary-label">None yet.</p>
      ) : (
        <ul className="px-5">
          {d.emails.slice(0, 12).map((e, i) => (
            <li key={i} className="flex justify-between gap-3 border-b border-ios-gray5 py-2 text-sm last:border-0">
              <span className="text-ios-label">{EMAIL_LABEL(e.kind)}</span>
              <span className="shrink-0 text-xs text-ios-secondary-label">{dayTime(e.sentAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function AdminLog({ d }: { d: Detail }) {
  return (
    <Panel title="Changes by admins">
      {d.log.length === 0 ? (
        <p className="px-5 py-4 text-sm text-ios-secondary-label">No changes yet.</p>
      ) : (
        <ul className="px-5">
          {d.log.map((l, i) => (
            <li key={i} className="border-b border-ios-gray5 py-2 text-sm last:border-0">
              <span className="text-ios-label">{ACTION_LABEL[l.action] ?? l.action}</span>
              <span className="block text-xs text-ios-secondary-label">
                {l.actor ?? 'Unknown admin'}, {dayTime(l.createdAt)}
                {typeof l.details?.note === 'string' && l.details.note ? `. ${l.details.note}` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
