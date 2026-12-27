import api from '../config/api';

export interface EmailDraft {
  subject: string;
  message: string;
}

export interface OrderEmails {
  /** The customer's address. null when they have none we can write to. */
  to: string | null;
  draft: EmailDraft;
  /** Latest first */
  emails: (EmailDraft & { id: string; status: 'sending' | 'sent' | 'failed'; sentBy: string | null; createdAt: string })[];
}

export interface CodeRecipient {
  id: string;
  name: string;
  email: string;
  /** Has paid for an order at this shop */
  hasOrdered: boolean;
  /** When they were sent this code */
  sentAt: string | null;
  /** Unsubscribed from offers */
  optedOut: boolean;
}

export interface CodeRecipients {
  clients: CodeRecipient[];
  /** The most one send can go to */
  limit: number;
  draft: EmailDraft;
}

export interface CodeSendResult {
  sent: number;
  failed: number;
  skipped: number;
}

const order = (id: string) => `/orders/${id}/emails`;
const code = (branchId: string, id: string) => `/discounts/branch/${branchId}/${id}`;

export const customerEmailService = {
  forOrder: async (id: string): Promise<OrderEmails> => (await api.get(order(id))).data.data,
  previewForOrder: async (id: string, draft: EmailDraft): Promise<string> => (await api.post(`${order(id)}/preview`, draft)).data.data.html,
  sendForOrder: async (id: string, draft: EmailDraft): Promise<OrderEmails> => (await api.post(order(id), draft)).data.data,

  recipients: async (branchId: string, id: string, search: string): Promise<CodeRecipients> =>
    (await api.get(`${code(branchId, id)}/recipients`, { params: { search: search || undefined } })).data.data,
  previewCode: async (branchId: string, id: string, draft: EmailDraft): Promise<string> =>
    (await api.post(`${code(branchId, id)}/emails/preview`, draft)).data.data.html,
  sendCode: async (branchId: string, id: string, input: EmailDraft & { customerIds: string[] }): Promise<CodeSendResult> =>
    (await api.post(`${code(branchId, id)}/emails`, input)).data.data,
};
