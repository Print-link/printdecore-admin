import api from '../config/api';

/** A code for one branch with a total budget, paid for by Printdecore */
export interface BranchDiscount {
  id: string;
  code: string;
  budget: number;
  used: number;
  /** Set aside for orders that aren't paid yet */
  held: number;
  left: number;
  orders: number;
  perOrderLimit: number | null;
  usesPerCustomer: number;
  minOrderAmount: number | null;
  expiresAt: string | null;
  status: 'active' | 'paused' | 'ended' | 'expired' | 'used_up';
}

export interface PromoRecipient {
  email: string;
  /** both: the manager's address is also the branch's */
  recipient: 'manager' | 'branch' | 'both';
  /** null: never sent there */
  status: 'queued' | 'sending' | 'sent' | 'failed' | null;
  error: string | null;
  sentAt: string | null;
}

/** The designed PDF emailed to the shop */
export interface DiscountPromo {
  recipients: PromoRecipient[];
  missing: ('manager' | 'branch')[];
  /** What it says has changed since it was last sent */
  changed: boolean;
}

export interface PayoutAccount {
  bank: string;
  last4: string;
  name: string | null;
}

export interface ShopPayout {
  id: string;
  amount: number;
  /** sending: Paystack hasn't answered yet · otp: waiting for the code */
  status: 'sending' | 'otp' | 'processing' | 'paid' | 'failed';
  failureReason: string | null;
  account: PayoutAccount;
  createdAt: string;
  paidAt: string | null;
}

export interface BranchDiscounts {
  discounts: BranchDiscount[];
  /** Discounts the commission didn't cover, still to be sent to the shop */
  owedToShop: { amount: number; orders: number };
  /** Latest first */
  payouts: ShopPayout[];
  /** Where the shop is paid. null until it has set one up. */
  payoutAccount: PayoutAccount | null;
  /** By discount id. null or missing when the server can't make them yet. */
  promos?: Record<string, DiscountPromo> | null;
}

export interface BranchDiscountInput {
  code?: string;
  budget: string;
  perOrderLimit: string;
  usesPerCustomer: string;
  minOrderAmount: string;
  expiresAt: string | null;
}

const at = (branchId: string) => `/discounts/branch/${branchId}`;

const post = async (branchId: string, path: string, body?: object): Promise<BranchDiscounts> => (await api.post(`${at(branchId)}/${path}`, body)).data.data;

export const branchDiscountService = {
  list: async (branchId: string): Promise<BranchDiscounts> => (await api.get(at(branchId))).data.data,
  create: async (branchId: string, input: BranchDiscountInput): Promise<BranchDiscount> => (await api.post(at(branchId), input)).data.data,
  update: async (branchId: string, id: string, input: BranchDiscountInput) => api.put(`${at(branchId)}/${id}`, input),
  setState: async (branchId: string, id: string, action: 'pause' | 'resume' | 'end') => api.post(`${at(branchId)}/${id}/state`, { action }),
  promoPdf: async (branchId: string, id: string): Promise<Blob> => (await api.get(`${at(branchId)}/${id}/promo.pdf`, { responseType: 'blob' })).data,
  sendPromo: (branchId: string, id: string, again: boolean) => post(branchId, `${id}/promo/send`, { again }),
  settle: (branchId: string, amount: number) => post(branchId, 'settle', { amount }),
  pay: (branchId: string, amount: number) => post(branchId, 'payouts', { amount }),
  enterCode: (branchId: string, id: string, code: string) => post(branchId, `payouts/${id}/code`, { code }),
  resendCode: (branchId: string, id: string) => post(branchId, `payouts/${id}/resend`),
  checkPayout: (branchId: string, id: string) => post(branchId, `payouts/${id}/check`),
};
