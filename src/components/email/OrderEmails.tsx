import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { customerEmailService, type EmailDraft } from '../../services/customerEmailService';
import { formatDateTime } from '../../utils/date';
import { reason } from '../../utils/discountFormat';
import { Modal } from '../Modal';
import { Button } from '../ui/Button';
import { EmailComposer } from './EmailComposer';

/** Emails sent to the customer about this order, and writing a new one. */
export const OrderEmails = ({ orderId }: { orderId: string }) => {
  const queryClient = useQueryClient();
  const queryKey = ['order', orderId, 'emails'];
  const { data } = useQuery({ queryKey, queryFn: () => customerEmailService.forOrder(orderId) });
  const [draft, setDraft] = useState<EmailDraft | null>(null);
  const send = useMutation({
    mutationFn: (d: EmailDraft) => customerEmailService.sendForOrder(orderId, d),
    onSuccess: (next) => {
      queryClient.setQueryData(queryKey, next);
      setDraft(null);
      toast.success('Email sent');
    },
    onError: (e) => {
      queryClient.invalidateQueries({ queryKey });
      toast.error(reason(e, "The email wasn't sent. Please try again."));
    },
  });
  if (!data) return null;

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-2">
        <p className="text-xs font-medium text-ios-secondary-label">Emails to the customer</p>
        {data.to && <Button size="sm" onClick={() => setDraft(data.draft)}>Email customer</Button>}
      </div>
      <div className="bg-white rounded-ios shadow-ios divide-y divide-ios-gray5">
        {data.emails.map((e) => (
          <details key={e.id} className="px-4 py-2.5 text-sm">
            <summary className="tap cursor-pointer list-none [&::-webkit-details-marker]:hidden">
              <span className="flex items-start justify-between gap-4">
                <span className="min-w-0 font-medium text-ios-label wrap-anywhere">{e.subject}</span>
                <span className={`shrink-0 text-xs ${e.status === 'failed' ? 'text-ios-red' : 'text-ios-gray'}`}>
                  {e.status === 'sent' ? formatDateTime(e.createdAt) : e.status === 'failed' ? 'Not sent' : 'Sending…'}
                </span>
              </span>
              {e.sentBy && <span className="block text-xs text-ios-gray">{e.sentBy}</span>}
            </summary>
            <p className="mt-2 text-ios-label whitespace-pre-wrap wrap-anywhere">{e.message}</p>
          </details>
        ))}
        {!data.emails.length && (
          <p className="px-4 py-4 text-sm text-ios-gray">{data.to ? 'No emails sent yet' : 'This customer has no email address'}</p>
        )}
      </div>

      <Modal isOpen={!!draft} onClose={() => setDraft(null)} title="Email customer" size="large">
        {draft && (
          <EmailComposer
            to={data.to ?? ''}
            draft={draft}
            onChange={setDraft}
            preview={(d) => customerEmailService.previewForOrder(orderId, d)}
            onSend={() => send.mutate(draft)}
            sending={send.isPending}
            sendLabel="Send email"
            back={{ label: 'Cancel', onClick: () => setDraft(null) }}
          />
        )}
      </Modal>
    </div>
  );
};
