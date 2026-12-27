import { useState, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import type { EmailDraft } from '../../services/customerEmailService';
import { reason } from '../../utils/discountFormat';
import { Button } from '../ui/Button';
import { FormField, iosInputCls } from '../ui/FormField';

interface Props<T extends EmailDraft> {
  /** Who it goes to, as shown above the subject */
  to: ReactNode;
  draft: T;
  onChange: (draft: T) => void;
  preview: (draft: T) => Promise<string>;
  onSend: () => void;
  sending: boolean;
  sendLabel: string;
  back: { label: string; onClick: () => void };
  /** More fields, under the message */
  children?: ReactNode;
  /** Only sent from the preview, for emails to many people */
  previewFirst?: boolean;
  /** Send only the admin a copy, from the preview */
  onTest?: () => void;
  testing?: boolean;
}

/** Write an email to customers, see it as they will, and send it. */
export const EmailComposer = <T extends EmailDraft>({ to, draft, onChange, preview, onSend, sending, sendLabel, back, children, previewFirst, onTest, testing }: Props<T>) => {
  const [html, setHtml] = useState<string | null>(null);
  const show = useMutation({
    mutationFn: () => preview(draft),
    onSuccess: setHtml,
    onError: (e) => toast.error(reason(e, "Couldn't load the preview")),
  });
  const ready = !!draft.subject.trim() && !!draft.message.trim();
  const toPreview = previewFirst && !html;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready || sending || show.isPending) return;
        if (toPreview) show.mutate();
        else onSend();
      }}
      className="space-y-4"
    >
      {html ? (
        // The server's own rendering. Sandboxed: nothing in it runs or opens.
        <iframe title="Email preview" sandbox="" srcDoc={html} className="w-full h-[55vh] rounded-ios border border-ios-gray5 bg-white" />
      ) : (
        <>
          {typeof to === 'string' ? <p className="text-sm text-ios-secondary-label wrap-anywhere">To {to}</p> : to}
          <FormField label="Subject">
            <input aria-label="Subject" required maxLength={120} value={draft.subject} onChange={(e) => onChange({ ...draft, subject: e.target.value })} className={iosInputCls} />
          </FormField>
          <FormField label="Message">
            <textarea aria-label="Message" required rows={6} maxLength={3000} value={draft.message} onChange={(e) => onChange({ ...draft, message: e.target.value })} className={iosInputCls} />
          </FormField>
          {children}
        </>
      )}
      <div className="flex flex-wrap justify-end gap-3">
        <Button type="button" variant="secondary" disabled={sending} onClick={html ? () => setHtml(null) : back.onClick}>{html ? 'Edit' : back.label}</Button>
        {html && onTest && (
          <Button type="button" variant="secondary" disabled={sending || testing} onClick={onTest}>{testing ? 'Sending…' : 'Send me a test'}</Button>
        )}
        {!html && !previewFirst && (
          <Button type="button" variant="secondary" disabled={!ready || show.isPending || sending} onClick={() => show.mutate()}>{show.isPending ? 'Loading…' : 'Preview'}</Button>
        )}
        {toPreview ? (
          <Button type="submit" disabled={!ready || show.isPending}>{show.isPending ? 'Loading…' : 'Preview'}</Button>
        ) : (
          <Button type="submit" disabled={!ready || sending}>{sending ? 'Sending…' : sendLabel}</Button>
        )}
      </div>
    </form>
  );
};
