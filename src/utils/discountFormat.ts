import type { AxiosError } from 'axios';

export const money = (n: number) => `GHS ${n.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
/** The server's own message for an error, or ours */
export const reason = (e: unknown, fallback: string) => (e as AxiosError<{ message?: string }>).response?.data?.message || fallback;
