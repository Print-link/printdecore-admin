import api from '../config/api';
import type { EmailDraft } from './customerEmailService';

export type Audience = 'all' | 'ordered' | 'new';

export interface BroadcastInput extends EmailDraft {
  imageUrl: string;
  buttonLabel: string;
  buttonUrl: string;
  /** Photos of what customers can print, under the button */
  showProducts: boolean;
  audience: Audience;
}

/** A ready-made email. [Square brackets] are for the admin to fill in. */
export interface SampleEmail extends BroadcastInput {
  stage: 'before' | 'during' | 'after';
  name: string;
}

export interface Broadcast extends EmailDraft {
  id: string;
  imageUrl: string | null;
  buttonLabel: string | null;
  buttonUrl: string | null;
  showProducts: boolean;
  audience: Audience;
  /** paused: the email service stopped taking them · stopped: by an admin */
  status: 'sending' | 'paused' | 'stopped' | 'done';
  pauseReason: string | null;
  createdAt: string;
  sentBy: string | null;
  total: number;
  sent: number;
  failed: number;
  waiting: number;
}

export interface Broadcasts {
  /** How many clients each reaches: not the ones who unsubscribed */
  audiences: Record<Audience, number>;
  /** Where a test goes: the signed-in admin */
  testTo: string | null;
  /** Latest first */
  broadcasts: Broadcast[];
  samples: SampleEmail[];
}

const AT = '/email-broadcasts';
const post = async (path: string, body?: object): Promise<Broadcasts> => (await api.post(`${AT}${path}`, body)).data.data;

export const emailBroadcastService = {
  list: async (): Promise<Broadcasts> => (await api.get(AT)).data.data,
  preview: async (input: BroadcastInput): Promise<string> => (await api.post(`${AT}/preview`, input)).data.data.html,
  test: async (input: BroadcastInput): Promise<{ to: string }> => (await api.post(`${AT}/test`, input)).data.data,
  send: (input: BroadcastInput) => post('', input),
  stop: (id: string) => post(`/${id}/stop`),
  resume: (id: string) => post(`/${id}/resume`),
};
