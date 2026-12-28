import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy } from 'lucide-react';
import toast from 'react-hot-toast';
import { branchDiscountService, type BranchDiscount, type BranchDiscountInput } from '../../services/branchDiscountService';
import { useAuth } from '../../contexts/AuthContext';
import { day, money, reason } from '../../utils/discountFormat';
import { EmailCode } from '../email/EmailCode';
import { Modal } from '../Modal';
import { Button } from '../ui/Button';
import { FormField, iosInputCls } from '../ui/FormField';
import { PromoDesign, PromoNote } from './PromoDesign';
import { ShopPayments } from './ShopPayments';

const STATUS: Record<BranchDiscount['status'], [string, string]> = {
  active: ['Active', 'text-ios-green'],
  paused: ['Paused', 'text-ios-orange'],
  used_up: ['Used up', 'text-ios-secondary-label'],
  expired: ['Expired', 'text-ios-secondary-label'],
  ended: ['Ended', 'text-ios-secondary-label'],
};

const copy = (code: string) =>
  navigator.clipboard.writeText(code).then(
    () => toast.success('Code copied'),
    () => toast.error("Couldn't copy the code"),
  );

/** This branch's discount codes: how much is used and left, and what Printdecore owes the shop for them. */
export const BranchDiscounts = ({ branchId }: { branchId: string }) => {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<'new' | BranchDiscount | null>(null);
  const [emailing, setEmailing] = useState<BranchDiscount | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const { can } = useAuth();
  const mayEdit = can('discounts.manage', branchId);
  const mayEmail = mayEdit && can('customers.view');
  const queryKey = ['branch-discounts', branchId];
  const { data, isLoading, isError } = useQuery({
    queryKey,
    queryFn: () => branchDiscountService.list(branchId),
    // Paystack tells the server when the money has gone, and promos are emailed in the background
    refetchInterval: ({ state }) =>
      state.data?.payouts[0]?.status === 'processing' ||
      Object.values(state.data?.promos ?? {}).some((p) => p.recipients.some((r) => r.status === 'queued' || r.status === 'sending'))
        ? 5000
        : false,
  });
  const viewed = data?.discounts.find((d) => d.id === viewing);
  const refresh = () => queryClient.invalidateQueries({ queryKey });

  const setState = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'pause' | 'resume' | 'end' }) => branchDiscountService.setState(branchId, id, action),
    onSuccess: (_, { action }) => {
      refresh();
      toast.success(action === 'pause' ? 'Discount paused' : action === 'resume' ? 'Discount resumed' : 'Discount ended');
    },
    onError: (e) => toast.error(reason(e, "Couldn't update the discount")),
  });

  return (
    <div className="mb-4">
      <div className="flex items-center justify-between gap-3 mb-1 px-3.5">
        <p className="text-xs font-semibold text-ios-secondary-label uppercase tracking-wide">Discounts</p>
        {mayEdit && <Button size="sm" onClick={() => setForm('new')}>Create discount</Button>}
      </div>

      <div className="bg-white rounded-ios shadow-ios divide-y divide-ios-gray5">
        {data && <ShopPayments branchId={branchId} data={data} />}
        {data?.discounts.map((d) => {
          const [label, color] = STATUS[d.status];
          const open = mayEdit && d.status !== 'ended';
          const promo = mayEdit ? data.promos?.[d.id] : undefined;
          const details = [
            d.perOrderLimit ? `Up to ${money(d.perOrderLimit)} per order` : null,
            d.usesPerCustomer === 1 ? 'Once per customer' : `${d.usesPerCustomer} times per customer`,
            d.minOrderAmount ? `Orders from ${money(d.minOrderAmount)}` : null,
            d.expiresAt ? `${d.status === 'expired' ? 'Ended' : 'Ends'} ${day(d.expiresAt)}` : null,
          ].filter(Boolean);
          return (
            <div key={d.id} className="px-3.5 py-3">
              <div className="flex items-center justify-between gap-3">
                <button type="button" onClick={() => copy(d.code)} className="tap flex items-center gap-1.5 min-w-0 text-sm font-semibold text-ios-label" aria-label={`Copy code ${d.code}`}>
                  <span className="wrap-anywhere text-left">{d.code}</span>
                  <Copy className="w-3.5 h-3.5 shrink-0 text-ios-gray" />
                </button>
                <span className={`shrink-0 text-xs font-medium ${color}`}>{label}</span>
              </div>
              <div
                role="img"
                aria-label={`${money(d.budget - d.left)} of ${money(d.budget)} taken`}
                className="flex h-1.5 mt-2 rounded-full bg-ios-gray5 overflow-hidden"
              >
                <span className="bg-brand" style={{ width: `${(d.used / d.budget) * 100}%` }} />
                <span className="bg-brand/40" style={{ width: `${(d.held / d.budget) * 100}%` }} />
              </div>
              <p className="mt-1.5 text-sm text-ios-label">
                {money(d.left)} left of {money(d.budget)}
              </p>
              <p className="mt-0.5 text-xs text-ios-secondary-label">
                {money(d.used)} used{d.held > 0 ? `, ${money(d.held)} held for unpaid orders` : ''} · {d.orders} order{d.orders === 1 ? '' : 's'}
              </p>
              <p className="mt-0.5 text-xs text-ios-secondary-label">{details.join(' · ')}</p>
              {promo && d.status === 'active' && <PromoNote promo={promo} />}
              {(open || promo) && (
                <div className="flex flex-wrap gap-2 mt-2.5">
                  {promo && <Button size="sm" variant="secondary" onClick={() => setViewing(d.id)}>View promo</Button>}
                  {open && <>
                  {mayEmail && d.status === 'active' && <Button size="sm" variant="secondary" onClick={() => setEmailing(d)}>Email code</Button>}
                  <Button size="sm" variant="secondary" onClick={() => setForm(d)}>Edit</Button>
                  {(d.status === 'active' || d.status === 'paused') && (
                    <Button size="sm" variant="secondary" disabled={setState.isPending} onClick={() => setState.mutate({ id: d.id, action: d.status === 'active' ? 'pause' : 'resume' })}>
                      {d.status === 'active' ? 'Pause' : 'Resume'}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={setState.isPending}
                    onClick={() => { if (window.confirm(`End ${d.code}? It can't be used again. Orders that already have it keep it.`)) setState.mutate({ id: d.id, action: 'end' }); }}
                  >
                    End
                  </Button>
                  </>}
                </div>
              )}
            </div>
          );
        })}
        {!data?.discounts.length && (
          <p className="px-4 py-8 text-center text-sm text-ios-gray">
            {isLoading ? 'Loading…' : isError ? "Couldn't load discounts" : 'No discounts for this branch yet'}
          </p>
        )}
      </div>

      <Modal isOpen={!!form} onClose={() => setForm(null)} title={form === 'new' ? 'Create discount' : `Edit ${form?.code ?? ''}`}>
        {form && <DiscountForm branchId={branchId} discount={form === 'new' ? undefined : form} onClose={() => setForm(null)} onSaved={refresh} />}
      </Modal>
      <Modal isOpen={!!emailing} onClose={() => setEmailing(null)} title={`Email ${emailing?.code ?? ''}`} size="large">
        {emailing && <EmailCode branchId={branchId} discountId={emailing.id} onClose={() => setEmailing(null)} />}
      </Modal>
      <Modal isOpen={!!viewed} onClose={() => setViewing(null)} title={`${viewed?.code ?? ''} promo`} size="large">
        {viewed && data?.promos?.[viewed.id] && <PromoDesign branchId={branchId} discount={viewed} promo={data.promos[viewed.id]} />}
      </Modal>
    </div>
  );
};

function DiscountForm({ branchId, discount, onClose, onSaved }: { branchId: string; discount?: BranchDiscount; onClose: () => void; onSaved: () => void }) {
  const save = useMutation({
    mutationFn: async (input: BranchDiscountInput) => {
      if (discount) await branchDiscountService.update(branchId, discount.id, input);
      else return branchDiscountService.create(branchId, input);
    },
    onSuccess: (created) => {
      toast.success(created ? `${created.code} is ready to share` : 'Changes saved');
      onSaved();
      onClose();
    },
    onError: (e) => toast.error(reason(e, "Couldn't save the discount")),
  });

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const text = (name: string) => String(fd.get(name) ?? '').trim();
    save.mutate({
      ...(!discount && { code: text('code') }),
      budget: text('budget'),
      perOrderLimit: text('perOrderLimit'),
      usesPerCustomer: text('usesPerCustomer'),
      minOrderAmount: text('minOrderAmount'),
      // To the end of that day in Ghana, which is on UTC
      expiresAt: text('expiresAt') ? `${text('expiresAt')}T23:59:59Z` : null,
    });
  };

  const amount = { type: 'number', inputMode: 'decimal', step: '0.01', min: '0.01', className: iosInputCls } as const;

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-xs text-ios-secondary-label">Printdecore pays for this discount. The shop still earns its full price.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField label="Total budget (GHS)">
          <input name="budget" aria-label="Total budget (GHS)" required defaultValue={discount?.budget} placeholder="200" {...amount} />
        </FormField>
        <FormField label="Limit per order (GHS)">
          <input name="perOrderLimit" aria-label="Limit per order (GHS)" defaultValue={discount?.perOrderLimit ?? ''} placeholder="No limit" {...amount} />
        </FormField>
        <FormField label="Uses per customer">
          <input name="usesPerCustomer" aria-label="Uses per customer" type="number" inputMode="numeric" min="1" required defaultValue={discount?.usesPerCustomer ?? 1} className={iosInputCls} />
        </FormField>
        <FormField label="Minimum order (GHS)">
          <input name="minOrderAmount" aria-label="Minimum order (GHS)" defaultValue={discount?.minOrderAmount ?? ''} placeholder="No minimum" {...amount} />
        </FormField>
        <FormField label="End date">
          <input name="expiresAt" aria-label="End date" type="date" defaultValue={discount?.expiresAt?.slice(0, 10) ?? ''} className={iosInputCls} />
        </FormField>
        {!discount && (
          <FormField label="Code">
            <input name="code" aria-label="Code" placeholder="Generated for you" maxLength={30} autoCapitalize="characters" autoComplete="off" className={`${iosInputCls} uppercase placeholder:normal-case`} />
          </FormField>
        )}
      </div>
      <div className="flex justify-end gap-3 pt-2">
        <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : discount ? 'Save changes' : 'Create discount'}</Button>
      </div>
    </form>
  );
}
