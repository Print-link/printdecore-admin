import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { branchDiscountService, type BranchDiscounts, type PayoutAccount } from '../../services/branchDiscountService';
import { day, money, reason } from '../../utils/discountFormat';
import { Modal } from '../Modal';
import { Button } from '../ui/Button';
import { iosInputCls } from '../ui/FormField';

const to = (a: PayoutAccount) => `${a.bank} account ending ${a.last4}`;

/** What Printdecore owes this shop for discounts, and sending it with Paystack. Rows of the discounts list. */
export const ShopPayments = ({ branchId, data }: { branchId: string; data: BranchDiscounts }) => {
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const [confirming, setConfirming] = useState(false);
  const [code, setCode] = useState('');
  const mayPay = can('payments.payout', branchId);
  const { owedToShop: owed, payoutAccount: account } = data;
  const [last] = data.payouts;
  const open = last && ['sending', 'otp', 'processing'].includes(last.status) ? last : undefined;

  const act = useMutation({
    mutationFn: ({ run }: { run: () => Promise<BranchDiscounts>; done?: string }) => run(),
    onSuccess: (next, { done }) => {
      queryClient.setQueryData(['branch-discounts', branchId], next);
      setConfirming(false);
      setCode('');
      const now = next.payouts[0];
      if (done) toast.success(done);
      else if (now?.status === 'failed') toast.error(now.failureReason || "The payment wasn't sent");
      else if (now?.status === 'paid') toast.success(`${money(now.amount)} sent`);
      else if (now?.status === 'sending') toast("Paystack hasn't confirmed this payment yet");
      else if (now?.status === 'processing') toast('Paystack is sending the payment');
    },
    onError: (e) => {
      queryClient.invalidateQueries({ queryKey: ['branch-discounts', branchId] });
      toast.error(reason(e, 'Something went wrong. Check the status before trying again.'));
    },
  });
  const busy = act.isPending;

  return (
    <>
      {open && (
        <div className="px-3.5 py-3">
          <p className="text-sm font-medium text-ios-label">Paying {money(open.amount)}</p>
          <p className="text-xs text-ios-secondary-label mt-0.5">
            {open.status === 'otp'
              ? 'Enter the code Paystack sent to the business phone.'
              : open.status === 'sending'
                ? "Paystack hasn't confirmed this payment yet."
                : `Paystack is sending it to the ${to(open.account)}.`}
          </p>
          {mayPay && (
            <>
              {open.status === 'otp' && (
                <form
                  className="flex gap-2 mt-2.5 sm:max-w-xs"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act.mutate({ run: () => branchDiscountService.enterCode(branchId, open.id, code) });
                  }}
                >
                  <input
                    aria-label="Paystack code"
                    placeholder="Code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={10}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    className={`${iosInputCls} min-w-0 flex-1`}
                  />
                  <Button type="submit" size="sm" disabled={busy || code.length < 4}>Send money</Button>
                </form>
              )}
              <div className="flex flex-wrap gap-2 mt-2.5">
                {open.status === 'otp' && (
                  <Button size="sm" variant="secondary" disabled={busy} onClick={() => act.mutate({ run: () => branchDiscountService.resendCode(branchId, open.id), done: 'New code sent' })}>
                    Send a new code
                  </Button>
                )}
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => act.mutate({ run: () => branchDiscountService.checkPayout(branchId, open.id) })}>
                  Check status
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {owed.amount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3.5 py-3">
          <div>
            <p className="text-sm font-medium text-ios-label">Owed to this shop: {money(owed.amount)}</p>
            <p className="text-xs text-ios-secondary-label mt-0.5">
              Discounts on {owed.orders} paid order{owed.orders === 1 ? '' : 's'}, after our commission
            </p>
            {last?.status === 'failed' && (
              <p className="text-xs text-ios-red mt-0.5">Last payment failed: {last.failureReason}</p>
            )}
            {!account && <p className="text-xs text-ios-secondary-label mt-0.5">The shop hasn't set up its payout account.</p>}
          </div>
          {mayPay && !open && (
            <div className="flex flex-wrap gap-2">
              {account && <Button size="sm" disabled={busy} onClick={() => setConfirming(true)}>Pay shop</Button>}
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(`Have you already sent ${money(owed.amount)} to this shop yourself? This only records it.`)) {
                    act.mutate({ run: () => branchDiscountService.settle(branchId, owed.amount), done: 'Marked as sent' });
                  }
                }}
              >
                Mark as sent
              </Button>
            </div>
          )}
        </div>
      )}

      {last?.status === 'paid' && last.paidAt && (
        <p className="px-3.5 py-3 text-xs text-ios-secondary-label">
          Last payment: {money(last.amount)} on {day(last.paidAt)} to the {to(last.account)}
        </p>
      )}

      <Modal isOpen={confirming && !!account && owed.amount > 0} onClose={() => setConfirming(false)} title="Pay shop">
        {account && (
          <>
            <p className="text-2xl font-semibold text-ios-label">{money(owed.amount)}</p>
            <p className="mt-1 text-sm text-ios-secondary-label wrap-anywhere">
              To {account.name ? `${account.name}, ` : 'the '}{to(account)}
            </p>
            <p className="mt-3 text-sm text-ios-secondary-label">Paid from your Paystack balance. Paystack adds its transfer fee.</p>
            <div className="flex justify-end gap-3 pt-5">
              <Button variant="secondary" onClick={() => setConfirming(false)}>Cancel</Button>
              <Button disabled={busy} onClick={() => act.mutate({ run: () => branchDiscountService.pay(branchId, owed.amount) })}>
                {busy ? 'Sending…' : `Pay ${money(owed.amount)}`}
              </Button>
            </div>
          </>
        )}
      </Modal>
    </>
  );
};
