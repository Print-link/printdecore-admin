import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { customerEmailService, type CodeRecipient, type EmailDraft } from '../../services/customerEmailService';
import { useDebounced } from '../../hooks/useDebounced';
import { day, reason } from '../../utils/discountFormat';
import { Button } from '../ui/Button';
import { iosInputCls } from '../ui/FormField';
import { EmailComposer } from './EmailComposer';

const clients = (n: number) => `${n} client${n === 1 ? '' : 's'}`;

/** Email a branch's discount code: choose who gets it, then the message. */
export const EmailCode = ({ branchId, discountId, onClose }: { branchId: string; discountId: string; onClose: () => void }) => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [chosen, setChosen] = useState<Map<string, string>>(new Map());
  const [writing, setWriting] = useState(false);
  const [edited, setEdited] = useState<EmailDraft | null>(null);
  const term = useDebounced(search.trim());
  const { data, error } = useQuery({
    queryKey: ['code-recipients', discountId, term],
    queryFn: () => customerEmailService.recipients(branchId, discountId, term),
    placeholderData: keepPreviousData,
    staleTime: 0,
    retry: false,
  });
  const draft = edited ?? data?.draft;

  const send = useMutation({
    mutationFn: (d: EmailDraft) => customerEmailService.sendCode(branchId, discountId, { ...d, customerIds: [...chosen.keys()] }),
    onSuccess: ({ sent, failed, skipped }) => {
      queryClient.invalidateQueries({ queryKey: ['code-recipients', discountId] });
      if (failed) toast.error(`Sent to ${clients(sent)}. ${failed} couldn't be sent, so you can try them again.`);
      else if (sent) toast.success(`Sent to ${clients(sent)}${skipped ? `. ${skipped} already had it or unsubscribed.` : ''}`);
      else toast('They already have this code or unsubscribed from offers.');
      onClose();
    },
    onError: (e) => toast.error(reason(e, 'Something went wrong. Check who has the code before trying again.')),
  });

  if (error) return <p className="py-6 text-center text-sm text-ios-label">{reason(error, "Couldn't load clients")}</p>;
  if (!data || !draft) return <p className="py-6 text-center text-sm text-ios-gray">Loading…</p>;

  if (writing) {
    const [first] = chosen.values();
    return (
      <EmailComposer
        to={chosen.size === 1 ? first : clients(chosen.size)}
        draft={draft}
        onChange={setEdited}
        preview={(d) => customerEmailService.previewCode(branchId, discountId, d)}
        onSend={() => send.mutate(draft)}
        sending={send.isPending}
        sendLabel={`Send to ${clients(chosen.size)}`}
        back={{ label: 'Back', onClick: () => setWriting(false) }}
      />
    );
  }

  const open = data.clients.filter((c) => !c.sentAt && !c.optedOut);
  const all = open.length > 0 && open.every((c) => chosen.has(c.id));
  const change = (list: CodeRecipient[], on: boolean) => {
    const next = new Map(chosen);
    for (const c of list) {
      if (!on) next.delete(c.id);
      else if (next.size < data.limit) next.set(c.id, c.email);
    }
    setChosen(next);
  };

  return (
    <div>
      <input type="search" aria-label="Search clients" placeholder="Search clients" value={search} onChange={(e) => setSearch(e.target.value)} className={iosInputCls} />
      {open.length > 0 && (
        <label className="flex items-center gap-3 px-3.5 py-3 text-sm text-ios-secondary-label cursor-pointer">
          <input type="checkbox" className="w-4 h-4 accent-amber-500" checked={all} onChange={() => change(open, !all)} />
          Select all shown
        </label>
      )}
      <div className={`max-h-[45vh] overflow-y-auto rounded-ios border border-ios-gray5 divide-y divide-ios-gray5 ${open.length ? '' : 'mt-3'}`}>
        {data.clients.map((c) => {
          const note = c.optedOut ? 'Unsubscribed' : c.sentAt ? `Sent ${day(c.sentAt)}` : c.hasOrdered ? 'Ordered here' : '';
          const off = c.optedOut || !!c.sentAt;
          return (
            <label key={c.id} className={`flex items-center gap-3 px-3.5 py-2.5 ${off ? '' : 'cursor-pointer'}`}>
              <input
                type="checkbox"
                className="w-4 h-4 shrink-0 accent-amber-500"
                checked={chosen.has(c.id)}
                disabled={off || (!chosen.has(c.id) && chosen.size >= data.limit)}
                onChange={(e) => change([c], e.target.checked)}
              />
              <span className="min-w-0 flex-1">
                <span className={`block text-sm font-medium wrap-anywhere ${off ? 'text-ios-secondary-label' : 'text-ios-label'}`}>{c.name || c.email}</span>
                {c.name && <span className="block text-xs text-ios-secondary-label wrap-anywhere">{c.email}</span>}
              </span>
              {note && <span className="shrink-0 text-xs text-ios-secondary-label">{note}</span>}
            </label>
          );
        })}
        {!data.clients.length && <p className="px-4 py-8 text-center text-sm text-ios-gray">No clients found</p>}
      </div>
      <div className="flex items-center justify-between gap-3 pt-4">
        <p className="text-sm text-ios-secondary-label">{chosen.size} selected{chosen.size >= data.limit ? ' (the most at a time)' : ''}</p>
        <Button disabled={!chosen.size} onClick={() => setWriting(true)}>Next</Button>
      </div>
    </div>
  );
};
