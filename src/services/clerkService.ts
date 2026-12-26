import api from '../config/api';
import { pageOf } from '../utils/pageOf';
import type { Clerk } from '../types';

export const clerkService = {
  getAll: async (params?: { isActive?: boolean; page?: number; limit?: number; search?: string; adminId?: string }) => {
    const response = await api.get<{ success: boolean; data: Clerk[]; count: number }>('/clerks', { params });
    // The server sends every clerk, so search and page here
    const { rows, pagination } = pageOf(response.data.data || [], params ?? {}, (c) => [c.name, c.email]);
    return { clerks: rows, pagination };
  },
};
