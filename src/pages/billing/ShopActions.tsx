import { useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { billingAdmin, errorText, type AdminPlan, type ShopDetail } from '../../services/billingAdminService';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/ui/Button';
import { FormField, iosInputCls } from '../../components/ui/FormField';
import { addDays, day, ghs, isoDay, overrideLabel } from './format';

interface Props {
  d: ShopDetail;
  onClose: () => void;
  onDone: () => void;
}

const usePlans = () => useQuery({ queryKey: ['billing-admin', 'plans'], queryFn: billingAdmin.plans, staleTime: 60_000 });

const Footer = ({ onClose, busy, label, destructive }: { onClose: () => void; busy: boolean; label: string; destructive?: boolean }) => (
  <div className="flex justify-end gap-2 pt-2">
    <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
    <Button type="submit" variant={destructive ? 'destructive' : 'primary'} disabled={busy}>{busy ? 'Saving…' : label}</Button>
  </div>
);

const Note = ({ value, onChange, hint }: { value: string; onChange: (v: string) => void; hint?: string }) => (
  <FormField label="Note for the record">
    <input value={value} onChange={(e) => onChange(e.target.value)} maxLength={500} placeholder={hint ?? 'Why, and who agreed it'} className={iosInputCls} />
  </FormField>
);

const Warning = ({ children }: { children: ReactNode }) => (
  <p className="rounded-ios bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">{children}</p>
);

// ─── Change plan ─────────────────────────────────────────────────────

export function ChangePlanModal({ d, onClose, onDone }: Props) {
  const plans = usePlans();
  const paidPlans = (plans.data ?? []).filter((p) => p.slug !== 'starter');
  const [mode, setMode] = useState<'trial' | 'complimentary' | 'payg'>('trial');
  const [planSlug, setPlanSlug] = useState('pro');
  const [until, setUntil] = useState(addDays(30));
  const [openEnded, setOpenEnded] = useState(false);
  const [note, setNote] = useState('');
  const [emailShop, setEmailShop] = useState(true);

  const save = useMutation({
    mutationFn: () =>
      billingAdmin.setPlan(d.shop.id, {
        planSlug: mode === 'payg' ? 'starter' : planSlug,
        mode,
        until: mode === 'payg' || (mode === 'complimentary' && openEnded) ? null : until,
        note: note || undefined,
        emailShop,
      }),
    onSuccess: () => { toast.success('Plan changed'); onDone(); },
    onError: (e) => toast.error(errorText(e, "The plan couldn't be changed.")),
  });

  const option = (value: typeof mode, title: string, text: string) => (
    <label className={`flex cursor-pointer gap-3 rounded-ios border px-3 py-2.5 ${mode === value ? 'border-ios-label bg-ios-gray6' : 'border-ios-gray4'}`}>
      <input type="radio" name="mode" checked={mode === value} onChange={() => setMode(value)} className="mt-1 accent-[#111827]" />
      <span>
        <span className="block text-sm font-medium text-ios-label">{title}</span>
        <span className="block text-xs text-ios-secondary-label">{text}</span>
      </span>
    </label>
  );

  return (
    <Modal isOpen onClose={onClose} title="Change plan">
      <form
        className="space-y-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="space-y-2">
          {option('trial', 'Free trial', 'The plan for free until a date. Reminders go out before it ends, then the shop moves to Pay as you go unless it pays.')}
          {option('complimentary', 'Free period', 'The plan for free, for a partner or a deal agreed offline. Ends on a date, or never.')}
          {option('payg', 'Pay as you go', 'No monthly fee. The shop pays a fee on each paid order.')}
        </div>

        {mode !== 'payg' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Plan">
              <select value={planSlug} onChange={(e) => setPlanSlug(e.target.value)} className={iosInputCls}>
                {paidPlans.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
              </select>
            </FormField>
            <FormField label={mode === 'trial' ? 'Free until' : 'Until'}>
              <input type="date" value={until} min={addDays(1)} disabled={mode === 'complimentary' && openEnded} onChange={(e) => setUntil(e.target.value)} required={!(mode === 'complimentary' && openEnded)} className={iosInputCls} />
            </FormField>
            {mode === 'complimentary' && (
              <label className="col-span-2 flex items-center gap-2 text-sm text-ios-label">
                <input type="checkbox" checked={openEnded} onChange={(e) => setOpenEnded(e.target.checked)} className="accent-[#111827]" />
                No end date
              </label>
            )}
          </div>
        )}

        <Note value={note} onChange={setNote} />
        <label className="flex items-center gap-2 text-sm text-ios-label">
          <input type="checkbox" checked={emailShop} onChange={(e) => setEmailShop(e.target.checked)} className="accent-[#111827]" />
          Email the shop about the change
        </label>

        {d.shop.onPaystack && (
          <Warning>
            This shop pays by card through Paystack. Changing the plan stops that renewal now, and nothing already paid is refunded automatically.
          </Warning>
        )}
        <Footer onClose={onClose} busy={save.isPending} label="Change plan" />
      </form>
    </Modal>
  );
}

// ─── Extend a date ───────────────────────────────────────────────────

export function ExtendModal({ d, onClose, onDone }: Props) {
  const s = d.shop;
  const current = s.segment === 'trialing' ? s.trialEndsAt : s.segment === 'past_due' ? d.graceEndsAt : s.currentPeriodEnd;
  const base = current && new Date(current) > new Date() ? new Date(current) : new Date();
  const [until, setUntil] = useState(isoDay(new Date(base.getTime() + 14 * 86_400_000)));
  const [note, setNote] = useState('');
  const label = s.segment === 'trialing' ? 'Trial ends' : s.segment === 'past_due' ? 'Moves to Pay as you go on' : 'Paid until';

  const save = useMutation({
    mutationFn: () => billingAdmin.extend(s.id, { until, note: note || undefined }),
    onSuccess: () => { toast.success('Date changed'); onDone(); },
    onError: (e) => toast.error(errorText(e, "The date couldn't be changed.")),
  });

  return (
    <Modal isOpen onClose={onClose} title={s.segment === 'trialing' ? 'Extend the trial' : s.segment === 'past_due' ? 'Extend the grace period' : 'Change the end date'}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <p className="text-sm text-ios-secondary-label">
          Now: <span className="text-ios-label">{day(current)}</span>
        </p>
        <FormField label={label}>
          <input type="date" value={until} min={addDays(1)} onChange={(e) => setUntil(e.target.value)} required className={iosInputCls} />
        </FormField>
        <Note value={note} onChange={setNote} />
        {s.segment === 'trialing' && <p className="text-xs text-ios-secondary-label">The shop gets the trial reminders again before the new date.</p>}
        <Footer onClose={onClose} busy={save.isPending} label="Save date" />
      </form>
    </Modal>
  );
}

// ─── Record an offline payment ───────────────────────────────────────

export function RecordPaymentModal({ d, onClose, onDone }: Props) {
  const plans = usePlans();
  const paidPlans = (plans.data ?? []).filter((p) => p.slug !== 'starter');
  const startSlug = d.shop.planSlug && d.shop.planSlug !== 'starter' ? d.shop.planSlug : 'growth';
  const [planSlug, setPlanSlug] = useState(startSlug);
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>(d.shop.billingCycle ?? 'monthly');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('momo');
  const [reference, setReference] = useState('');
  const [paidAt, setPaidAt] = useState(isoDay(new Date()));
  const [periodEnd, setPeriodEnd] = useState('');
  const [note, setNote] = useState('');

  const plan = paidPlans.find((p) => p.slug === planSlug);
  const usual = plan ? priceFor(plan, cycle, d.founding.foundingPricesActive) : null;

  const save = useMutation({
    mutationFn: () =>
      billingAdmin.recordPayment(d.shop.id, {
        planSlug,
        billingCycle: cycle,
        amount: Number(amount),
        method,
        reference,
        paidAt,
        periodEnd: periodEnd || null,
        note: note || undefined,
      }),
    onSuccess: () => { toast.success('Payment recorded. The shop gets a receipt by email.'); onDone(); },
    onError: (e) => toast.error(errorText(e, "The payment couldn't be recorded.")),
  });

  return (
    <Modal isOpen onClose={onClose} title="Record a payment" size="large">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <p className="text-sm text-ios-secondary-label">
          For a payment taken outside Paystack. The shop goes on this plan (or stays on it) and its paid period moves on.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Plan">
            <select value={planSlug} onChange={(e) => setPlanSlug(e.target.value)} className={iosInputCls}>
              {paidPlans.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
            </select>
          </FormField>
          <FormField label="Covers">
            <select value={cycle} onChange={(e) => setCycle(e.target.value as 'monthly' | 'yearly')} className={iosInputCls}>
              <option value="monthly">One month</option>
              <option value="yearly">One year</option>
            </select>
          </FormField>
          <FormField label="Amount paid (GHS)">
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} placeholder={usual ? String(usual / 100) : ''} required className={iosInputCls} />
          </FormField>
          <FormField label="Paid by">
            <select value={method} onChange={(e) => setMethod(e.target.value)} className={iosInputCls}>
              <option value="momo">Mobile money</option>
              <option value="bank">Bank transfer</option>
              <option value="cash">Cash</option>
              <option value="other">Other</option>
            </select>
          </FormField>
          <FormField label="Reference">
            <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Transaction ID" maxLength={100} required className={iosInputCls} />
          </FormField>
          <FormField label="Paid on">
            <input type="date" value={paidAt} max={isoDay(new Date())} onChange={(e) => setPaidAt(e.target.value)} required className={iosInputCls} />
          </FormField>
          <FormField label="Paid until (optional)">
            <input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} className={iosInputCls} />
          </FormField>
        </div>
        {usual != null && (
          <p className="text-xs text-ios-secondary-label">
            {plan!.name} usually costs {ghs(usual)} a {cycle === 'yearly' ? 'year' : 'month'}
            {d.founding.foundingPricesActive ? ' at this shop’s founding price' : ''}. Leave "Paid until" empty to add one {cycle === 'yearly' ? 'year' : 'month'} to what they have.
          </p>
        )}
        <Note value={note} onChange={setNote} hint="e.g. Paid at the Osu office" />
        {d.shop.onPaystack && <Warning>This shop pays by card. Recording a payment here stops the card renewal and puts the shop on manual billing.</Warning>}
        <Footer onClose={onClose} busy={save.isPending} label="Record payment" />
      </form>
    </Modal>
  );
}

const priceFor = (p: AdminPlan, cycle: 'monthly' | 'yearly', founding: boolean) => {
  const f = cycle === 'monthly' ? p.foundingPriceMonthly : p.foundingPriceYearly;
  return founding && f != null ? f : cycle === 'monthly' ? p.priceMonthly : p.priceYearly;
};

// ─── Overrides ───────────────────────────────────────────────────────

export function OverridesModal({ d, onClose, onDone }: Props) {
  const plans = usePlans();
  const plan = (plans.data ?? []).find((p) => p.slug === d.plan.slug);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(d.overrides.values).map(([k, v]) => [k, String(v)])),
  );
  const [note, setNote] = useState(d.overrides.note ?? '');

  const save = useMutation({
    mutationFn: () => {
      const overrides: Record<string, number | boolean> = {};
      for (const [k, v] of Object.entries(values)) {
        if (v === '') continue;
        overrides[k] = d.overrides.featureKeys.includes(k) ? v === 'true' : Number(v);
      }
      return billingAdmin.setOverrides(d.shop.id, { overrides, note: note || undefined });
    },
    onSuccess: () => { toast.success('Overrides saved'); onDone(); },
    onError: (e) => toast.error(errorText(e, "The overrides couldn't be saved.")),
  });

  const planValue = (k: string) => {
    const v = plan ? (plan as unknown as Record<string, number | boolean>)[k] : undefined;
    return v === undefined ? '' : typeof v === 'boolean' ? (v ? 'on' : 'off') : v === -1 ? 'unlimited' : String(v);
  };

  return (
    <Modal isOpen onClose={onClose} title="Overrides for this shop" size="large">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <p className="text-sm text-ios-secondary-label">
          Change one shop's limits or features without changing its plan. Leave a field empty to use the plan's value. They apply whatever plan the shop is on, until you remove them.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {d.overrides.limitKeys.map((k) => (
            <FormField key={k} label={`${overrideLabel(k)} (plan: ${planValue(k)})`}>
              <input
                inputMode="numeric"
                value={values[k] ?? ''}
                onChange={(e) => setValues({ ...values, [k]: e.target.value.replace(/[^\d-]/g, '') })}
                placeholder="Plan value"
                className={iosInputCls}
              />
            </FormField>
          ))}
          {d.overrides.featureKeys.map((k) => (
            <FormField key={k} label={`${overrideLabel(k)} (plan: ${planValue(k)})`}>
              <select value={values[k] ?? ''} onChange={(e) => setValues({ ...values, [k]: e.target.value })} className={iosInputCls}>
                <option value="">Plan value</option>
                <option value="true">On</option>
                <option value="false">Off</option>
              </select>
            </FormField>
          ))}
        </div>
        <p className="text-xs text-ios-secondary-label">Use -1 for unlimited.</p>
        <Note value={note} onChange={setNote} />
        <Footer onClose={onClose} busy={save.isPending} label="Save overrides" />
      </form>
    </Modal>
  );
}

// ─── Confirm ─────────────────────────────────────────────────────────

export function ConfirmModal({
  title, body, confirm, destructive, run, onClose, onDone,
}: {
  title: string;
  body: string;
  confirm: string;
  destructive?: boolean;
  run: (note?: string) => Promise<unknown>;
  onClose: () => void;
  onDone: () => void;
}) {
  const [note, setNote] = useState('');
  const go = useMutation({
    mutationFn: () => run(note || undefined),
    onSuccess: () => { toast.success('Done'); onDone(); },
    onError: (e) => toast.error(errorText(e, 'That didn’t work. Nothing changed.')),
  });
  return (
    <Modal isOpen onClose={onClose} title={title}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); go.mutate(); }}>
        <p className="text-sm leading-relaxed text-ios-label">{body}</p>
        <Note value={note} onChange={setNote} />
        <Footer onClose={onClose} busy={go.isPending} label={confirm} destructive={destructive} />
      </form>
    </Modal>
  );
}
