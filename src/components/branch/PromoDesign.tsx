import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { branchDiscountService, type BranchDiscount, type DiscountPromo, type PromoRecipient } from '../../services/branchDiscountService';
import { day, reason } from '../../utils/discountFormat';
import { Button } from '../ui/Button';

const WHO: Record<PromoRecipient['recipient'], string> = { manager: 'Branch manager', branch: 'Branch', both: 'Branch and manager' };

const outcome = (r: PromoRecipient): [string, string] =>
  r.status === 'sent'
    ? [`Sent ${day(r.sentAt!)}`, 'text-ios-green']
    : r.status === 'failed'
      ? ['Not sent', 'text-ios-red']
      : r.status
        ? ['Sending…', 'text-ios-secondary-label']
        : ['Not sent yet', 'text-ios-secondary-label'];

const waiting = (p?: DiscountPromo) => !!p?.recipients.some((r) => r.status === 'queued' || r.status === 'sending');

/** One line for the discount's card, when there is something to know */
const promoNote = (p: DiscountPromo): [string, string] | null => {
  if (waiting(p)) return ['Emailing the promo…', 'text-ios-secondary-label'];
  if (p.recipients.some((r) => r.status === 'failed')) return ["The promo wasn't sent to everyone", 'text-ios-red'];
  if (!p.recipients.length) return ['Promo not sent: the branch has no email address', 'text-ios-red'];
  if (p.missing.length) return [`Promo: no email address for the ${p.missing[0] === 'manager' ? 'branch manager' : 'branch'}`, 'text-ios-orange'];
  if (p.changed) return ['Changed since the promo was sent', 'text-ios-orange'];
  return p.recipients.every((r) => r.status === 'sent') ? ['Promo sent', 'text-ios-secondary-label'] : null;
};

export const PromoNote = ({ promo }: { promo: DiscountPromo }) => {
  const note = promoNote(promo);
  return note && <p className={`mt-0.5 text-xs ${note[1]}`}>{note[0]}</p>;
};

/** The first page of a PDF, sharp at any screen density */
function PdfPage({ file, label }: { file: Blob; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stop = false;
    let close: (() => void) | undefined;
    (async () => {
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
      const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
      close = () => void task.destroy();
      if (stop) return close();
      const page = await (await task.promise).getPage(1);
      const el = canvas.current;
      if (stop || !el) return;
      const viewport = page.getViewport({ scale: (el.clientWidth * Math.max(2, window.devicePixelRatio)) / page.getViewport({ scale: 1 }).width });
      el.width = viewport.width;
      el.height = viewport.height;
      await page.render({ canvas: el, viewport }).promise;
    })().catch(() => !stop && setFailed(true));
    return () => {
      stop = true;
      close?.();
    };
  }, [file]);

  if (failed) return <Message>Couldn't show the promo here. Download it instead.</Message>;
  return <canvas ref={canvas} role="img" aria-label={label} className="block w-full aspect-[210/297] rounded-lg bg-ios-gray6" />;
}

const Message = ({ children }: { children: string }) => (
  <div className="w-full aspect-[210/297] rounded-lg bg-ios-gray6 flex items-center justify-center p-6 text-center text-sm text-ios-secondary-label">{children}</div>
);

/** A discount's designed promo: see it, download it, and who it was emailed to. */
export function PromoDesign({ branchId, discount, promo }: { branchId: string; discount: BranchDiscount; promo: DiscountPromo }) {
  const queryClient = useQueryClient();
  const { data: file, isError, refetch } = useQuery({
    // An edited discount has a new design
    queryKey: ['discount-promo', discount.id, discount.perOrderLimit, discount.budget, discount.minOrderAmount, discount.expiresAt],
    queryFn: () => branchDiscountService.promoPdf(branchId, discount.id),
  });

  const send = useMutation({
    mutationFn: (again: boolean) => branchDiscountService.sendPromo(branchId, discount.id, again),
    onSuccess: (data) => {
      queryClient.setQueryData(['branch-discounts', branchId], data);
      toast.success('Sending the promo');
    },
    onError: (e) => toast.error(reason(e, "Couldn't send the promo")),
  });

  const download = () => {
    const url = URL.createObjectURL(file!);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${discount.code}-promo.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const busy = send.isPending || waiting(promo);
  const unsent = promo.recipients.filter((r) => r.status !== 'sent');
  const everyone = !unsent.length;
  const tried = promo.recipients.some((r) => r.status);

  const sendNow = () => {
    // An updated design goes to everyone; otherwise only to who hasn't had it
    if (!everyone && !promo.changed) return send.mutate(false);
    const to = promo.recipients.map((r) => r.email).join(' and ');
    if (window.confirm(`Send this promo to ${to} again?`)) send.mutate(true);
  };

  return (
    <div className="grid gap-5 sm:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] sm:gap-6">
      <div className="mx-auto w-full max-w-[17rem]">
        {file ? (
          <PdfPage file={file} label={`Promo for ${discount.code}`} />
        ) : isError ? (
          <Message>Couldn't make the promo.</Message>
        ) : (
          <Message>Loading…</Message>
        )}
      </div>

      <div className="min-w-0 flex flex-col">
        <p className="text-xs font-semibold text-ios-secondary-label uppercase tracking-wide">Emailed to</p>
        <ul className="mt-1 divide-y divide-ios-gray5">
          {promo.recipients.map((r) => {
            const [label, color] = outcome(r);
            return (
              <li key={r.email} className="py-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-ios-label wrap-anywhere">{r.email}</p>
                    <p className="text-xs text-ios-secondary-label">{WHO[r.recipient]}</p>
                  </div>
                  <span className={`shrink-0 text-xs font-medium leading-5 ${color}`}>{label}</span>
                </div>
                {r.error && <p className="mt-1 text-xs text-ios-red">{r.error}</p>}
              </li>
            );
          })}
          {promo.missing.map((who) => (
            <li key={who} className="py-2.5">
              <p className="text-sm text-ios-label">{WHO[who]}</p>
              <p className="text-xs text-ios-orange">No email address</p>
            </li>
          ))}
        </ul>
        {promo.changed && !busy && <p className="mt-2 text-xs text-ios-orange">This discount has changed since the promo was sent.</p>}

        <div className="mt-4 flex flex-wrap gap-2 sm:mt-auto sm:pt-4">
          {isError ? <Button size="sm" onClick={() => refetch()}>Try again</Button> : <Button size="sm" disabled={!file} onClick={download}>Download PDF</Button>}
          {discount.status === 'active' && !!promo.recipients.length && (
            <Button size="sm" variant="secondary" disabled={busy} onClick={sendNow}>
              {busy ? 'Sending…' : promo.changed ? 'Send updated promo' : everyone ? 'Send again' : tried ? 'Retry' : 'Send by email'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
