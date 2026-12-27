import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { emailBroadcastService, type Audience, type Broadcast, type BroadcastInput, type Broadcasts } from '../../services/emailBroadcastService';
import { promoBannerService } from '../../services/promoBannerService';
import { formatDateTime } from '../../utils/date';
import { reason } from '../../utils/discountFormat';
import { Modal } from '../Modal';
import { Button } from '../ui/Button';
import { FormField, iosInputCls } from '../ui/FormField';
import { Switch } from '../ui/Switch';
import { EmailComposer } from './EmailComposer';

const KEY = ['email-broadcasts'];
const clients = (n: number) => `${n.toLocaleString()} client${n === 1 ? '' : 's'}`;
const AUDIENCES: Record<Audience, string> = { all: 'All clients', ordered: 'Clients who have ordered', new: "Clients who haven't ordered" };
const BLANK: BroadcastInput = { subject: '', message: '', imageUrl: '', buttonLabel: 'Order now', buttonUrl: '/home/shops', showProducts: false, audience: 'all' };
const STAGES = { before: 'Before launch', during: 'Launch', after: 'After launch' } as const;
/** The first [blank] a ready-made email still has */
const blankIn = (d: BroadcastInput) => `${d.subject}\n${d.message}`.match(/\[[^\]\n]+\]/)?.[0];

/** The latest marketing emails to clients, and writing a new one. */
export const ClientBroadcasts = ({ writing, onWrite, onClose }: { writing: boolean; onWrite: () => void; onClose: () => void }) => {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<BroadcastInput>(BLANK);
  const [sample, setSample] = useState('');
  const [showAll, setShowAll] = useState(false);
  const { data } = useQuery({
    queryKey: KEY,
    queryFn: emailBroadcastService.list,
    refetchInterval: ({ state }) => (state.data?.broadcasts.some((b) => b.status === 'sending') ? 3000 : false),
  });

  const act = useMutation({
    mutationFn: ({ run }: { run: () => Promise<Broadcasts>; done: string; sent?: boolean }) => run(),
    onSuccess: (next, { done, sent }) => {
      queryClient.setQueryData(KEY, next);
      if (sent) {
        onClose();
        setDraft(BLANK);
        setSample('');
      }
      toast.success(done);
    },
    onError: (e) => {
      queryClient.invalidateQueries({ queryKey: KEY });
      toast.error(reason(e, 'Something went wrong. Please try again.'));
    },
  });
  const test = useMutation({
    mutationFn: () => emailBroadcastService.test(draft),
    onSuccess: ({ to }) => toast.success(`Test sent to ${to}`),
    onError: (e) => toast.error(reason(e, "The test wasn't sent. Please try again.")),
  });

  if (!data) return null;
  const shown = showAll ? data.broadcasts : data.broadcasts.slice(0, 3);
  const count = data.audiences[draft.audience];
  const start = (name: string) => {
    const from = data.samples.find((s) => s.name === sample) ?? BLANK;
    const changed = draft.subject !== from.subject || draft.message !== from.message;
    if (changed && (draft.subject || draft.message) && !window.confirm("Replace what you've written?")) return;
    const { subject, message, imageUrl, buttonLabel, buttonUrl, showProducts, audience } = data.samples.find((s) => s.name === name) ?? BLANK;
    setSample(name);
    setDraft({ subject, message, imageUrl, buttonLabel, buttonUrl, showProducts, audience });
  };

  return (
    <>
      {shown.length > 0 && (
        <div className="mb-4">
          <p className="px-3.5 mb-1 text-xs font-semibold text-ios-secondary-label uppercase tracking-wide">Emails to clients</p>
          <div className="bg-white rounded-ios shadow-ios divide-y divide-ios-gray5">
            {shown.map((b) => (
              <BroadcastRow
                key={b.id}
                b={b}
                busy={act.isPending}
                onStop={() => {
                  if (window.confirm(`Stop sending "${b.subject}"? The ${clients(b.waiting)} still waiting won't get it.`)) act.mutate({ run: () => emailBroadcastService.stop(b.id), done: 'Stopped' });
                }}
                onResume={() => act.mutate({ run: () => emailBroadcastService.resume(b.id), done: 'Sending again' })}
                onReuse={() => {
                  setSample('');
                  setDraft({ subject: b.subject, message: b.message, imageUrl: b.imageUrl ?? '', buttonLabel: b.buttonLabel ?? '', buttonUrl: b.buttonUrl ?? '', showProducts: b.showProducts, audience: b.audience });
                  onWrite();
                }}
              />
            ))}
            {data.broadcasts.length > 3 && (
              <button type="button" onClick={() => setShowAll(!showAll)} className="tap w-full px-3.5 py-3 text-left text-sm font-medium text-brand-hover">
                {showAll ? 'Show fewer' : 'Show all'}
              </button>
            )}
          </div>
        </div>
      )}

      <Modal isOpen={writing} onClose={onClose} title="Email clients" size="large">
        <EmailComposer
          to={
            <>
              <FormField label="Start from">
                <select aria-label="Start from" value={sample} onChange={(e) => start(e.target.value)} className={iosInputCls}>
                  <option value="">Blank email</option>
                  {(Object.keys(STAGES) as (keyof typeof STAGES)[]).map((stage) => (
                    <optgroup key={stage} label={STAGES[stage]}>
                      {data.samples.filter((s) => s.stage === stage).map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
                    </optgroup>
                  ))}
                </select>
              </FormField>
              <FormField label="To">
                <select aria-label="To" value={draft.audience} onChange={(e) => setDraft({ ...draft, audience: e.target.value as Audience })} className={iosInputCls}>
                  {(Object.keys(AUDIENCES) as Audience[]).map((a) => (
                    <option key={a} value={a}>{AUDIENCES[a]} ({data.audiences[a].toLocaleString()})</option>
                  ))}
                </select>
              </FormField>
            </>
          }
          draft={draft}
          onChange={setDraft}
          preview={emailBroadcastService.preview}
          previewFirst
          onTest={data.testTo ? () => test.mutate() : undefined}
          testing={test.isPending}
          onSend={() => {
            const blank = blankIn(draft);
            if (blank) return toast.error(`Fill in ${blank} first.`);
            if (!count) return toast.error("There's nobody to send this to.");
            if (window.confirm(`Send "${draft.subject.trim()}" to ${clients(count)} now?`)) act.mutate({ run: () => emailBroadcastService.send(draft), done: `Sending to ${clients(count)}`, sent: true });
          }}
          sending={act.isPending}
          sendLabel={`Send to ${clients(count)}`}
          back={{ label: 'Cancel', onClick: onClose }}
        >
          <PictureField url={draft.imageUrl} onChange={(imageUrl) => setDraft((d) => ({ ...d, imageUrl }))} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Button label (optional)">
              <input aria-label="Button label" maxLength={40} value={draft.buttonLabel} onChange={(e) => setDraft({ ...draft, buttonLabel: e.target.value })} className={iosInputCls} />
            </FormField>
            <FormField label="Button link">
              <input aria-label="Button link" maxLength={500} autoCapitalize="none" autoCorrect="off" placeholder="/home/shops or https://…" value={draft.buttonUrl} onChange={(e) => setDraft({ ...draft, buttonUrl: e.target.value })} className={iosInputCls} />
            </FormField>
          </div>
          <label className="flex items-center justify-between gap-3 py-1">
            <span className="text-sm text-ios-label">Show photos of what they can print</span>
            <Switch checked={draft.showProducts} onChange={() => setDraft({ ...draft, showProducts: !draft.showProducts })} />
          </label>
        </EmailComposer>
      </Modal>
    </>
  );
};

const BroadcastRow = ({ b, busy, onStop, onResume, onReuse }: { b: Broadcast; busy: boolean; onStop: () => void; onResume: () => void; onReuse: () => void }) => {
  const open = b.status === 'sending' || b.status === 'paused';
  const retry = b.status === 'paused' || (b.status === 'done' && b.failed > 0);
  return (
    <div className="px-3.5 py-3">
      <div className="flex items-start justify-between gap-4">
        <p className="min-w-0 text-sm font-medium text-ios-label wrap-anywhere">{b.subject}</p>
        <span className={`shrink-0 text-xs font-medium ${b.status === 'paused' ? 'text-ios-orange' : b.status === 'done' ? 'text-ios-green' : 'text-ios-secondary-label'}`}>
          {{ sending: 'Sending…', paused: 'Paused', stopped: 'Stopped', done: 'Sent' }[b.status]}
        </span>
      </div>
      {open && (
        <div role="progressbar" aria-label="Sent" aria-valuemin={0} aria-valuemax={b.total} aria-valuenow={b.sent} className="h-1.5 mt-2 rounded-full bg-ios-gray5 overflow-hidden">
          <div className="h-full bg-brand" style={{ width: `${(b.sent / b.total) * 100}%` }} />
        </div>
      )}
      <p className="mt-1 text-xs text-ios-secondary-label">
        {open ? `${b.sent.toLocaleString()} of ${clients(b.total)}` : `Sent to ${clients(b.sent)}`}
        {b.failed > 0 && !open ? `, ${b.failed.toLocaleString()} not sent` : ''} · {formatDateTime(b.createdAt)}{b.sentBy ? ` · ${b.sentBy}` : ''}
      </p>
      {b.status === 'paused' && <p className="mt-0.5 text-xs text-ios-secondary-label wrap-anywhere">The email service stopped taking emails: {b.pauseReason}</p>}
      <div className="flex flex-wrap gap-2 mt-2.5">
        {retry && <Button size="sm" disabled={busy} onClick={onResume}>{b.status === 'paused' ? 'Continue' : 'Try again'}</Button>}
        {open && <Button size="sm" variant="secondary" disabled={busy} onClick={onStop}>Stop</Button>}
        {!open && <Button size="sm" variant="secondary" onClick={onReuse}>Use again</Button>}
      </div>
    </div>
  );
};

const PictureField = ({ url, onChange }: { url: string; onChange: (url: string) => void }) => {
  const input = useRef<HTMLInputElement>(null);
  const upload = useMutation({
    mutationFn: promoBannerService.uploadImage,
    onSuccess: onChange,
    onError: (e) => toast.error(reason(e, "Couldn't upload the picture")),
  });
  const choose = (file: File) => {
    if (!file.type.startsWith('image/')) return toast.error('Choose an image file');
    if (file.size > 5 * 1024 * 1024) return toast.error('Keep the picture under 5 MB');
    upload.mutate(file);
  };
  return (
    <FormField label="Picture (optional)">
      <input ref={input} type="file" accept="image/*" aria-label="Picture" className="hidden" onChange={(e) => { if (e.target.files?.[0]) choose(e.target.files[0]); e.target.value = ''; }} />
      <div className="flex items-center gap-3">
        {url && <img src={url} alt="" className="w-20 h-14 rounded-ios object-cover bg-ios-gray6" />}
        <Button type="button" size="sm" variant="secondary" disabled={upload.isPending} onClick={() => input.current?.click()}>
          <ImagePlus className="w-4 h-4" /> {upload.isPending ? 'Uploading…' : url ? 'Change' : 'Add picture'}
        </Button>
        {url && <Button type="button" size="sm" variant="secondary" onClick={() => onChange('')}>Remove</Button>}
      </div>
    </FormField>
  );
};
