import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { billingAdmin, errorText, type BillingSettings } from '../../services/billingAdminService';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';
import { iosInputCls } from '../../components/ui/FormField';
import { BillingFrame, LoadError, Loading, Panel } from './BillingFrame';
import { day } from './format';

export const BillingSettingsPage = () => {
  const q = useQuery({ queryKey: ['billing-admin', 'settings'], queryFn: billingAdmin.settings });
  return (
    <BillingFrame title="Billing" subtitle="Rules that apply to every shop">
      {q.isLoading ? (
        <Loading />
      ) : q.isError || !q.data ? (
        <LoadError onRetry={() => q.refetch()} />
      ) : (
        <SettingsForm key={JSON.stringify(q.data)} data={q.data} />
      )}
    </BillingFrame>
  );
};

function SettingsForm({ data }: { data: BillingSettings }) {
  const qc = useQueryClient();
  const { can } = useAuth();
  const editable = can('finance.manage');
  const [form, setForm] = useState({
    trialDurationDays: String(data.trialDurationDays),
    graceDays: String(data.graceDays),
    foundingDeadline: data.foundingDeadline,
  });

  const save = useMutation({
    mutationFn: () =>
      billingAdmin.updateSettings({
        trialDurationDays: Number(form.trialDurationDays),
        graceDays: Number(form.graceDays),
        foundingDeadline: form.foundingDeadline,
      }),
    onSuccess: () => {
      toast.success('Settings saved');
      qc.invalidateQueries({ queryKey: ['billing-admin'] });
    },
    onError: (e) => toast.error(errorText(e, "The settings couldn't be saved.")),
  });

  const dirty =
    form.trialDurationDays !== String(data.trialDurationDays) ||
    form.graceDays !== String(data.graceDays) ||
    form.foundingDeadline !== data.foundingDeadline;

  const field = (label: string, help: string, input: React.ReactNode) => (
    <div className="grid gap-2 border-b border-ios-gray5 px-5 py-4 last:border-0 sm:grid-cols-[1fr_12rem] sm:items-center">
      <div>
        <p className="text-sm font-medium text-ios-label">{label}</p>
        <p className="text-xs leading-relaxed text-ios-secondary-label">{help}</p>
      </div>
      {input}
    </div>
  );

  return (
    <form
      className="max-w-3xl"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <Panel>
        {field(
          'Free trial length',
          'How long a Basic or Pro trial lasts for shops that aren\u2019t founding shops. Applies to trials started from now on.',
          <div className="flex items-center gap-2">
            <input type="number" min={1} max={365} required disabled={!editable} value={form.trialDurationDays} onChange={(e) => setForm({ ...form, trialDurationDays: e.target.value })} className={iosInputCls} />
            <span className="text-sm text-ios-secondary-label">days</span>
          </div>,
        )}
        {field(
          'Grace period',
          'How long a shop keeps its paid plan after a missed payment, before it moves to Pay as you go. Applies to overdue shops straight away.',
          <div className="flex items-center gap-2">
            <input type="number" min={0} max={60} required disabled={!editable} value={form.graceDays} onChange={(e) => setForm({ ...form, graceDays: e.target.value })} className={iosInputCls} />
            <span className="text-sm text-ios-secondary-label">days</span>
          </div>,
        )}
        {field(
          'Founding offer closes',
          `Shops that join on or before this date are founding shops: ${data.foundingFreeMonths} months of Basic or Pro free, then founding prices for 12 months. Currently ${day(data.foundingDeadline)}.`,
          <input type="date" required disabled={!editable} value={form.foundingDeadline} onChange={(e) => setForm({ ...form, foundingDeadline: e.target.value })} className={iosInputCls} />,
        )}
      </Panel>
      {editable && (
        <div className="mt-4 flex justify-end">
          <Button type="submit" disabled={!dirty || save.isPending}>{save.isPending ? 'Saving…' : 'Save settings'}</Button>
        </div>
      )}
    </form>
  );
}
